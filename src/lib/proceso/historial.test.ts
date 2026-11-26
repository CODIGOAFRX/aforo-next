import { describe, expect, it } from "vitest";
import {
  contar,
  leerDirectrices,
  leerInforme,
  leerTareas,
  rangoDirectrices,
  resumirHistorial,
  unirInformes,
} from "./historial";

const PLAN = `# Plan

## Tareas

### [x] t01 · Base del proyecto (aprobada en 2 rondas)
- algo

### [x] t03 · Base de datos y sesión (necesita al usuario) (aprobada en 1 ronda)

### [ ] t07 · «Cómo está construido» y pulido

### [ ] t08 · Publicación (necesita al usuario)

### No es una tarea
`;

describe("leerTareas", () => {
  it("lee el id, el título limpio, si está hecha y sus rondas", () => {
    expect(leerTareas(PLAN)).toEqual([
      { id: "t01", titulo: "Base del proyecto", hecha: true, rondas: 2 },
      { id: "t03", titulo: "Base de datos y sesión", hecha: true, rondas: 1 },
      { id: "t07", titulo: "«Cómo está construido» y pulido", hecha: false, rondas: null },
      { id: "t08", titulo: "Publicación", hecha: false, rondas: null },
    ]);
  });

  it("no devuelve nada si el plan no tiene tareas", () => {
    expect(leerTareas("# Plan\n\nSin tareas todavía.")).toEqual([]);
  });

  it("entiende los saltos de línea de Windows", () => {
    expect(leerTareas("### [x] t02 · Reglas (aprobada en 1 ronda)\r\n")).toEqual([
      { id: "t02", titulo: "Reglas", hecha: true, rondas: 1 },
    ]);
  });
});

describe("leerInforme", () => {
  it("lee la tarea, la ronda y los fallos de un informe con fallos", () => {
    expect(leerInforme("t04-ronda1.md", "- **Veredicto:** FALLOS (2)\n")).toEqual({
      tarea: "t04",
      ronda: 1,
      archivo: "t04-ronda1.md",
      veredicto: "FALLOS",
      fallos: 2,
    });
  });

  it("un informe aprobado no tiene fallos", () => {
    expect(leerInforme("t06-ronda1.md", "- **Veredicto:** APROBADO")).toMatchObject({
      veredicto: "APROBADO",
      fallos: 0,
    });
  });

  it("si dice FALLOS sin número, cuenta uno", () => {
    expect(leerInforme("t05-ronda3.md", "**Veredicto:** FALLOS")?.fallos).toBe(1);
  });

  it("sin veredicto legible, lo deja en null", () => {
    expect(leerInforme("t02-ronda1.md", "Informe a medias")).toMatchObject({
      veredicto: null,
      fallos: 0,
    });
  });

  it("descarta los archivos que no son informes", () => {
    expect(leerInforme(".gitkeep", "")).toBeNull();
    expect(leerInforme("notas.md", "**Veredicto:** APROBADO")).toBeNull();
  });
});

describe("unirInformes y resumirHistorial", () => {
  const tareas = leerTareas(PLAN);
  const informes = [
    leerInforme("t01-ronda2.md", "**Veredicto:** APROBADO"),
    leerInforme("t01-ronda1.md", "**Veredicto:** FALLOS (1)"),
    leerInforme("t03-ronda1.md", "**Veredicto:** APROBADO"),
    leerInforme("t07-ronda1.md", "**Veredicto:** FALLOS (3)"),
  ].filter((informe) => informe !== null);
  const unidas = unirInformes(tareas, informes);

  it("asigna a cada tarea sus informes en orden de ronda", () => {
    expect(unidas[0].informes.map((informe) => informe.ronda)).toEqual([1, 2]);
    expect(unidas[1].informes).toHaveLength(1);
    expect(unidas[3].informes).toEqual([]);
  });

  it("resume las tareas aprobadas, las rondas y los fallos devueltos", () => {
    expect(resumirHistorial(unidas)).toEqual({
      tareas: 4,
      aprobadas: 2,
      rondas: 3,
      aLaPrimera: 1,
      informes: 4,
      fallosDevueltos: 4,
    });
  });

  it("sin tareas, todo vale cero", () => {
    expect(resumirHistorial([])).toEqual({
      tareas: 0,
      aprobadas: 0,
      rondas: 0,
      aLaPrimera: 0,
      informes: 0,
      fallosDevueltos: 0,
    });
  });
});

describe("leerDirectrices", () => {
  const DIRECTRICES = `# Directrices

Texto de introducción.

## Compilación y pruebas

- **D01.** Lint.
- **D02.** Tipos.

## Vacío

## Proceso

- **D24.** Nada fuera.
  - Una sublista que no cuenta.
`;

  it("agrupa las directrices por apartado y omite los vacíos", () => {
    expect(leerDirectrices(DIRECTRICES)).toEqual([
      { titulo: "Compilación y pruebas", ids: ["D01", "D02"] },
      { titulo: "Proceso", ids: ["D24"] },
    ]);
  });

  it("da el rango de cada grupo", () => {
    const [compilacion, proceso] = leerDirectrices(DIRECTRICES);
    expect(rangoDirectrices(compilacion)).toBe("D01–D02");
    expect(rangoDirectrices(proceso)).toBe("D24");
  });
});

describe("contar", () => {
  it("usa el singular sólo con uno", () => {
    expect(contar(1, "ronda", "rondas")).toBe("1 ronda");
    expect(contar(0, "ronda", "rondas")).toBe("0 rondas");
    expect(contar(9, "ronda", "rondas")).toBe("9 rondas");
  });
});
