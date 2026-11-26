import { etiquetaAsiento } from "./asientos";
import { resumenSala } from "./plano";
import type { ConfiguracionPrueba } from "./seleccion";
import {
  DURACION_PRUEBA_MS,
  MAX_COMPRADORES,
  MIN_COMPRADORES,
  TOTAL_ASIENTOS,
  type AsientosPorComprador,
  type Intento,
  type IntervaloS,
  type Prueba,
  type Sala,
} from "./tipos";

// Reglas de la vista de los compradores automáticos. Quien decide si un comprador reserva es la
// función SQL `avanzar_prueba`; aquí sólo se calcula cuándo volver a llamarla y cómo contarlo.

/** Espera mínima entre dos llamadas, para no machacar al servidor si su reloj y el nuestro difieren. */
export const ESPERA_MINIMA_MS = 250;
/** Espera tras un fallo de red o del servidor antes de volver a intentarlo. */
export const ESPERA_REINTENTO_MS = 3000;

export const OPCIONES_INTERVALO: readonly { valor: IntervaloS; texto: string }[] = [
  { valor: 1, texto: "Uno cada segundo" },
  { valor: 2, texto: "Uno cada 2 segundos" },
  { valor: 5, texto: "Uno cada 5 segundos" },
];

export const OPCIONES_GRUPO: readonly { valor: AsientosPorComprador; texto: string }[] = [
  { valor: 0, texto: "Aleatorio: de 1 a 3 juntos" },
  { valor: 1, texto: "Un asiento" },
  { valor: 2, texto: "Dos juntos" },
];

/** Hora a la que la prueba se detiene sola (5 minutos después de empezar). */
export function finDePrueba(prueba: Prueba): Date {
  return new Date(Date.parse(prueba.iniciada_en) + DURACION_PRUEBA_MS);
}

/** Una prueba sigue en curso si la base de datos lo dice y aún no han pasado sus 5 minutos. */
export function pruebaEnCurso(prueba: Prueba | null, ahora: Date): boolean {
  return prueba?.estado === "EN_CURSO" && ahora.getTime() < finDePrueba(prueba).getTime();
}

/**
 * Milisegundos hasta la próxima llamada a `avanzar_prueba`, o null si la prueba no está en curso.
 * Se espera hasta `siguiente_en` (hora del servidor), pero nunca más allá del final de la prueba:
 * esa última llamada es la que la deja «DETENIDA» en la base de datos.
 */
export function esperaHastaAvanzar(prueba: Prueba | null, ahora: Date): number | null {
  if (!prueba || !pruebaEnCurso(prueba, ahora)) return null;
  const hastaSiguiente = Date.parse(prueba.siguiente_en) - ahora.getTime();
  const hastaFin = finDePrueba(prueba).getTime() - ahora.getTime();
  return Math.max(ESPERA_MINIMA_MS, Math.min(hastaSiguiente, hastaFin));
}

export type EstadoVisiblePrueba = "SIN_PRUEBA" | "EN_CURSO" | "COMPLETADA" | "DETENIDA";

/** Estado que se enseña: una prueba «EN_CURSO» que ya pasó de 5 minutos se ve como detenida. */
export function estadoVisiblePrueba(prueba: Prueba | null, ahora: Date): EstadoVisiblePrueba {
  if (!prueba) return "SIN_PRUEBA";
  if (prueba.estado === "EN_CURSO") return pruebaEnCurso(prueba, ahora) ? "EN_CURSO" : "DETENIDA";
  return prueba.estado;
}

export const TEXTO_ESTADO_PRUEBA: Record<EstadoVisiblePrueba, string> = {
  SIN_PRUEBA: "Lista para empezar",
  EN_CURSO: "En curso",
  COMPLETADA: "Terminada",
  DETENIDA: "Detenida",
};

/** Une etiquetas como en español: «B4», «B4 y B5», «B4, B5 y B6». */
export function unirEtiquetas(ids: readonly number[]): string {
  const etiquetas = ids.map((id) => etiquetaAsiento(id) ?? String(id));
  if (etiquetas.length <= 1) return etiquetas.join("");
  return `${etiquetas.slice(0, -1).join(", ")} y ${etiquetas[etiquetas.length - 1]}`;
}

/** Lo que consiguió un comprador: «Reservó B4 y B5» o «Sin disponibilidad». */
export function describirIntento(intento: Intento): string {
  return intento.resultado === "RESERVADO"
    ? `Reservó ${unirEtiquetas(intento.asientos)}`
    : "Sin disponibilidad";
}

export interface ResumenIntentos {
  reservados: number;
  sinDisponibilidad: number;
}

export function resumenIntentos(intentos: readonly Intento[]): ResumenIntentos {
  const reservados = intentos.filter((intento) => intento.resultado === "RESERVADO").length;
  return { reservados, sinDisponibilidad: intentos.length - reservados };
}

const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios);

/** «Prueba lanzada: 30 compradores, uno cada 2 segundos.» */
export function textoPruebaLanzada(configuracion: ConfiguracionPrueba): string {
  const { compradores, intervalo_s } = configuracion;
  const ritmo = intervalo_s === 1 ? "segundo" : `${intervalo_s} segundos`;
  return `Prueba lanzada: ${compradores} ${plural(compradores, "comprador", "compradores")}, uno cada ${ritmo}.`;
}

/** Resumen final de una prueba completada, con los asientos que quedan ocupados. */
export function textoPruebaTerminada(sala: Sala): string {
  const { reservados, sinDisponibilidad } = resumenIntentos(sala.intentos);
  const ocupados = resumenSala(sala.reservas, new Date(sala.ahora)).asientosOcupados;
  return (
    `Prueba terminada: ${reservados} ${plural(reservados, "comprador reservó", "compradores reservaron")}` +
    ` y ${sinDisponibilidad} ${plural(sinDisponibilidad, "se quedó", "se quedaron")} sin disponibilidad.` +
    ` Asientos ocupados: ${ocupados} de ${TOTAL_ASIENTOS}.`
  );
}

/** Aviso cuando un comprador se lleva asientos que el visitante tenía elegidos. */
export function textoAsientosPerdidos(ids: readonly number[]): string {
  const estado = plural(ids.length, "está libre y sale", "están libres y salen");
  return `Un comprador se ha adelantado: ${unirEtiquetas(ids)} ya no ${estado} de tu selección.`;
}

/**
 * Lee el número de compradores tal como lo escribe el visitante. Devuelve null si no es un entero
 * entre 1 y 30, para avisar antes de enviar (la función SQL vuelve a comprobarlo).
 */
export function leerCompradores(texto: string): number | null {
  if (!/^\s*\d+\s*$/.test(texto)) return null;
  const valor = Number(texto);
  return valor >= MIN_COMPRADORES && valor <= MAX_COMPRADORES ? valor : null;
}

// La demo es para público de España: las horas se dan en la de Madrid, igual que en la función SQL.
// Fijar la zona también hace que el HTML del servidor y el del navegador coincidan al hidratar.
const formatoHora = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});
const formatoHoraCorta = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid",
  hour: "2-digit",
  minute: "2-digit",
});

/** «10:00:05», hora de Madrid. */
export function formatearHora(fecha: string): string {
  return formatoHora.format(new Date(fecha));
}

/** «15:30», hora de Madrid. */
export function formatearHoraCorta(fecha: string): string {
  return formatoHoraCorta.format(new Date(fecha));
}
