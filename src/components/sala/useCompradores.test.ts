import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ESPERA_REINTENTO_MS, MENSAJES, type Prueba, type Resultado, type Sala } from "@/lib/dominio";
import { AHORA_SERVIDOR, salaCon } from "@/test/sala-ejemplo";
import { PRUEBA } from "@/test/supabase-simulado";
import { useCompradores } from "./useCompradores";

const AHORA_MS = Date.parse(AHORA_SERVIDOR);
const iso = (segundos: number) => new Date(AHORA_MS + segundos * 1000).toISOString();

function prueba(cambios: Partial<Prueba> = {}): Prueba {
  return {
    id: PRUEBA,
    user_id: "u-1",
    compradores: 30,
    intervalo_s: 2,
    asientos_por_comprador: 2,
    completados: 0,
    estado: "EN_CURSO",
    iniciada_en: iso(0),
    siguiente_en: iso(2),
    ...cambios,
  };
}

type Avanzar = (id: string) => Promise<Resultado<Sala>>;

function montar(inicial: Prueba | null, avanzar: Avanzar) {
  const alAvanzar = vi.fn<(sala: Sala) => void>();
  const alFallar = vi.fn<(mensaje: string) => void>();
  const espia = vi.fn(avanzar);
  // El reloj del navegador coincide con el del servidor: el desfase lo prueba useRelojServidor.
  const leerAhora = () => new Date();
  const vista = renderHook(
    ({ actual }: { actual: Prueba | null }) =>
      useCompradores({ prueba: actual, leerAhora, avanzar: espia, alAvanzar, alFallar }),
    { initialProps: { actual: inicial } },
  );
  return { ...vista, avanzar: espia, alAvanzar, alFallar };
}

async function pasar(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(AHORA_MS));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useCompradores", () => {
  it("llama a avanzar cuando llega siguiente_en, no antes", async () => {
    const respuesta = { ...salaCon(), prueba: prueba({ completados: 1, siguiente_en: iso(4) }) };
    const { avanzar, alAvanzar } = montar(prueba(), async () => ({ ok: true, valor: respuesta }));

    await pasar(1999);
    expect(avanzar).not.toHaveBeenCalled();
    await pasar(1);
    expect(avanzar).toHaveBeenCalledWith(PRUEBA);
    expect(alAvanzar).toHaveBeenCalledWith(respuesta);
  });

  it("sigue el ritmo con cada prueba nueva que devuelve el servidor", async () => {
    const { avanzar, rerender } = montar(prueba(), async () => ({ ok: true, valor: salaCon() }));
    await pasar(2000);
    expect(avanzar).toHaveBeenCalledTimes(1);

    rerender({ actual: prueba({ completados: 1, siguiente_en: iso(4) }) });
    await pasar(1999);
    expect(avanzar).toHaveBeenCalledTimes(1);
    await pasar(1);
    expect(avanzar).toHaveBeenCalledTimes(2);
  });

  it("no hace nada si no hay prueba o ya no está en curso", async () => {
    const { avanzar, rerender } = montar(null, async () => ({ ok: true, valor: salaCon() }));
    await pasar(10_000);
    rerender({ actual: prueba({ estado: "COMPLETADA" }) });
    await pasar(10_000);
    rerender({ actual: prueba({ estado: "DETENIDA" }) });
    await pasar(10_000);
    expect(avanzar).not.toHaveBeenCalled();
  });

  it("deja de llamar al pasar los 5 minutos de la prueba", async () => {
    const vieja = prueba({ iniciada_en: iso(-300), siguiente_en: iso(-1) });
    const { avanzar } = montar(vieja, async () => ({ ok: true, valor: salaCon() }));
    await pasar(10_000);
    expect(avanzar).not.toHaveBeenCalled();
  });

  it("si falla la red avisa y vuelve a intentarlo pasados unos segundos", async () => {
    let fallar = true;
    const { avanzar, alFallar, alAvanzar } = montar(prueba({ siguiente_en: iso(0) }), async () => {
      if (fallar) throw new TypeError("Failed to fetch");
      return { ok: true, valor: salaCon() };
    });
    await pasar(250);
    expect(avanzar).toHaveBeenCalledTimes(1);
    expect(alFallar).toHaveBeenCalledWith(MENSAJES.reintentandoCompradores);

    fallar = false;
    await pasar(ESPERA_REINTENTO_MS - 1);
    expect(avanzar).toHaveBeenCalledTimes(1);
    await pasar(1);
    expect(avanzar).toHaveBeenCalledTimes(2);
    expect(alAvanzar).toHaveBeenCalledTimes(1);
  });

  it("enseña el mensaje del servidor si rechaza la llamada", async () => {
    const { alFallar } = montar(prueba({ siguiente_en: iso(0) }), async () => ({
      ok: false,
      error: MENSAJES.sinSesion,
    }));
    await pasar(250);
    expect(alFallar).toHaveBeenCalledWith(MENSAJES.sinSesion);
  });

  it("no lanza una segunda llamada mientras la primera no ha vuelto", async () => {
    let responder: (valor: Resultado<Sala>) => void = () => {};
    const { avanzar, rerender, alAvanzar } = montar(
      prueba({ siguiente_en: iso(0) }),
      () => new Promise((resolver) => (responder = resolver)),
    );
    await pasar(250);
    expect(avanzar).toHaveBeenCalledTimes(1);
    // Llega otra sala (p. ej. de una reserva manual) mientras la llamada sigue en el aire.
    rerender({ actual: prueba({ siguiente_en: iso(0) }) });
    await pasar(1000);
    expect(avanzar).toHaveBeenCalledTimes(1);

    await act(async () => responder({ ok: true, valor: salaCon() }));
    expect(alAvanzar).toHaveBeenCalledTimes(1);
  });

  it("si se desmonta, no aplica respuestas que llegan tarde", async () => {
    let responder: (valor: Resultado<Sala>) => void = () => {};
    const { unmount, alAvanzar } = montar(
      prueba({ siguiente_en: iso(0) }),
      () => new Promise((resolver) => (responder = resolver)),
    );
    await pasar(250);
    unmount();
    await act(async () => responder({ ok: true, valor: salaCon() }));
    expect(alAvanzar).not.toHaveBeenCalled();
  });
});
