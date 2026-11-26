/**
 * Lee el historial del proceso (PLAN.md, los informes de testing y DIRECTRICES.md) a partir del
 * texto de esos archivos. Son funciones puras: la página las usa al compilar, así que las cifras
 * que enseña salen siempre del repositorio y no se quedan desfasadas.
 */

export type Veredicto = "APROBADO" | "FALLOS";

export type Tarea = {
  id: string;
  titulo: string;
  hecha: boolean;
  /** Rondas que necesitó para aprobarse; null si aún no está aprobada o PLAN.md no lo dice. */
  rondas: number | null;
};

export type Informe = {
  tarea: string;
  ronda: number;
  archivo: string;
  veredicto: Veredicto | null;
  /** Fallos que devolvió testing en esa ronda (0 si aprobó). */
  fallos: number;
};

export type TareaConInformes = Tarea & { informes: Informe[] };

export type GrupoDirectrices = { titulo: string; ids: string[] };

export type ResumenHistorial = {
  tareas: number;
  aprobadas: number;
  rondas: number;
  aLaPrimera: number;
  informes: number;
  fallosDevueltos: number;
};

const CABECERA_TAREA = /^###\s+\[([ xX])\]\s+(t\d{2})\s+·\s+(.+?)\s*$/gm;
const RONDAS = /\(aprobada en (\d+) rondas?\)/i;
const PARENTESIS_FINAL = /\s*\([^()]*\)\s*$/;

export function leerTareas(plan: string): Tarea[] {
  const tareas: Tarea[] = [];
  for (const [, marca, id, resto] of plan.matchAll(CABECERA_TAREA)) {
    const hecha = marca.toLowerCase() === "x";
    const rondas = resto.match(RONDAS);
    // Los paréntesis del final son anotaciones del plan («necesita al usuario», «aprobada en…»).
    let titulo = resto;
    while (PARENTESIS_FINAL.test(titulo)) {
      titulo = titulo.replace(PARENTESIS_FINAL, "");
    }
    tareas.push({
      id,
      titulo: titulo.trim(),
      hecha,
      rondas: hecha && rondas ? Number(rondas[1]) : null,
    });
  }
  return tareas;
}

const NOMBRE_INFORME = /^(t\d{2})-ronda(\d+)\.md$/;
const VEREDICTO = /\*\*Veredicto:\*\*\s*(APROBADO|FALLOS)(?:\s*\((\d+)\))?/;

/** Devuelve null si el nombre no sigue el formato `tNN-rondaR.md`. */
export function leerInforme(archivo: string, contenido: string): Informe | null {
  const nombre = archivo.match(NOMBRE_INFORME);
  if (!nombre) {
    return null;
  }
  const veredicto = contenido.match(VEREDICTO);
  const tipo = veredicto ? (veredicto[1] as Veredicto) : null;
  return {
    tarea: nombre[1],
    ronda: Number(nombre[2]),
    archivo,
    veredicto: tipo,
    fallos: tipo === "FALLOS" ? Number(veredicto?.[2] ?? 1) : 0,
  };
}

export function unirInformes(tareas: Tarea[], informes: Informe[]): TareaConInformes[] {
  return tareas.map((tarea) => ({
    ...tarea,
    informes: informes
      .filter((informe) => informe.tarea === tarea.id)
      .sort((a, b) => a.ronda - b.ronda),
  }));
}

export function resumirHistorial(tareas: TareaConInformes[]): ResumenHistorial {
  const aprobadas = tareas.filter((tarea) => tarea.hecha);
  const informes = tareas.flatMap((tarea) => tarea.informes);
  return {
    tareas: tareas.length,
    aprobadas: aprobadas.length,
    rondas: aprobadas.reduce((total, tarea) => total + (tarea.rondas ?? 0), 0),
    aLaPrimera: aprobadas.filter((tarea) => tarea.rondas === 1).length,
    informes: informes.length,
    fallosDevueltos: informes.reduce((total, informe) => total + informe.fallos, 0),
  };
}

const GRUPO = /^##\s+(.+?)\s*$/;
const DIRECTRIZ = /^-\s+\*\*(D\d{2})\.\*\*/;

export function leerDirectrices(texto: string): GrupoDirectrices[] {
  const grupos: GrupoDirectrices[] = [];
  for (const linea of texto.split(/\r?\n/)) {
    const grupo = linea.match(GRUPO);
    if (grupo) {
      grupos.push({ titulo: grupo[1], ids: [] });
      continue;
    }
    const directriz = linea.match(DIRECTRIZ);
    if (directriz && grupos.length > 0) {
      grupos[grupos.length - 1].ids.push(directriz[1]);
    }
  }
  return grupos.filter((grupo) => grupo.ids.length > 0);
}

/** «D01–D05», o «D17» si el grupo sólo tiene una. */
export function rangoDirectrices(grupo: GrupoDirectrices): string {
  const primera = grupo.ids[0];
  const ultima = grupo.ids[grupo.ids.length - 1];
  return primera === ultima ? primera : `${primera}–${ultima}`;
}

/** «1 ronda», «2 rondas»: el número con el sustantivo en singular o en plural. */
export function contar(cantidad: number, singular: string, plural: string): string {
  return `${cantidad} ${cantidad === 1 ? singular : plural}`;
}
