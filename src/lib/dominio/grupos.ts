import { esIdAsiento, posicionDeAsiento } from "./asientos";
import {
  ASIENTOS_POR_FILA,
  MAX_GRUPO_ALEATORIO,
  TOTAL_ASIENTOS,
  type AsientosPorComprador,
} from "./tipos";

/** Función que devuelve un número en [0, 1), como `Math.random`. Se inyecta para poder probar. */
export type Azar = () => number;

/** Comprueba que los ids forman un grupo consecutivo dentro de una sola fila. */
export function esGrupoContiguo(ids: readonly number[]): boolean {
  if (ids.length === 0 || !ids.every(esIdAsiento)) return false;
  const ordenados = [...ids].sort((a, b) => a - b);
  const fila = posicionDeAsiento(ordenados[0])?.fila;
  return ordenados.every(
    (id, indice) => id === ordenados[0] + indice && posicionDeAsiento(id)?.fila === fila,
  );
}

/**
 * Todos los grupos de `tamano` asientos contiguos y libres, sin cruzar de fila, en orden de id.
 * Recorre los ids igual que la app original para que el mismo azar elija el mismo grupo.
 */
export function gruposLibres(tamano: number, ocupados: ReadonlySet<number>): number[][] {
  if (!Number.isInteger(tamano) || tamano < 1 || tamano > ASIENTOS_POR_FILA) return [];
  const grupos: number[][] = [];
  for (let id = 1; id <= TOTAL_ASIENTOS; id++) {
    // El grupo no puede pasar del asiento 10 de la fila.
    if (((id - 1) % ASIENTOS_POR_FILA) + tamano > ASIENTOS_POR_FILA) continue;
    const grupo = Array.from({ length: tamano }, (_, desplazamiento) => id + desplazamiento);
    if (grupo.every((asiento) => !ocupados.has(asiento))) grupos.push(grupo);
  }
  return grupos;
}

/** Tamaño del grupo de un comprador: el fijado (1 o 2) o, si es aleatorio (0), de 1 a 3. */
export function tamanoGrupo(asientosPorComprador: AsientosPorComprador, azar: Azar): number {
  if (asientosPorComprador !== 0) return asientosPorComprador;
  return 1 + Math.floor(azar() * MAX_GRUPO_ALEATORIO);
}

/** Elige un grupo al azar, o null si no hay ninguno («Sin disponibilidad»). */
export function elegirGrupo(grupos: readonly number[][], azar: Azar): number[] | null {
  if (grupos.length === 0) return null;
  return grupos[Math.floor(azar() * grupos.length)];
}
