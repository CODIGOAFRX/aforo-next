import { z } from "zod";
import {
  ASIENTOS_POR_COMPRADOR,
  INTERVALOS_S,
  MAX_ASIENTOS_POR_RESERVA,
  MAX_COMPRADORES,
  MIN_ASIENTOS_POR_RESERVA,
  MIN_COMPRADORES,
  TOTAL_ASIENTOS,
} from "@/lib/dominio";

// Esquemas de entrada de las operaciones (y de las server actions que las usen). Los límites salen
// de las constantes del dominio, que son los mismos que comprueban las funciones SQL.

export const esquemaAsientos = z
  .array(z.number().int().min(1).max(TOTAL_ASIENTOS))
  .min(MIN_ASIENTOS_POR_RESERVA)
  .max(MAX_ASIENTOS_POR_RESERVA)
  .refine((ids) => new Set(ids).size === ids.length);

export const esquemaConfiguracionPrueba = z.object({
  compradores: z.number().int().min(MIN_COMPRADORES).max(MAX_COMPRADORES),
  intervalo_s: z.literal(INTERVALOS_S),
  asientos_por_comprador: z.literal(ASIENTOS_POR_COMPRADOR),
});

export const esquemaIdPrueba = z.uuid();
