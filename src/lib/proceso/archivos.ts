import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import {
  type GrupoDirectrices,
  type ResumenHistorial,
  type TareaConInformes,
  leerDirectrices,
  leerInforme,
  leerTareas,
  resumirHistorial,
  unirInformes,
} from "./historial";

export type Historial = {
  tareas: TareaConInformes[];
  resumen: ResumenHistorial;
  directrices: GrupoDirectrices[];
};

/**
 * Lee PLAN.md, DIRECTRICES.md y los informes de testing de la raíz del proyecto. Es lectura
 * síncrona a propósito: Next la hace al prerenderizar y la página sale estática, con los datos del
 * commit que se ha desplegado. Si falta algún archivo devuelve null y la página lo explica.
 */
export function leerHistorialDelRepositorio(raiz: string = process.cwd()): Historial | null {
  try {
    const plan = readFileSync(path.join(raiz, "PLAN.md"), "utf8");
    const directrices = readFileSync(path.join(raiz, "DIRECTRICES.md"), "utf8");
    const carpeta = path.join(raiz, "docs", "informes-testing");
    const informes = readdirSync(carpeta)
      .map((archivo) => leerInforme(archivo, readFileSync(path.join(carpeta, archivo), "utf8")))
      .filter((informe) => informe !== null);
    const tareas = unirInformes(leerTareas(plan), informes);
    return {
      tareas,
      resumen: resumirHistorial(tareas),
      directrices: leerDirectrices(directrices),
    };
  } catch {
    return null;
  }
}
