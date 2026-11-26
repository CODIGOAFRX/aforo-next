import { describe, expect, it } from "vitest";
import { calcularPlano } from "./plano";
import {
  alternarAsiento,
  depurarSeleccion,
  evaluarReserva,
  reservasManualesRestantes,
  validarConfiguracionPrueba,
  validarSeleccion,
} from "./seleccion";
import { MENSAJES, type Asiento, type EstadoAsiento, type Origen, type Reserva } from "./tipos";

const AHORA = new Date("2026-11-26T12:00:00.000Z");
const MS = AHORA.getTime();

function reserva(asientos: number[], expiraEnMs: number, origen: Origen = "TU"): Reserva {
  return {
    id: `r-${asientos.join("-")}-${expiraEnMs}`,
    user_id: "usuario",
    asientos,
    origen,
    creada_en: new Date(expiraEnMs - 300_000).toISOString(),
    expira_en: new Date(expiraEnMs).toISOString(),
  };
}

describe("validarSeleccion", () => {
  it("rechaza una selección vacía (0 asientos)", () => {
    expect(validarSeleccion([])).toEqual({ ok: false, error: MENSAJES.seleccionInvalida });
  });

  it("acepta 1 asiento", () => {
    expect(validarSeleccion([7])).toEqual({ ok: true, valor: [7] });
  });

  it("acepta 6 asientos", () => {
    expect(validarSeleccion([1, 2, 3, 4, 5, 6])).toEqual({ ok: true, valor: [1, 2, 3, 4, 5, 6] });
  });

  it("rechaza 7 asientos", () => {
    expect(validarSeleccion([1, 2, 3, 4, 5, 6, 7]).ok).toBe(false);
  });

  it("rechaza el id 0 y el 61", () => {
    expect(validarSeleccion([0]).ok).toBe(false);
    expect(validarSeleccion([61]).ok).toBe(false);
    expect(validarSeleccion([5, 61]).ok).toBe(false);
  });

  it("acepta el id 1 y el 60", () => {
    expect(validarSeleccion([1]).ok).toBe(true);
    expect(validarSeleccion([60]).ok).toBe(true);
    expect(validarSeleccion([1, 60]).ok).toBe(true);
  });

  it("rechaza asientos repetidos", () => {
    expect(validarSeleccion([3, 3]).ok).toBe(false);
    expect(validarSeleccion([1, 2, 1]).ok).toBe(false);
  });

  it("rechaza ids que no son enteros", () => {
    expect(validarSeleccion([1.5]).ok).toBe(false);
    expect(validarSeleccion([Number.NaN]).ok).toBe(false);
  });

  it("devuelve los asientos ordenados sin tocar la entrada", () => {
    const entrada = [42, 5, 17];
    expect(validarSeleccion(entrada)).toEqual({ ok: true, valor: [5, 17, 42] });
    expect(entrada).toEqual([42, 5, 17]);
  });
});

describe("reservasManualesRestantes", () => {
  it("empieza en diez", () => {
    expect(reservasManualesRestantes([])).toBe(10);
  });

  it("sólo descuenta las reservas del visitante, también las caducadas", () => {
    const reservas = [
      reserva([1], MS - 1),
      reserva([2], MS + 1),
      reserva([3], MS + 1, "AUTOMATICO"),
      reserva([4], MS + 1, "AUTOMATICO"),
    ];
    expect(reservasManualesRestantes(reservas)).toBe(8);
  });

  it("no baja de cero", () => {
    const reservas = Array.from({ length: 12 }, (_, i) => reserva([i + 1], MS - 1));
    expect(reservasManualesRestantes(reservas)).toBe(0);
  });
});

describe("evaluarReserva", () => {
  it("permite reservar asientos libres", () => {
    expect(evaluarReserva([12, 11], [], AHORA)).toEqual({ ok: true, valor: [11, 12] });
  });

  it("avisa si alguno está ocupado por una reserva vigente", () => {
    const reservas = [reserva([11], MS + 1, "AUTOMATICO")];
    expect(evaluarReserva([10, 11], reservas, AHORA)).toEqual({ ok: false, error: MENSAJES.ocupado });
  });

  it("la reserva todavía ocupa un milisegundo antes de caducar", () => {
    const reservas = [reserva([11], MS + 1)];
    expect(evaluarReserva([11], reservas, AHORA).ok).toBe(false);
  });

  it("en el instante exacto de caducar el asiento ya está libre", () => {
    const reservas = [reserva([11], MS)];
    expect(evaluarReserva([11], reservas, AHORA)).toEqual({ ok: true, valor: [11] });
  });

  it("al llegar a diez reservas manuales avisa del límite", () => {
    const reservas = Array.from({ length: 10 }, (_, i) => reserva([i + 1], MS - 1));
    expect(evaluarReserva([30], reservas, AHORA)).toEqual({
      ok: false,
      error: MENSAJES.limiteReservas,
    });
  });

  it("las reservas automáticas no cuentan para el límite", () => {
    const reservas = Array.from({ length: 10 }, (_, i) => reserva([i + 1], MS - 1, "AUTOMATICO"));
    expect(evaluarReserva([30], reservas, AHORA).ok).toBe(true);
  });

  it("comprueba primero la selección, después el límite y al final la ocupación", () => {
    const llenas = Array.from({ length: 10 }, (_, i) => reserva([i + 1], MS + 1));
    expect(evaluarReserva([], llenas, AHORA)).toEqual({
      ok: false,
      error: MENSAJES.seleccionInvalida,
    });
    expect(evaluarReserva([1], llenas, AHORA)).toEqual({
      ok: false,
      error: MENSAJES.limiteReservas,
    });
  });
});

describe("validarConfiguracionPrueba", () => {
  const base = { compradores: 10, intervalo_s: 2, asientos_por_comprador: 0 };

  it("acepta de 1 a 30 compradores", () => {
    expect(validarConfiguracionPrueba({ ...base, compradores: 1 }).ok).toBe(true);
    expect(validarConfiguracionPrueba({ ...base, compradores: 30 }).ok).toBe(true);
  });

  it("rechaza 0, 31 y números no enteros de compradores", () => {
    for (const compradores of [0, 31, 2.5]) {
      expect(validarConfiguracionPrueba({ ...base, compradores })).toEqual({
        ok: false,
        error: MENSAJES.configuracionInvalida,
      });
    }
  });

  it("sólo admite intervalos de 1, 2 o 5 segundos", () => {
    for (const intervalo_s of [1, 2, 5]) {
      expect(validarConfiguracionPrueba({ ...base, intervalo_s }).ok).toBe(true);
    }
    for (const intervalo_s of [0, 3, 4, 10]) {
      expect(validarConfiguracionPrueba({ ...base, intervalo_s }).ok).toBe(false);
    }
  });

  it("sólo admite grupos aleatorios (0), de uno o de dos", () => {
    for (const asientos_por_comprador of [0, 1, 2]) {
      expect(validarConfiguracionPrueba({ ...base, asientos_por_comprador }).ok).toBe(true);
    }
    for (const asientos_por_comprador of [-1, 3, 1.5]) {
      expect(validarConfiguracionPrueba({ ...base, asientos_por_comprador }).ok).toBe(false);
    }
  });

  it("devuelve la configuración tipada", () => {
    expect(validarConfiguracionPrueba({ compradores: 30, intervalo_s: 5, asientos_por_comprador: 2 }))
      .toEqual({ ok: true, valor: { compradores: 30, intervalo_s: 5, asientos_por_comprador: 2 } });
  });
});

describe("alternarAsiento", () => {
  const asiento = (id: number, estado: EstadoAsiento = "LIBRE"): Asiento => ({
    id,
    fila: "A",
    numero: id,
    estado,
  });

  it("añade un asiento libre y devuelve la selección ordenada", () => {
    expect(alternarAsiento([5, 2], asiento(3))).toEqual({ ok: true, valor: [2, 3, 5] });
  });

  it("quita un asiento que ya estaba elegido", () => {
    expect(alternarAsiento([2, 3, 5], asiento(3))).toEqual({ ok: true, valor: [2, 5] });
  });

  it("deja quitar un asiento elegido aunque ya no esté libre", () => {
    expect(alternarAsiento([2, 3], asiento(3, "OCUPADO"))).toEqual({ ok: true, valor: [2] });
  });

  it("permite llegar a seis asientos", () => {
    expect(alternarAsiento([1, 2, 3, 4, 5], asiento(6))).toEqual({
      ok: true,
      valor: [1, 2, 3, 4, 5, 6],
    });
  });

  it("no deja elegir un séptimo asiento", () => {
    expect(alternarAsiento([1, 2, 3, 4, 5, 6], asiento(7))).toEqual({
      ok: false,
      error: MENSAJES.maximoSeleccion,
    });
  });

  it("no deja elegir un asiento ocupado ni uno que ya es tuyo", () => {
    expect(alternarAsiento([], asiento(4, "OCUPADO"))).toEqual({
      ok: false,
      error: MENSAJES.asientoOcupado,
    });
    expect(alternarAsiento([], asiento(4, "TUYO"))).toEqual({
      ok: false,
      error: MENSAJES.asientoTuyo,
    });
  });
});

describe("depurarSeleccion", () => {
  it("quita los asientos que ya no están libres y conserva el resto", () => {
    const plano = calcularPlano(
      [reserva([3], MS + 60_000, "AUTOMATICO"), reserva([5], MS + 60_000, "TU")],
      AHORA,
    );
    expect(depurarSeleccion([2, 3, 5, 9], plano)).toEqual([2, 9]);
  });

  it("si la reserva que lo ocupaba ha caducado, el asiento sigue elegido", () => {
    const plano = calcularPlano([reserva([3], MS, "AUTOMATICO")], AHORA);
    expect(depurarSeleccion([3], plano)).toEqual([3]);
  });
});
