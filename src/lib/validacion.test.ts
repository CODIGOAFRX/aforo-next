import { describe, expect, it } from "vitest";
import { esquemaAsientos, esquemaConfiguracionPrueba, esquemaIdPrueba } from "./validacion";

describe("esquemaAsientos", () => {
  it("acepta de 1 a 6 ids distintos entre 1 y 60", () => {
    expect(esquemaAsientos.safeParse([1]).success).toBe(true);
    expect(esquemaAsientos.safeParse([1, 2, 3, 4, 5, 60]).success).toBe(true);
  });

  it("rechaza 0 y 7 asientos", () => {
    expect(esquemaAsientos.safeParse([]).success).toBe(false);
    expect(esquemaAsientos.safeParse([1, 2, 3, 4, 5, 6, 7]).success).toBe(false);
  });

  it("rechaza ids fuera del plano, decimales y repetidos", () => {
    expect(esquemaAsientos.safeParse([0]).success).toBe(false);
    expect(esquemaAsientos.safeParse([61]).success).toBe(false);
    expect(esquemaAsientos.safeParse([1.5]).success).toBe(false);
    expect(esquemaAsientos.safeParse([4, 4]).success).toBe(false);
    expect(esquemaAsientos.safeParse("1,2").success).toBe(false);
  });
});

describe("esquemaConfiguracionPrueba", () => {
  const valida = { compradores: 30, intervalo_s: 2, asientos_por_comprador: 0 };

  it("acepta los límites de la función SQL", () => {
    expect(esquemaConfiguracionPrueba.safeParse(valida).success).toBe(true);
    expect(esquemaConfiguracionPrueba.safeParse({ ...valida, compradores: 1 }).success).toBe(true);
    for (const intervalo_s of [1, 2, 5]) {
      expect(esquemaConfiguracionPrueba.safeParse({ ...valida, intervalo_s }).success).toBe(true);
    }
    for (const asientos_por_comprador of [0, 1, 2]) {
      expect(
        esquemaConfiguracionPrueba.safeParse({ ...valida, asientos_por_comprador }).success,
      ).toBe(true);
    }
  });

  it("rechaza compradores fuera de 1–30, intervalos y grupos no previstos", () => {
    expect(esquemaConfiguracionPrueba.safeParse({ ...valida, compradores: 0 }).success).toBe(false);
    expect(esquemaConfiguracionPrueba.safeParse({ ...valida, compradores: 31 }).success).toBe(false);
    expect(esquemaConfiguracionPrueba.safeParse({ ...valida, intervalo_s: 3 }).success).toBe(false);
    expect(
      esquemaConfiguracionPrueba.safeParse({ ...valida, asientos_por_comprador: 3 }).success,
    ).toBe(false);
  });
});

describe("esquemaIdPrueba", () => {
  it("sólo acepta uuid", () => {
    expect(esquemaIdPrueba.safeParse("1b4e28ba-2fa1-4d2b-883f-0016d3cca427").success).toBe(true);
    expect(esquemaIdPrueba.safeParse("prueba-1").success).toBe(false);
  });
});
