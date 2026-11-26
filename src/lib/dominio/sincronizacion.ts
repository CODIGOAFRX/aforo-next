import {
  finDePrueba,
  pruebaEnCurso,
  textoPruebaLanzada,
  textoPruebaTerminada,
  unirEtiquetas,
} from "./compradores";
import { reservasVigentes } from "./plano";
import type { Prueba, Reserva, Sala } from "./tipos";

// Reglas de la sincronización entre pestañas. Las pestañas no se pasan datos entre ellas: Realtime
// sólo avisa de que hay filas nuevas y cada pestaña vuelve a leer la sala de Postgres.

/** Sin tiempo real, cada cuánto se vuelve a leer la sala. */
export const INTERVALO_SONDEO_MS = 5000;
/**
 * Espera antes de leer tras un aviso. Un comprador que reserva trae dos avisos casi a la vez (su
 * reserva y su intento): así se leen con una sola consulta.
 */
export const ESPERA_AGRUPAR_MS = 150;

export type TablaEnVivo = "reservas" | "intentos";

/** Fila nueva de la que avisa Realtime. `id` es null si el aviso llega sin él. */
export interface CambioSala {
  tabla: TablaEnVivo;
  id: string | null;
}

/**
 * Si la sala que se ve ya incluye la fila del aviso (porque la ha traído la respuesta de esta misma
 * pestaña), no hace falta volver a leerla.
 */
export function cambioConocido(sala: Sala | null, cambio: CambioSala): boolean {
  if (!sala || cambio.id === null) return false;
  const filas: readonly { id: string }[] = cambio.tabla === "reservas" ? sala.reservas : sala.intentos;
  return filas.some((fila) => fila.id === cambio.id);
}

const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios);

/**
 * Aviso cuando asientos que el visitante tenía elegidos dejan de estar libres. Dice quién se ha
 * adelantado mirando las reservas vigentes que los ocupan: una reserva «TU» sólo puede venir de otra
 * pestaña de la misma sesión; una automática, de un comprador.
 */
export function textoAsientosPerdidos(
  ids: readonly number[],
  reservas: readonly Reserva[],
  ahora: Date,
): string {
  const vigentes = reservasVigentes(reservas, ahora);
  const origenes = new Set(
    ids.map((id) => vigentes.find((reserva) => reserva.asientos.includes(id))?.origen),
  );
  const etiquetas = unirEtiquetas(ids);
  const n = ids.length;

  if (origenes.size === 1 && origenes.has("TU")) {
    return (
      `${etiquetas} ya ${plural(n, "está", "están")} en «Tus reservas»: ` +
      `${plural(n, "lo", "los")} has reservado desde otra pestaña y ${plural(n, "sale", "salen")} de tu selección.`
    );
  }
  const quien = origenes.size === 1 && origenes.has("AUTOMATICO") ? "Un comprador" : "Alguien";
  const estado = plural(n, "está libre y sale", "están libres y salen");
  return `${quien} se ha adelantado: ${etiquetas} ya no ${estado} de tu selección.`;
}

/**
 * Una prueba «DETENIDA» que nadie ha detenido desde esta pestaña: o ha cumplido sus 5 minutos
 * (lo comprueba `avanzar_prueba` con `now()`) o la han detenido desde otra pestaña.
 */
export function textoPruebaDetenida(prueba: Prueba, ahora: Date): string {
  return ahora.getTime() >= finDePrueba(prueba).getTime()
    ? "La prueba se ha detenido sola al cumplir cinco minutos."
    : "La prueba se ha detenido desde otra pestaña. Las reservas que ya hicieron los compradores siguen sus cinco minutos.";
}

export interface AvisoPrueba {
  tipo: "exito" | "aviso";
  texto: string;
}

/**
 * Qué contar en el panel cuando llega una sala que esta pestaña no ha pedido con un botón (la
 * respuesta de un comprador o una lectura tras un aviso de Realtime): una prueba que ha terminado,
 * que se ha detenido o que se ha lanzado en otra pestaña. Null si no hay nada que contar.
 */
export function cambioDePrueba(anterior: Prueba | null, nueva: Sala): AvisoPrueba | null {
  const prueba = nueva.prueba;
  if (!prueba) return null;

  if (anterior?.id === prueba.id) {
    if (anterior.estado !== "EN_CURSO") return null;
    if (prueba.estado === "COMPLETADA") return { tipo: "exito", texto: textoPruebaTerminada(nueva) };
    if (prueba.estado === "DETENIDA") {
      return { tipo: "aviso", texto: textoPruebaDetenida(prueba, new Date(nueva.ahora)) };
    }
    return null;
  }

  if (pruebaEnCurso(prueba, new Date(nueva.ahora))) {
    return { tipo: "exito", texto: textoPruebaLanzada(prueba, { desdeOtraPestana: true }) };
  }
  return null;
}
