import { describe, expect, it } from "vitest";
import {
  asientosOcupados,
  calcularPlano,
  estadoReserva,
  reservaVigente,
  reservasVigentes,
  resumenSala,
} from "./plano";
import type { Origen, Reserva } from "./tipos";

const AHORA = new Date("2026-11-26T12:00:00.000Z");
const MS = AHORA.getTime();

function reserva(asientos: number[], expiraEnMs: number, origen: Origen = "TU"): Reserva {
  return {
    id: `r-${asientos.join("-")}-${expiraEnMs}-${origen}`,
    user_id: "usuario",
    asientos,
    origen,
    creada_en: new Date(expiraEnMs - 300_000).toISOString(),
    expira_en: new Date(expiraEnMs).toISOString(),
  };
}

function estadoDe(plano: ReturnType<typeof calcularPlano>, id: number) {
  return plano.find((asiento) => asiento.id === id)?.estado;
}

describe("reservaVigente y estadoReserva", () => {
  it("es vigente si caduca después de ahora", () => {
    const r = reserva([1], MS + 1);
    expect(reservaVigente(r, AHORA)).toBe(true);
    expect(estadoReserva(r, AHORA)).toBe("VIGENTE");
  });

  it("en el instante exacto de caducar ya no es vigente", () => {
    const r = reserva([1], MS);
    expect(reservaVigente(r, AHORA)).toBe(false);
    expect(estadoReserva(r, AHORA)).toBe("CADUCADA");
  });

  it("después de caducar no es vigente", () => {
    expect(estadoReserva(reserva([1], MS - 60_000), AHORA)).toBe("CADUCADA");
  });

  it("entiende fechas con zona horaria, como las que devuelve Postgres", () => {
    const r = { ...reserva([1], MS), expira_en: "2026-11-26T13:00:00.001+01:00" };
    expect(reservaVigente(r, AHORA)).toBe(true);
  });
});

describe("reservasVigentes y asientosOcupados", () => {
  it("sólo tienen en cuenta las reservas vigentes", () => {
    const vigente = reserva([1, 2], MS + 1000);
    const justoCaducada = reserva([3], MS);
    const caducada = reserva([4], MS - 1000, "AUTOMATICO");
    const reservas = [vigente, justoCaducada, caducada];
    expect(reservasVigentes(reservas, AHORA)).toEqual([vigente]);
    expect([...asientosOcupados(reservas, AHORA)]).toEqual([1, 2]);
  });
});

describe("calcularPlano", () => {
  it("sin reservas devuelve los 60 asientos libres y en orden", () => {
    const plano = calcularPlano([], AHORA);
    expect(plano).toHaveLength(60);
    expect(plano.map((a) => a.id)).toEqual(Array.from({ length: 60 }, (_, i) => i + 1));
    expect(plano.every((a) => a.estado === "LIBRE")).toBe(true);
  });

  it("asigna fila y número a cada asiento", () => {
    const plano = calcularPlano([], AHORA);
    expect(plano[0]).toMatchObject({ id: 1, fila: "A", numero: 1 });
    expect(plano[9]).toMatchObject({ id: 10, fila: "A", numero: 10 });
    expect(plano[10]).toMatchObject({ id: 11, fila: "B", numero: 1 });
    expect(plano[59]).toMatchObject({ id: 60, fila: "F", numero: 10 });
  });

  it("marca como tuyos los asientos de tus reservas vigentes", () => {
    const plano = calcularPlano([reserva([14, 15], MS + 1000)], AHORA);
    expect(estadoDe(plano, 14)).toBe("TUYO");
    expect(estadoDe(plano, 15)).toBe("TUYO");
    expect(estadoDe(plano, 16)).toBe("LIBRE");
  });

  it("marca como ocupados los asientos de los compradores automáticos", () => {
    const plano = calcularPlano([reserva([1, 60], MS + 1000, "AUTOMATICO")], AHORA);
    expect(estadoDe(plano, 1)).toBe("OCUPADO");
    expect(estadoDe(plano, 60)).toBe("OCUPADO");
  });

  it("un milisegundo antes de caducar el asiento sigue ocupado", () => {
    const plano = calcularPlano(
      [reserva([5], MS + 1), reserva([6], MS + 1, "AUTOMATICO")],
      AHORA,
    );
    expect(estadoDe(plano, 5)).toBe("TUYO");
    expect(estadoDe(plano, 6)).toBe("OCUPADO");
  });

  it("en el instante exacto de caducar el asiento vuelve a estar libre", () => {
    const plano = calcularPlano([reserva([5], MS), reserva([6], MS, "AUTOMATICO")], AHORA);
    expect(estadoDe(plano, 5)).toBe("LIBRE");
    expect(estadoDe(plano, 6)).toBe("LIBRE");
  });

  it("una reserva caducada no tapa a una vigente del mismo asiento", () => {
    const plano = calcularPlano(
      [reserva([8], MS - 1000), reserva([8], MS + 1000, "AUTOMATICO")],
      AHORA,
    );
    expect(estadoDe(plano, 8)).toBe("OCUPADO");
  });

  it("si coincidieran una reserva tuya y una automática, gana «TUYO» en cualquier orden", () => {
    const tuya = reserva([9], MS + 1000);
    const automatica = reserva([9], MS + 1000, "AUTOMATICO");
    expect(estadoDe(calcularPlano([tuya, automatica], AHORA), 9)).toBe("TUYO");
    expect(estadoDe(calcularPlano([automatica, tuya], AHORA), 9)).toBe("TUYO");
  });

  it("ignora ids fuera del plano", () => {
    const plano = calcularPlano([reserva([0, 61], MS + 1000)], AHORA);
    expect(plano).toHaveLength(60);
    expect(plano.every((a) => a.estado === "LIBRE")).toBe(true);
  });
});

describe("resumenSala", () => {
  it("cuenta sólo las reservas vigentes, separadas por origen", () => {
    const reservas = [
      reserva([1, 2], MS + 1000),
      reserva([3], MS),
      reserva([4, 5, 6], MS + 1000, "AUTOMATICO"),
      reserva([7], MS + 1000, "AUTOMATICO"),
      reserva([8], MS - 1000, "AUTOMATICO"),
    ];
    expect(resumenSala(reservas, AHORA)).toEqual({
      total: 3,
      tuyas: 1,
      automaticas: 2,
      asientosOcupados: 6,
    });
  });

  it("con la sala vacía todo es cero", () => {
    expect(resumenSala([], AHORA)).toEqual({ total: 0, tuyas: 0, automaticas: 0, asientosOcupados: 0 });
  });
});
