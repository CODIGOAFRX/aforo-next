import { beforeEach, describe, expect, it, vi } from "vitest";
import { MENSAJES } from "@/lib/dominio";
import { PRUEBA, clienteRpc, errorSql, salaJson } from "@/test/supabase-simulado";

const simulado = vi.hoisted(() => ({ crearClienteServidor: vi.fn() }));
vi.mock("@/lib/supabase/servidor", () => simulado);

import {
  avanzarCompradores,
  consultarSala,
  detenerCompradores,
  lanzarCompradores,
  reservarAsientos,
} from "./acciones";

beforeEach(() => {
  simulado.crearClienteServidor.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("consultarSala", () => {
  it("lee la sala con el cliente de servidor", async () => {
    const { cliente, rpc } = clienteRpc({ data: salaJson(), error: null });
    simulado.crearClienteServidor.mockResolvedValue(cliente);
    expect(await consultarSala()).toEqual({ ok: true, valor: salaJson() });
    expect(rpc).toHaveBeenCalledWith("estado_sala");
  });

  it("si no se puede crear el cliente devuelve un mensaje, no la excepción", async () => {
    simulado.crearClienteServidor.mockRejectedValue(new Error("Faltan variables"));
    expect(await consultarSala()).toEqual({ ok: false, error: MENSAJES.errorInesperado });
  });
});

describe("reservarAsientos", () => {
  it("envía los asientos validados a la función reservar", async () => {
    const { cliente, rpc } = clienteRpc({ data: salaJson(), error: null });
    simulado.crearClienteServidor.mockResolvedValue(cliente);
    expect(await reservarAsientos([14, 15])).toEqual({ ok: true, valor: salaJson() });
    expect(rpc).toHaveBeenCalledWith("reservar", { asientos: [14, 15] });
  });

  it.each([
    ["ningún asiento", []],
    ["siete asientos", [1, 2, 3, 4, 5, 6, 7]],
    ["un id fuera del plano", [61]],
    ["el id 0", [0]],
    ["asientos repetidos", [3, 3]],
    ["algo que no es una lista", "1,2"],
  ])("rechaza %s sin llamar a Supabase", async (_caso, entrada) => {
    expect(await reservarAsientos(entrada)).toEqual({
      ok: false,
      error: MENSAJES.seleccionInvalida,
    });
    expect(simulado.crearClienteServidor).not.toHaveBeenCalled();
  });

  it("acepta seis asientos", async () => {
    const { cliente, rpc } = clienteRpc({ data: salaJson(), error: null });
    simulado.crearClienteServidor.mockResolvedValue(cliente);
    await reservarAsientos([1, 2, 3, 4, 5, 60]);
    expect(rpc).toHaveBeenCalledWith("reservar", { asientos: [1, 2, 3, 4, 5, 60] });
  });

  it("traduce el asiento ocupado y el límite de reservas que decide la SQL", async () => {
    const ocupado = clienteRpc(errorSql("AFO03", "Alguno de los asientos ya está ocupado."));
    simulado.crearClienteServidor.mockResolvedValue(ocupado.cliente);
    expect(await reservarAsientos([14])).toEqual({ ok: false, error: MENSAJES.ocupado });

    const limite = clienteRpc(errorSql("AFO02", "límite"));
    simulado.crearClienteServidor.mockResolvedValue(limite.cliente);
    expect(await reservarAsientos([14])).toEqual({ ok: false, error: MENSAJES.limiteReservas });
  });

  it("si falla algo inesperado devuelve un mensaje en español", async () => {
    simulado.crearClienteServidor.mockRejectedValue(new Error("boom"));
    expect(await reservarAsientos([14])).toEqual({ ok: false, error: MENSAJES.errorInesperado });
  });
});

describe("lanzarCompradores", () => {
  it("envía la configuración validada a iniciar_prueba", async () => {
    const { cliente, rpc } = clienteRpc({ data: salaJson(), error: null });
    simulado.crearClienteServidor.mockResolvedValue(cliente);
    const configuracion = { compradores: 30, intervalo_s: 1, asientos_por_comprador: 2 };
    expect(await lanzarCompradores(configuracion)).toEqual({ ok: true, valor: salaJson() });
    expect(rpc).toHaveBeenCalledWith("iniciar_prueba", configuracion);
  });

  it("acepta los límites: 1 y 30 compradores, intervalos 1, 2 y 5, grupos 0, 1 y 2", async () => {
    const { cliente, rpc } = clienteRpc({ data: salaJson(), error: null });
    simulado.crearClienteServidor.mockResolvedValue(cliente);
    await lanzarCompradores({ compradores: 1, intervalo_s: 5, asientos_por_comprador: 0 });
    await lanzarCompradores({ compradores: 30, intervalo_s: 2, asientos_por_comprador: 1 });
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["0 compradores", { compradores: 0, intervalo_s: 1, asientos_por_comprador: 2 }],
    ["31 compradores", { compradores: 31, intervalo_s: 1, asientos_por_comprador: 2 }],
    ["compradores decimales", { compradores: 2.5, intervalo_s: 1, asientos_por_comprador: 2 }],
    ["un intervalo de 3 s", { compradores: 5, intervalo_s: 3, asientos_por_comprador: 2 }],
    ["grupos de 3", { compradores: 5, intervalo_s: 1, asientos_por_comprador: 3 }],
    ["texto en vez de números", { compradores: "30", intervalo_s: 1, asientos_por_comprador: 2 }],
    ["nada", undefined],
  ])("rechaza %s sin llamar a Supabase", async (_caso, entrada) => {
    expect(await lanzarCompradores(entrada)).toEqual({
      ok: false,
      error: MENSAJES.configuracionInvalida,
    });
    expect(simulado.crearClienteServidor).not.toHaveBeenCalled();
  });

  it("traduce la prueba en curso y el límite de pruebas que decide la SQL", async () => {
    const configuracion = { compradores: 5, intervalo_s: 1, asientos_por_comprador: 1 };
    simulado.crearClienteServidor.mockResolvedValue(clienteRpc(errorSql("AFO05", "x")).cliente);
    expect(await lanzarCompradores(configuracion)).toEqual({
      ok: false,
      error: MENSAJES.pruebaEnCurso,
    });
    const texto = "Has usado las cinco pruebas. Podrás volver a probar a partir de las 15:30.";
    simulado.crearClienteServidor.mockResolvedValue(clienteRpc(errorSql("AFO06", texto)).cliente);
    expect(await lanzarCompradores(configuracion)).toEqual({ ok: false, error: texto });
  });

  it("si falla algo inesperado devuelve un mensaje en español", async () => {
    simulado.crearClienteServidor.mockRejectedValue(new Error("boom"));
    expect(
      await lanzarCompradores({ compradores: 5, intervalo_s: 1, asientos_por_comprador: 1 }),
    ).toEqual({ ok: false, error: MENSAJES.errorInesperado });
  });
});

describe.each([
  ["avanzarCompradores", avanzarCompradores, "avanzar_prueba"],
  ["detenerCompradores", detenerCompradores, "detener_prueba"],
] as const)("%s", (_nombre, accion, funcion) => {
  it(`llama a ${funcion} con el id de la prueba`, async () => {
    const { cliente, rpc } = clienteRpc({ data: salaJson(), error: null });
    simulado.crearClienteServidor.mockResolvedValue(cliente);
    expect(await accion(PRUEBA)).toEqual({ ok: true, valor: salaJson() });
    expect(rpc).toHaveBeenCalledWith(funcion, { prueba_id: PRUEBA });
  });

  it.each([["un id que no es un uuid", "p-1"], ["un número", 7], ["nada", undefined]])(
    "rechaza %s sin llamar a Supabase",
    async (_caso, entrada) => {
      expect(await accion(entrada)).toEqual({ ok: false, error: MENSAJES.pruebaNoEncontrada });
      expect(simulado.crearClienteServidor).not.toHaveBeenCalled();
    },
  );

  it("si falla algo inesperado devuelve un mensaje en español", async () => {
    simulado.crearClienteServidor.mockRejectedValue(new Error("boom"));
    expect(await accion(PRUEBA)).toEqual({ ok: false, error: MENSAJES.errorInesperado });
  });
});
