import { describe, expect, it } from "vitest";
import { desfaseReloj, formatearCuentaAtras, segundosRestantes } from "./tiempo";
import type { Reserva } from "./tipos";

const AHORA = new Date("2026-11-26T12:00:00.000Z");

function reservaQueExpira(expira_en: string): Reserva {
  return {
    id: "r-1",
    user_id: "usuario",
    asientos: [1],
    origen: "TU",
    creada_en: "2026-11-26T11:55:00.000Z",
    expira_en,
  };
}

describe("segundosRestantes", () => {
  it("cuenta cinco minutos completos al crearse", () => {
    expect(segundosRestantes(reservaQueExpira("2026-11-26T12:05:00.000Z"), AHORA)).toBe(300);
  });

  it("redondea hacia arriba los segundos incompletos", () => {
    expect(segundosRestantes(reservaQueExpira("2026-11-26T12:00:00.200Z"), AHORA)).toBe(1);
  });

  it("da 0 en el instante exacto de caducar y después", () => {
    expect(segundosRestantes(reservaQueExpira("2026-11-26T12:00:00.000Z"), AHORA)).toBe(0);
    expect(segundosRestantes(reservaQueExpira("2026-11-26T11:59:00.000Z"), AHORA)).toBe(0);
  });

  it("entiende las fechas con microsegundos y zona que devuelve Postgres", () => {
    const reserva = reservaQueExpira("2026-11-26T12:04:59.123456+00:00");
    expect(segundosRestantes(reserva, AHORA)).toBe(300);
  });
});

describe("formatearCuentaAtras", () => {
  it.each([
    [300, "5:00"],
    [299, "4:59"],
    [61, "1:01"],
    [9, "0:09"],
    [0, "0:00"],
    [-5, "0:00"],
  ])("%d segundos se muestran como %s", (segundos, texto) => {
    expect(formatearCuentaAtras(segundos)).toBe(texto);
  });
});

describe("desfaseReloj", () => {
  it("es positivo si el servidor va por delante del navegador", () => {
    expect(desfaseReloj("2026-11-26T12:00:02.000Z", AHORA.getTime())).toBe(2000);
  });

  it("es negativo si el servidor va por detrás", () => {
    expect(desfaseReloj("2026-11-26T11:59:59.500+00:00", AHORA.getTime())).toBe(-500);
  });
});
