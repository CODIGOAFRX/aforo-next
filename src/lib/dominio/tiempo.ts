import type { Reserva } from "./tipos";

// Cuenta atrás de las reservas. «ahora» es siempre la hora del servidor (la que devuelve la base de
// datos más el tiempo transcurrido en el navegador), nunca el reloj del visitante a secas.

/** Segundos que le quedan a una reserva, redondeando hacia arriba; 0 si ya ha caducado. */
export function segundosRestantes(reserva: Reserva, ahora: Date): number {
  const restante = Date.parse(reserva.expira_en) - ahora.getTime();
  return restante > 0 ? Math.ceil(restante / 1000) : 0;
}

/** Formato «m:ss» de la cuenta atrás: 299 → «4:59». */
export function formatearCuentaAtras(segundos: number): string {
  const total = Math.max(0, Math.floor(segundos));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** Diferencia entre la hora del servidor y la del navegador, en milisegundos. */
export function desfaseReloj(ahoraServidor: string, ahoraLocalMs: number): number {
  return Date.parse(ahoraServidor) - ahoraLocalMs;
}
