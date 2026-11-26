import {
  ASIENTOS_POR_FILA,
  FILAS,
  type Asiento,
  type EstadoAsiento,
  type EstadoReserva,
  type Reserva,
} from "./tipos";

/**
 * Una reserva cuenta mientras `expira_en > ahora`. En el instante exacto de caducar ya no cuenta,
 * igual que `expira_en <= now()` en la base de datos.
 */
export function reservaVigente(reserva: Reserva, ahora: Date): boolean {
  return Date.parse(reserva.expira_en) > ahora.getTime();
}

export function estadoReserva(reserva: Reserva, ahora: Date): EstadoReserva {
  return reservaVigente(reserva, ahora) ? "VIGENTE" : "CADUCADA";
}

export function reservasVigentes(reservas: readonly Reserva[], ahora: Date): Reserva[] {
  return reservas.filter((reserva) => reservaVigente(reserva, ahora));
}

export function asientosOcupados(reservas: readonly Reserva[], ahora: Date): Set<number> {
  return new Set(reservasVigentes(reservas, ahora).flatMap((reserva) => reserva.asientos));
}

/**
 * Plano de 60 asientos: «TUYO» si lo tiene una reserva vigente del visitante, «OCUPADO» si lo tiene
 * un comprador automático y «LIBRE» en otro caso. Si por error coincidieran, gana «TUYO».
 */
export function calcularPlano(reservas: readonly Reserva[], ahora: Date): Asiento[] {
  const estados = new Map<number, EstadoAsiento>();
  for (const reserva of reservasVigentes(reservas, ahora)) {
    for (const id of reserva.asientos) {
      if (reserva.origen === "TU") estados.set(id, "TUYO");
      else if (!estados.has(id)) estados.set(id, "OCUPADO");
    }
  }
  return FILAS.flatMap((fila, indiceFila) =>
    Array.from({ length: ASIENTOS_POR_FILA }, (_, indice) => {
      const numero = indice + 1;
      const id = indiceFila * ASIENTOS_POR_FILA + numero;
      return { id, fila, numero, estado: estados.get(id) ?? "LIBRE" };
    }),
  );
}

export interface ResumenSala {
  total: number;
  tuyas: number;
  automaticas: number;
  asientosOcupados: number;
}

/** Contadores de reservas vigentes, como los de la app original. */
export function resumenSala(reservas: readonly Reserva[], ahora: Date): ResumenSala {
  const vigentes = reservasVigentes(reservas, ahora);
  return {
    total: vigentes.length,
    tuyas: vigentes.filter((reserva) => reserva.origen === "TU").length,
    automaticas: vigentes.filter((reserva) => reserva.origen === "AUTOMATICO").length,
    asientosOcupados: asientosOcupados(reservas, ahora).size,
  };
}
