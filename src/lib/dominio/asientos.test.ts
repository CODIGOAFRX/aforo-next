import { describe, expect, it } from "vitest";
import { esIdAsiento, etiquetaAsiento, idDeAsiento, posicionDeAsiento } from "./asientos";

describe("esIdAsiento", () => {
  it.each([1, 2, 30, 59, 60])("acepta el id %d", (id) => {
    expect(esIdAsiento(id)).toBe(true);
  });

  it.each([0, 61, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])("rechaza el id %d", (id) => {
    expect(esIdAsiento(id)).toBe(false);
  });
});

describe("posicionDeAsiento", () => {
  it.each([
    [1, "A", 1],
    [10, "A", 10],
    [11, "B", 1],
    [14, "B", 4],
    [51, "F", 1],
    [60, "F", 10],
  ])("el id %d es la fila %s, asiento %d", (id, fila, numero) => {
    expect(posicionDeAsiento(id)).toEqual({ fila, numero });
  });

  it.each([0, 61, 2.5])("devuelve null para el id inexistente %d", (id) => {
    expect(posicionDeAsiento(id)).toBeNull();
  });
});

describe("idDeAsiento", () => {
  it.each([
    ["A", 1, 1],
    ["A", 10, 10],
    ["B", 1, 11],
    ["B", 4, 14],
    ["F", 10, 60],
  ])("la fila %s, asiento %d es el id %d", (fila, numero, id) => {
    expect(idDeAsiento(fila, numero)).toBe(id);
  });

  it.each([
    ["G", 1],
    ["a", 1],
    ["", 1],
    ["A", 0],
    ["A", 11],
    ["C", 2.5],
  ])("devuelve null para la fila %s, asiento %d", (fila, numero) => {
    expect(idDeAsiento(fila, numero)).toBeNull();
  });

  it("es la inversa de posicionDeAsiento para los 60 asientos", () => {
    for (let id = 1; id <= 60; id++) {
      const posicion = posicionDeAsiento(id);
      expect(posicion).not.toBeNull();
      if (posicion) expect(idDeAsiento(posicion.fila, posicion.numero)).toBe(id);
    }
  });
});

describe("etiquetaAsiento", () => {
  it("junta fila y número", () => {
    expect(etiquetaAsiento(1)).toBe("A1");
    expect(etiquetaAsiento(14)).toBe("B4");
    expect(etiquetaAsiento(60)).toBe("F10");
  });

  it("devuelve null si el id no existe", () => {
    expect(etiquetaAsiento(0)).toBeNull();
    expect(etiquetaAsiento(61)).toBeNull();
  });
});
