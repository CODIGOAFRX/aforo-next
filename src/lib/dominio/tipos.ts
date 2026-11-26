// Tipos y constantes del dominio. Los nombres de campo coinciden con las columnas de las tablas
// de Supabase (t03) para poder tipar sus respuestas sin capas de traducción.

export const FILAS = ["A", "B", "C", "D", "E", "F"] as const;
export type Fila = (typeof FILAS)[number];

export const ASIENTOS_POR_FILA = 10;
export const TOTAL_ASIENTOS = FILAS.length * ASIENTOS_POR_FILA;

export const MIN_ASIENTOS_POR_RESERVA = 1;
export const MAX_ASIENTOS_POR_RESERVA = 6;
export const MAX_RESERVAS_MANUALES = 10;
export const DURACION_RESERVA_MS = 5 * 60 * 1000;

export const MIN_COMPRADORES = 1;
export const MAX_COMPRADORES = 30;
export const INTERVALOS_S = [1, 2, 5] as const;
export type IntervaloS = (typeof INTERVALOS_S)[number];
// 0 significa «aleatorio»: cada comprador intenta un grupo de 1 a 3 asientos.
export const ASIENTOS_POR_COMPRADOR = [0, 1, 2] as const;
export type AsientosPorComprador = (typeof ASIENTOS_POR_COMPRADOR)[number];
export const MAX_GRUPO_ALEATORIO = 3;
export const DURACION_PRUEBA_MS = 5 * 60 * 1000;

export type Origen = "TU" | "AUTOMATICO";
export type EstadoPrueba = "EN_CURSO" | "COMPLETADA" | "DETENIDA";
export type ResultadoIntento = "RESERVADO" | "SIN_DISPONIBILIDAD";
export type EstadoAsiento = "LIBRE" | "OCUPADO" | "TUYO";
export type EstadoReserva = "VIGENTE" | "CADUCADA";

/** Fila de la tabla `reservas`. Las fechas llegan de Postgres como texto ISO. */
export interface Reserva {
  id: string;
  user_id: string;
  asientos: number[];
  origen: Origen;
  creada_en: string;
  expira_en: string;
}

/** Fila de la tabla `pruebas`. */
export interface Prueba {
  id: string;
  user_id: string;
  compradores: number;
  intervalo_s: IntervaloS;
  asientos_por_comprador: AsientosPorComprador;
  completados: number;
  estado: EstadoPrueba;
  iniciada_en: string;
  siguiente_en: string;
}

/** Fila de la tabla `intentos`. */
export interface Intento {
  id: string;
  prueba_id: string;
  user_id: string;
  comprador: number;
  resultado: ResultadoIntento;
  asientos: number[];
  creado_en: string;
}

/** Un asiento del plano tal como lo ve el visitante. */
export interface Asiento {
  id: number;
  fila: Fila;
  numero: number;
  estado: EstadoAsiento;
}

export type Resultado<T> = { ok: true; valor: T } | { ok: false; error: string };

export const MENSAJES = {
  seleccionInvalida: "Selecciona entre uno y seis asientos distintos.",
  limiteReservas: "Has alcanzado las diez reservas de esta sesión de demostración.",
  ocupado: "Alguno de los asientos ya está ocupado.",
  configuracionInvalida:
    "Usa de 1 a 30 compradores, intervalos de 1, 2 o 5 segundos y grupos aleatorios, de uno o de dos.",
} as const;
