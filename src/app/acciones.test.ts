import { beforeEach, describe, expect, it, vi } from "vitest";
import { MENSAJES } from "@/lib/dominio";
import { clienteRpc, errorSql, salaJson } from "@/test/supabase-simulado";

const simulado = vi.hoisted(() => ({ crearClienteServidor: vi.fn() }));
vi.mock("@/lib/supabase/servidor", () => simulado);

import { consultarSala, reservarAsientos } from "./acciones";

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
