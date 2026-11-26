// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { leerHistorialDelRepositorio } from "./archivos";

const temporales: string[] = [];

function proyectoDePrueba(): string {
  const raiz = mkdtempSync(path.join(tmpdir(), "aforo-historial-"));
  temporales.push(raiz);
  mkdirSync(path.join(raiz, "docs", "informes-testing"), { recursive: true });
  writeFileSync(
    path.join(raiz, "PLAN.md"),
    "### [x] t01 · Base (aprobada en 2 rondas)\n### [ ] t02 · Reglas\n",
  );
  writeFileSync(path.join(raiz, "DIRECTRICES.md"), "## Código\n\n- **D06.** Sin any.\n");
  const informes = path.join(raiz, "docs", "informes-testing");
  writeFileSync(path.join(informes, ".gitkeep"), "");
  writeFileSync(path.join(informes, "t01-ronda1.md"), "- **Veredicto:** FALLOS (1)");
  writeFileSync(path.join(informes, "t01-ronda2.md"), "- **Veredicto:** APROBADO");
  return raiz;
}

afterEach(() => {
  for (const raiz of temporales.splice(0)) {
    rmSync(raiz, { recursive: true, force: true });
  }
});

describe("leerHistorialDelRepositorio", () => {
  it("junta el plan, los informes y las directrices", () => {
    const historial = leerHistorialDelRepositorio(proyectoDePrueba());
    expect(historial?.tareas.map((tarea) => [tarea.id, tarea.informes.length])).toEqual([
      ["t01", 2],
      ["t02", 0],
    ]);
    expect(historial?.resumen).toMatchObject({ aprobadas: 1, rondas: 2, fallosDevueltos: 1 });
    expect(historial?.directrices).toEqual([{ titulo: "Código", ids: ["D06"] }]);
  });

  it("devuelve null si falta algún archivo", () => {
    const raiz = proyectoDePrueba();
    rmSync(path.join(raiz, "PLAN.md"));
    expect(leerHistorialDelRepositorio(raiz)).toBeNull();
  });

  it("lee el repositorio de verdad", () => {
    const historial = leerHistorialDelRepositorio();
    expect(historial).not.toBeNull();
    expect(historial?.tareas[0]).toMatchObject({ id: "t01", hecha: true });
    expect(historial?.directrices.flatMap((grupo) => grupo.ids)).toContain("D19");
  });
});
