import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ESPERA_AGRUPAR_MS,
  INTERVALO_SONDEO_MS,
  type CambioSala,
  type Resultado,
  type Sala,
} from "@/lib/dominio";
import type { OyentesSala } from "@/lib/supabase/tiempo-real";
import { salaCon } from "@/test/sala-ejemplo";
import { useSalaEnVivo } from "./useSalaEnVivo";

type Consultar = () => Promise<Resultado<Sala>>;

async function pasar(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

interface Opciones {
  consultar?: Consultar;
  conocidos?: string[];
  activa?: boolean;
}

const sinCambios: Consultar = async () => ({ ok: true, valor: salaCon() });

function montar({ consultar = sinCambios, conocidos = [], activa = true }: Opciones = {}) {
  let oyentes: OyentesSala | null = null;
  const cerrar = vi.fn();
  const conectar = vi.fn((nuevos: OyentesSala) => {
    oyentes = nuevos;
    return cerrar;
  });
  const consulta = vi.fn<Consultar>(consultar);
  const alRecibir = vi.fn<(sala: Sala) => void>();
  let version = 0;
  const vista = renderHook(
    ({ activa }) =>
      useSalaEnVivo({
        conectar,
        consultar: consulta,
        conocido: (cambio: CambioSala) => cambio.id !== null && conocidos.includes(cambio.id),
        version: () => version,
        activa,
        alRecibir,
      }),
    { initialProps: { activa } },
  );
  const canal = () => {
    if (!oyentes) throw new Error("No se ha conectado");
    return oyentes;
  };
  return {
    vista,
    conectar,
    cerrar,
    consulta,
    alRecibir,
    avisar: (id: string | null, tabla: CambioSala["tabla"] = "reservas") =>
      act(() => canal().alCambiar({ tabla, id })),
    estado: (valor: "conectado" | "desconectado") => act(() => canal().alEstado(valor)),
    cambiarVersion: () => {
      version += 1;
    },
  };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useSalaEnVivo · avisos de Realtime", () => {
  it("empieza conectando y se conecta una sola vez", () => {
    const { vista, conectar } = montar();
    expect(vista.result.current).toBe("conectando");
    vista.rerender({ activa: false });
    expect(conectar).toHaveBeenCalledTimes(1);
  });

  it("un aviso de una fila que no se ve lee la sala y la entrega", async () => {
    const otra = salaCon([]);
    const { avisar, consulta, alRecibir } = montar({
      consultar: async () => ({ ok: true, valor: otra }),
    });
    avisar("r-nueva");
    expect(consulta).not.toHaveBeenCalled();
    await pasar(ESPERA_AGRUPAR_MS);
    expect(consulta).toHaveBeenCalledTimes(1);
    expect(alRecibir).toHaveBeenCalledWith(otra);
  });

  it("varios avisos seguidos se leen con una sola consulta", async () => {
    const { avisar, consulta } = montar();
    avisar("r-1");
    avisar("i-1", "intentos");
    avisar(null);
    await pasar(ESPERA_AGRUPAR_MS);
    expect(consulta).toHaveBeenCalledTimes(1);
  });

  it("si la sala ya incluye la fila (la ha traído esta pestaña), no lee nada", async () => {
    const { avisar, consulta } = montar({ conocidos: ["r-propia"] });
    avisar("r-propia");
    await pasar(1000);
    expect(consulta).not.toHaveBeenCalled();
  });

  it("mientras la pestaña espera la respuesta de un botón, guarda el aviso y lo lee después", async () => {
    const { vista, avisar, consulta } = montar({ activa: false });
    avisar("r-1");
    await pasar(1000);
    expect(consulta).not.toHaveBeenCalled();
    vista.rerender({ activa: true });
    await pasar(ESPERA_AGRUPAR_MS);
    expect(consulta).toHaveBeenCalledTimes(1);
  });

  it("si mientras lee se pinta otra sala, descarta la lectura y revisa el aviso contra la nueva", async () => {
    const conocidos: string[] = [];
    let terminar: (resultado: Resultado<Sala>) => void = () => {};
    const { avisar, consulta, alRecibir, cambiarVersion } = montar({
      conocidos,
      consultar: () => new Promise((resolver) => (terminar = resolver)),
    });
    avisar("r-1");
    await pasar(ESPERA_AGRUPAR_MS);
    // Llega la respuesta de un botón de esta pestaña, que ya incluye r-1.
    cambiarVersion();
    conocidos.push("r-1");
    await act(async () => terminar({ ok: true, valor: salaCon() }));
    await pasar(1000);
    expect(alRecibir).not.toHaveBeenCalled();
    expect(consulta).toHaveBeenCalledTimes(1);
  });

  it("si la lectura descartada no estaba cubierta, vuelve a leer", async () => {
    let terminar: (resultado: Resultado<Sala>) => void = () => {};
    const sala = salaCon();
    const { avisar, consulta, alRecibir, cambiarVersion } = montar({
      consultar: () => new Promise((resolver) => (terminar = resolver)),
    });
    avisar("r-1");
    await pasar(ESPERA_AGRUPAR_MS);
    cambiarVersion();
    await act(async () => terminar({ ok: true, valor: sala }));
    await pasar(ESPERA_AGRUPAR_MS);
    expect(consulta).toHaveBeenCalledTimes(2);
    await act(async () => terminar({ ok: true, valor: sala }));
    expect(alRecibir).toHaveBeenCalledWith(sala);
  });

  it("un error o un fallo de red al leer no rompe nada ni entrega una sala", async () => {
    let veces = 0;
    const { avisar, alRecibir } = montar({
      consultar: async () => {
        veces += 1;
        if (veces === 1) return { ok: false, error: "No se ha podido completar la operación." };
        throw new TypeError("Failed to fetch");
      },
    });
    avisar("r-1");
    await pasar(ESPERA_AGRUPAR_MS);
    avisar("r-2");
    await pasar(ESPERA_AGRUPAR_MS);
    expect(veces).toBe(2);
    expect(alRecibir).not.toHaveBeenCalled();
  });

  it("al desmontar cierra el canal y no programa más lecturas", async () => {
    const { vista, avisar, cerrar, consulta } = montar();
    avisar("r-1");
    vista.unmount();
    expect(cerrar).toHaveBeenCalled();
    await pasar(INTERVALO_SONDEO_MS * 2);
    expect(consulta).not.toHaveBeenCalled();
  });
});

describe("useSalaEnVivo · conexión y sondeo", () => {
  it("al suscribirse lee una vez lo que haya pasado antes", async () => {
    const { vista, estado, consulta } = montar();
    estado("conectado");
    expect(vista.result.current).toBe("conectado");
    await pasar(0);
    expect(consulta).toHaveBeenCalledTimes(1);
    await pasar(INTERVALO_SONDEO_MS * 3);
    expect(consulta).toHaveBeenCalledTimes(1);
  });

  it("sin conexión lee la sala cada 5 segundos y deja de hacerlo al volver", async () => {
    const { vista, estado, consulta } = montar();
    estado("desconectado");
    expect(vista.result.current).toBe("desconectado");
    await pasar(INTERVALO_SONDEO_MS - 1);
    expect(consulta).not.toHaveBeenCalled();
    await pasar(1);
    expect(consulta).toHaveBeenCalledTimes(1);
    await pasar(INTERVALO_SONDEO_MS);
    expect(consulta).toHaveBeenCalledTimes(2);

    estado("conectado");
    await pasar(0);
    // Una lectura al reconectar para recuperar lo perdido, y ninguna más.
    expect(consulta).toHaveBeenCalledTimes(3);
    await pasar(INTERVALO_SONDEO_MS * 3);
    expect(consulta).toHaveBeenCalledTimes(3);
  });

  it("no sondea mientras la pestaña está esperando un botón suyo", async () => {
    const { vista, estado, consulta } = montar({ activa: false });
    estado("desconectado");
    await pasar(INTERVALO_SONDEO_MS * 2);
    expect(consulta).not.toHaveBeenCalled();
    vista.rerender({ activa: true });
    await pasar(ESPERA_AGRUPAR_MS);
    expect(consulta).toHaveBeenCalledTimes(1);
  });
});
