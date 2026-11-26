import type { Intento, Origen, Prueba, Reserva, Sala } from "@/lib/dominio";
import { PRUEBA, USUARIO } from "./supabase-simulado";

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

/** Prueba de 30 compradores con grupos de 2, cada 2 s, que empezó a la hora del servidor. */
export function pruebaDe(cambios: Partial<Prueba> = {}): Prueba {
  return {
    id: PRUEBA,
    user_id: USUARIO,
    compradores: 30,
    intervalo_s: 2,
    asientos_por_comprador: 2,
    completados: 0,
    estado: "EN_CURSO",
    iniciada_en: AHORA_SERVIDOR,
    siguiente_en: new Date(AHORA_MS + 2000).toISOString(),
    ...cambios,
  };
}

export function intentoDe(comprador: number, asientos: number[]): Intento {
  return {
    id: `intento-${comprador}`,
    prueba_id: PRUEBA,
    user_id: USUARIO,
    comprador,
    resultado: asientos.length > 0 ? "RESERVADO" : "SIN_DISPONIBILIDAD",
    asientos,
    creado_en: AHORA_SERVIDOR,
  };
}

/**
 * Sala con una prueba. Por defecto, el comprador 1 ya ha reservado B4 y B5 (una reserva automática
 * vigente); con `intentos` se cambia lo que han conseguido los compradores.
 */
export function salaConPrueba(
  cambios: Partial<Prueba> = {},
  intentos: Intento[] = [intentoDe(1, [14, 15])],
  reservasExtra: Reserva[] = [],
): Sala {
  const automaticas = intentos
    .filter((intento) => intento.resultado === "RESERVADO")
    .map((intento) => reservaDe(intento.asientos, 300, "AUTOMATICO"));
  return {
    ...salaCon([...reservasExtra, ...automaticas]),
    prueba: pruebaDe({ completados: intentos.length, ...cambios }),
    intentos: [...intentos].sort((a, b) => b.comprador - a.comprador),
  };
}
