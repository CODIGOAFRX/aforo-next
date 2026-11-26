import { describe, expect, it } from "vitest";
import { posicionDeAsiento } from "./asientos";
import { elegirGrupo, esGrupoContiguo, gruposLibres, tamanoGrupo, type Azar } from "./grupos";

// Generador congruencial: el mismo azar en cada ejecución.
function azarConSemilla(semilla: number): Azar {
  let estado = semilla;
  return () => {
    estado = (estado * 1664525 + 1013904223) % 2 ** 32;
    return estado / 2 ** 32;
  };
}

describe("esGrupoContiguo", () => {
  it("acepta asientos consecutivos de la misma fila, en cualquier orden", () => {
    expect(esGrupoContiguo([5])).toBe(true);
    expect(esGrupoContiguo([1, 2, 3])).toBe(true);
    expect(esGrupoContiguo([3, 1, 2])).toBe(true);
    expect(esGrupoContiguo([9, 10])).toBe(true);
    expect(esGrupoContiguo([59, 60])).toBe(true);
  });

  it("rechaza grupos que cruzarían de fila", () => {
    expect(esGrupoContiguo([10, 11])).toBe(false);
    expect(esGrupoContiguo([9, 10, 11])).toBe(false);
    expect(esGrupoContiguo([20, 21])).toBe(false);
  });

  it("rechaza huecos, repetidos, grupos vacíos e ids fuera del plano", () => {
    expect(esGrupoContiguo([1, 3])).toBe(false);
    expect(esGrupoContiguo([2, 2])).toBe(false);
    expect(esGrupoContiguo([])).toBe(false);
    expect(esGrupoContiguo([0, 1])).toBe(false);
    expect(esGrupoContiguo([60, 61])).toBe(false);
  });
});

describe("gruposLibres", () => {
  it("con la sala vacía hay 60, 54 y 48 grupos de 1, 2 y 3 asientos", () => {
    expect(gruposLibres(1, new Set())).toHaveLength(60);
    expect(gruposLibres(2, new Set())).toHaveLength(54);
    expect(gruposLibres(3, new Set())).toHaveLength(48);
  });

  it("ningún grupo cruza de fila", () => {
    for (const tamano of [1, 2, 3]) {
      const grupos = gruposLibres(tamano, new Set());
      expect(grupos.every(esGrupoContiguo)).toBe(true);
      expect(grupos).not.toContainEqual([10, 11]);
      expect(grupos).not.toContainEqual([9, 10, 11]);
    }
  });

  it("devuelve los grupos en orden de id y del tamaño pedido", () => {
    const grupos = gruposLibres(3, new Set());
    expect(grupos[0]).toEqual([1, 2, 3]);
    expect(grupos[7]).toEqual([8, 9, 10]);
    expect(grupos[8]).toEqual([11, 12, 13]);
    expect(grupos.at(-1)).toEqual([58, 59, 60]);
  });

  it("descarta los grupos que tocan un asiento ocupado", () => {
    // Fila A con todo ocupado salvo el 9 y el 10.
    const ocupados = new Set([1, 2, 3, 4, 5, 6, 7, 8]);
    const deDos = gruposLibres(2, ocupados).filter((g) => posicionDeAsiento(g[0])?.fila === "A");
    expect(deDos).toEqual([[9, 10]]);
    const deTres = gruposLibres(3, ocupados).filter((g) => posicionDeAsiento(g[0])?.fila === "A");
    expect(deTres).toEqual([]);
  });

  it("con la sala llena no hay grupos", () => {
    const todos = new Set(Array.from({ length: 60 }, (_, i) => i + 1));
    expect(gruposLibres(1, todos)).toEqual([]);
  });

  it("devuelve una lista vacía para tamaños imposibles", () => {
    expect(gruposLibres(0, new Set())).toEqual([]);
    expect(gruposLibres(11, new Set())).toEqual([]);
    expect(gruposLibres(1.5, new Set())).toEqual([]);
  });
});

describe("tamanoGrupo", () => {
  it("usa el tamaño fijado sin consultar el azar", () => {
    const azar: Azar = () => {
      throw new Error("No debería consultarse");
    };
    expect(tamanoGrupo(1, azar)).toBe(1);
    expect(tamanoGrupo(2, azar)).toBe(2);
  });

  it("en modo aleatorio da de 1 a 3 asientos", () => {
    expect(tamanoGrupo(0, () => 0)).toBe(1);
    expect(tamanoGrupo(0, () => 0.34)).toBe(2);
    expect(tamanoGrupo(0, () => 0.67)).toBe(3);
    expect(tamanoGrupo(0, () => 0.999999)).toBe(3);
  });
});

describe("elegirGrupo", () => {
  it("sin grupos devuelve null («Sin disponibilidad»)", () => {
    expect(elegirGrupo([], () => 0.5)).toBeNull();
  });

  it("elige según el azar, del primero al último", () => {
    const grupos = [[1], [2], [3], [4]];
    expect(elegirGrupo(grupos, () => 0)).toEqual([1]);
    expect(elegirGrupo(grupos, () => 0.5)).toEqual([3]);
    expect(elegirGrupo(grupos, () => 0.999999)).toEqual([4]);
  });
});

describe("compradores automáticos encadenados", () => {
  it("30 compradores con grupos de 2 llenan el plano sin solapes", () => {
    const azar = azarConSemilla(7);
    const ocupados = new Set<number>();
    let sinDisponibilidad = 0;
    for (let comprador = 1; comprador <= 30; comprador++) {
      const grupo = elegirGrupo(gruposLibres(tamanoGrupo(2, azar), ocupados), azar);
      if (!grupo) {
        sinDisponibilidad++;
        continue;
      }
      expect(esGrupoContiguo(grupo)).toBe(true);
      for (const id of grupo) {
        expect(ocupados.has(id)).toBe(false);
        ocupados.add(id);
      }
    }
    // Con huecos sueltos puede quedar alguno sin sitio, pero cada uno que reserva ocupa dos asientos nuevos.
    expect(ocupados.size).toBe((30 - sinDisponibilidad) * 2);
    expect(ocupados.size).toBeLessThanOrEqual(60);
  });
});

describe("mismos resultados que la app original", () => {
  // Valores obtenidos con `advance` de ../AFORO/cloudflare/src/domain.js y el mismo generador:
  // tres compradores seguidos, cada uno con lo que dejan libre los anteriores.
  it.each([
    [42, 0, [], [[6], [15, 16], [2, 3]]],
    [3, 2, [1, 2, 3, 4, 5, 6, 7, 8], [[21, 22], [38, 39], [54, 55]]],
    [11, 1, [], [[15], [18], [23]]],
  ] as const)("semilla %d, grupos de %d", (semilla, asientos, ocupadosIniciales, esperados) => {
    const azar = azarConSemilla(semilla);
    const ocupados = new Set<number>(ocupadosIniciales);
    const elegidos: number[][] = [];
    for (let comprador = 0; comprador < 3; comprador++) {
      const grupo = elegirGrupo(gruposLibres(tamanoGrupo(asientos, azar), ocupados), azar) ?? [];
      grupo.forEach((id) => ocupados.add(id));
      elegidos.push(grupo);
    }
    expect(elegidos).toEqual(esperados);
  });
});
