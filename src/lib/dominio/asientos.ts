import { ASIENTOS_POR_FILA, FILAS, TOTAL_ASIENTOS, type Asiento, type Fila } from "./tipos";

export function esIdAsiento(id: number): boolean {
  return Number.isInteger(id) && id >= 1 && id <= TOTAL_ASIENTOS;
}

/** Fila y número de un id (1 → A1, 60 → F10). Devuelve null si el id no existe. */
export function posicionDeAsiento(id: number): { fila: Fila; numero: number } | null {
  if (!esIdAsiento(id)) return null;
  return {
    fila: FILAS[Math.floor((id - 1) / ASIENTOS_POR_FILA)],
    numero: ((id - 1) % ASIENTOS_POR_FILA) + 1,
  };
}

/** Id a partir de fila y número (A1 → 1, F10 → 60). Devuelve null si no existe. */
export function idDeAsiento(fila: string, numero: number): number | null {
  const indiceFila = FILAS.indexOf(fila as Fila);
  if (indiceFila < 0) return null;
  if (!Number.isInteger(numero) || numero < 1 || numero > ASIENTOS_POR_FILA) return null;
  return indiceFila * ASIENTOS_POR_FILA + numero;
}

/** Etiqueta corta para mostrar al visitante: «B4». */
export function etiquetaAsiento(id: number): string | null {
  const posicion = posicionDeAsiento(id);
  return posicion ? `${posicion.fila}${posicion.numero}` : null;
}

/** Teclas con las que se recorre el plano. */
export type TeclaPlano = "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown" | "Home" | "End";

export function esTeclaPlano(tecla: string): tecla is TeclaPlano {
  return ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(tecla);
}

/**
 * Asiento al que pasa el foco con cada tecla. Las flechas no saltan de una fila a otra por los
 * lados ni salen del plano: en un borde, el foco se queda donde está, como en una rejilla.
 */
export function asientoVecino(id: number, tecla: TeclaPlano): number {
  const posicion = posicionDeAsiento(id);
  if (!posicion) return id;
  const indiceFila = FILAS.indexOf(posicion.fila);
  const fila = (indice: number) => FILAS[Math.min(FILAS.length - 1, Math.max(0, indice))];
  const numero = (valor: number) => Math.min(ASIENTOS_POR_FILA, Math.max(1, valor));
  const destino = {
    ArrowLeft: () => idDeAsiento(posicion.fila, numero(posicion.numero - 1)),
    ArrowRight: () => idDeAsiento(posicion.fila, numero(posicion.numero + 1)),
    ArrowUp: () => idDeAsiento(fila(indiceFila - 1), posicion.numero),
    ArrowDown: () => idDeAsiento(fila(indiceFila + 1), posicion.numero),
    Home: () => idDeAsiento(posicion.fila, 1),
    End: () => idDeAsiento(posicion.fila, ASIENTOS_POR_FILA),
  }[tecla]();
  return destino ?? id;
}

/** Nombre accesible de un asiento del plano: «Fila B, asiento 4, libre». */
export function describirAsiento(asiento: Asiento, seleccionado: boolean): string {
  const estado =
    asiento.estado === "OCUPADO"
      ? "ocupado"
      : asiento.estado === "TUYO"
        ? "reservado por ti"
        : seleccionado
          ? "seleccionado"
          : "libre";
  return `Fila ${asiento.fila}, asiento ${asiento.numero}, ${estado}`;
}
