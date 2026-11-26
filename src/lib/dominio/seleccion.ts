import { esIdAsiento } from "./asientos";
import { asientosOcupados } from "./plano";
import {
  ASIENTOS_POR_COMPRADOR,
  INTERVALOS_S,
  MAX_ASIENTOS_POR_RESERVA,
  MAX_COMPRADORES,
  MAX_RESERVAS_MANUALES,
  MENSAJES,
  MIN_ASIENTOS_POR_RESERVA,
  MIN_COMPRADORES,
  type Asiento,
  type AsientosPorComprador,
  type IntervaloS,
  type Reserva,
  type Resultado,
} from "./tipos";

/**
 * Valida una selección: de 1 a 6 ids distintos y enteros entre 1 y 60.
 * Si es válida devuelve una copia ordenada, que es como se guarda la reserva.
 */
export function validarSeleccion(ids: readonly number[]): Resultado<number[]> {
  const valida =
    ids.length >= MIN_ASIENTOS_POR_RESERVA &&
    ids.length <= MAX_ASIENTOS_POR_RESERVA &&
    new Set(ids).size === ids.length &&
    ids.every(esIdAsiento);
  if (!valida) return { ok: false, error: MENSAJES.seleccionInvalida };
  return { ok: true, valor: [...ids].sort((a, b) => a - b) };
}

/**
 * Añade o quita un asiento de la selección (todavía sin reservar). Sólo se pueden añadir asientos
 * libres en el plano que ve el visitante, y como mucho seis. Devuelve la selección ordenada.
 */
export function alternarAsiento(
  seleccion: readonly number[],
  asiento: Asiento,
): Resultado<number[]> {
  if (seleccion.includes(asiento.id)) {
    return { ok: true, valor: seleccion.filter((id) => id !== asiento.id) };
  }
  if (asiento.estado === "OCUPADO") return { ok: false, error: MENSAJES.asientoOcupado };
  if (asiento.estado === "TUYO") return { ok: false, error: MENSAJES.asientoTuyo };
  if (seleccion.length >= MAX_ASIENTOS_POR_RESERVA) {
    return { ok: false, error: MENSAJES.maximoSeleccion };
  }
  return { ok: true, valor: [...seleccion, asiento.id].sort((a, b) => a - b) };
}

/** Quita de la selección los asientos que ya no están libres en el plano (tras recargar la sala). */
export function depurarSeleccion(seleccion: readonly number[], plano: readonly Asiento[]): number[] {
  const libres = new Set(plano.filter((asiento) => asiento.estado === "LIBRE").map((a) => a.id));
  return seleccion.filter((id) => libres.has(id));
}

/** Reservas manuales que le quedan a la sesión. Las caducadas también cuentan. */
export function reservasManualesRestantes(reservas: readonly Reserva[]): number {
  const hechas = reservas.filter((reserva) => reserva.origen === "TU").length;
  return Math.max(0, MAX_RESERVAS_MANUALES - hechas);
}

/**
 * Evalúa si una reserva manual se podría hacer ahora, en el mismo orden que la app original:
 * primero la selección, luego el límite de la sesión y por último la ocupación.
 * Sólo sirve para avisar antes de enviar; quien decide de verdad es la función SQL.
 */
export function evaluarReserva(
  ids: readonly number[],
  reservas: readonly Reserva[],
  ahora: Date,
): Resultado<number[]> {
  const seleccion = validarSeleccion(ids);
  if (!seleccion.ok) return seleccion;
  if (reservasManualesRestantes(reservas) === 0) {
    return { ok: false, error: MENSAJES.limiteReservas };
  }
  const ocupados = asientosOcupados(reservas, ahora);
  if (seleccion.valor.some((id) => ocupados.has(id))) {
    return { ok: false, error: MENSAJES.ocupado };
  }
  return seleccion;
}

export interface ConfiguracionPrueba {
  compradores: number;
  intervalo_s: IntervaloS;
  asientos_por_comprador: AsientosPorComprador;
}

/** Valida la configuración de una prueba de compradores automáticos. */
export function validarConfiguracionPrueba(entrada: {
  compradores: number;
  intervalo_s: number;
  asientos_por_comprador: number;
}): Resultado<ConfiguracionPrueba> {
  const { compradores, intervalo_s, asientos_por_comprador } = entrada;
  const intervalo = INTERVALOS_S.find((valor) => valor === intervalo_s);
  const grupo = ASIENTOS_POR_COMPRADOR.find((valor) => valor === asientos_por_comprador);
  if (
    !Number.isInteger(compradores) ||
    compradores < MIN_COMPRADORES ||
    compradores > MAX_COMPRADORES ||
    intervalo === undefined ||
    grupo === undefined
  ) {
    return { ok: false, error: MENSAJES.configuracionInvalida };
  }
  return { ok: true, valor: { compradores, intervalo_s: intervalo, asientos_por_comprador: grupo } };
}
