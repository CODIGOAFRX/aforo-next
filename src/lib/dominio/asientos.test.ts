import { describe, expect, it } from "vitest";
import {
  asientoVecino,
  describirAsiento,
  esIdAsiento,
  esTeclaPlano,
  etiquetaAsiento,
  idDeAsiento,
  posicionDeAsiento,
} from "./asientos";
import type { EstadoAsiento } from "./tipos";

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

describe("asientoVecino", () => {
  it("mueve a izquierda y derecha dentro de la fila", () => {
    expect(asientoVecino(14, "ArrowLeft")).toBe(13);
    expect(asientoVecino(14, "ArrowRight")).toBe(15);
  });

  it("no cruza de fila por los lados", () => {
    expect(asientoVecino(11, "ArrowLeft")).toBe(11);
    expect(asientoVecino(10, "ArrowRight")).toBe(10);
  });

  it("sube y baja de fila manteniendo el número", () => {
    expect(asientoVecino(14, "ArrowUp")).toBe(4);
    expect(asientoVecino(14, "ArrowDown")).toBe(24);
  });

  it("no sale del plano por arriba ni por abajo", () => {
    expect(asientoVecino(4, "ArrowUp")).toBe(4);
    expect(asientoVecino(57, "ArrowDown")).toBe(57);
  });

  it("Inicio y Fin van al primer y al último asiento de la fila", () => {
    expect(asientoVecino(15, "Home")).toBe(11);
    expect(asientoVecino(15, "End")).toBe(20);
  });

  it("con un id que no existe no se mueve", () => {
    expect(asientoVecino(61, "ArrowLeft")).toBe(61);
  });

  it("reconoce sólo las teclas del plano", () => {
    expect(esTeclaPlano("ArrowUp")).toBe(true);
    expect(esTeclaPlano("End")).toBe(true);
    expect(esTeclaPlano("Enter")).toBe(false);
    expect(esTeclaPlano("Tab")).toBe(false);
  });
});

describe("describirAsiento", () => {
  const asiento = (estado: EstadoAsiento) => ({ id: 14, fila: "B" as const, numero: 4, estado });

  it("nombra fila, número y estado", () => {
    expect(describirAsiento(asiento("LIBRE"), false)).toBe("Fila B, asiento 4, libre");
    expect(describirAsiento(asiento("LIBRE"), true)).toBe("Fila B, asiento 4, seleccionado");
    expect(describirAsiento(asiento("OCUPADO"), false)).toBe("Fila B, asiento 4, ocupado");
    expect(describirAsiento(asiento("TUYO"), false)).toBe("Fila B, asiento 4, reservado por ti");
  });

  it("un asiento ocupado se anuncia como ocupado aunque siga en la selección", () => {
    expect(describirAsiento(asiento("OCUPADO"), true)).toBe("Fila B, asiento 4, ocupado");
  });
});
