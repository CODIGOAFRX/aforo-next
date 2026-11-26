import { ASIENTOS_POR_FILA, FILAS, TOTAL_ASIENTOS, type Fila } from "./tipos";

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
