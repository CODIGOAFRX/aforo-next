import type { Origen, Reserva, Sala } from "@/lib/dominio";
import { USUARIO } from "./supabase-simulado";

// Salas de ejemplo para las pruebas de los componentes. La hora del servidor es fija.

export const AHORA_SERVIDOR = "2026-11-26T10:00:00.000+00:00";
const AHORA_MS = Date.parse(AHORA_SERVIDOR);

let contador = 0;

/** Reserva que caduca `segundos` después de la hora del servidor (negativo: ya caducada). */
export function reservaDe(asientos: number[], segundos = 300, origen: Origen = "TU"): Reserva {
  contador += 1;
  return {
    id: `0000000${contador}-aaaa-4bbb-8ccc-${String(contador).padStart(12, "0")}`,
    user_id: USUARIO,
    asientos,
    origen,
    creada_en: new Date(AHORA_MS + segundos * 1000 - 300_000).toISOString(),
    expira_en: new Date(AHORA_MS + segundos * 1000).toISOString(),
  };
}

export function salaCon(reservas: Reserva[] = [], ahora = AHORA_SERVIDOR): Sala {
  return {
    ahora,
    reservas,
    prueba: null,
    intentos: [],
    pruebas_restantes: 5,
    pruebas_disponibles_en: null,
  };
}
