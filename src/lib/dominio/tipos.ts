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
export const MAX_PRUEBAS_POR_VENTANA = 5;
export const VENTANA_PRUEBAS_MS = 5 * 60 * 60 * 1000;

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

/**
 * Estado completo de la sala tal como lo devuelven las funciones SQL (`estado_sala`, `reservar`…).
 * `reservas` trae todas las del visitante (también las caducadas, que cuentan para el límite) y
 * las automáticas vigentes; `ahora` es la hora de la base de datos.
 */
export interface Sala {
  ahora: string;
  reservas: Reserva[];
  prueba: Prueba | null;
  intentos: Intento[];
  pruebas_restantes: number;
  pruebas_disponibles_en: string | null;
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
  maximoSeleccion: "Puedes elegir hasta seis asientos por reserva.",
  asientoOcupado: "Ese asiento ya está ocupado. Elige uno libre.",
  asientoTuyo: "Ese asiento ya es tuyo: lo tienes en «Tus reservas».",
  configuracionInvalida:
    "Usa de 1 a 30 compradores, intervalos de 1, 2 o 5 segundos y grupos aleatorios, de uno o de dos.",
  pruebaEnCurso: "Ya hay una prueba en curso.",
  limitePruebas: "Has usado las cinco pruebas. Podrás volver a probar dentro de unas horas.",
  pruebaNoEncontrada: "Prueba no encontrada.",
  sinSesion: "Tu sesión ha caducado. Recarga la página.",
  sesionNoDisponible:
    "No se ha podido abrir tu sesión de demostración. Recarga la página en unos segundos.",
  errorInesperado: "No se ha podido completar la operación. Inténtalo de nuevo en unos segundos.",
  salaCargada: "Plano cargado. Ya puedes elegir asientos.",
  salaActualizada: "Plano actualizado con los datos del servidor.",
  errorRed: "No hay conexión con AFORO. Comprueba tu conexión y vuelve a intentarlo.",
  errorRedReserva:
    "No ha llegado la respuesta del servidor. Comprueba tu conexión y mira «Tus reservas» antes de volver a reservar.",
  compradoresInvalidos: "Elige entre 1 y 30 compradores.",
  pruebaDetenida:
    "Prueba detenida. Las reservas que ya hicieron los compradores siguen sus cinco minutos.",
  errorRedPrueba:
    "No ha llegado la respuesta del servidor. Comprueba tu conexión y mira la actividad antes de volver a intentarlo.",
  pruebaSinConexion:
    "La prueba ha cumplido sus cinco minutos sin conexión con AFORO. Recarga la página para ver cómo ha terminado.",
  sinTiempoReal: "Sin conexión en tiempo real: comprobamos la sala cada 5 segundos.",
  reintentandoCompradores:
    "Se ha perdido la conexión con los compradores automáticos. Volvemos a intentarlo en unos segundos…",
} as const;
