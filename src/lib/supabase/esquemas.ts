import { z } from "zod";
import {
  ASIENTOS_POR_COMPRADOR,
  INTERVALOS_S,
  TOTAL_ASIENTOS,
  type Intento,
  type Prueba,
  type Reserva,
  type Sala,
} from "@/lib/dominio";

// Esquemas de las respuestas de las funciones SQL. Se comprueban antes de usarlas para que un cambio
// en la base de datos se note como un error controlado y no como un fallo en mitad de la interfaz.

const fecha = z.string().refine((texto) => !Number.isNaN(Date.parse(texto)));
const asientos = z.array(z.number().int().min(1).max(TOTAL_ASIENTOS));

export const esquemaReserva: z.ZodType<Reserva> = z.object({
  id: z.string(),
  user_id: z.string(),
  asientos,
  origen: z.enum(["TU", "AUTOMATICO"]),
  creada_en: fecha,
  expira_en: fecha,
});

export const esquemaPrueba: z.ZodType<Prueba> = z.object({
  id: z.string(),
  user_id: z.string(),
  compradores: z.number().int(),
  intervalo_s: z.literal(INTERVALOS_S),
  asientos_por_comprador: z.literal(ASIENTOS_POR_COMPRADOR),
  completados: z.number().int(),
  estado: z.enum(["EN_CURSO", "COMPLETADA", "DETENIDA"]),
  iniciada_en: fecha,
  siguiente_en: fecha,
});

export const esquemaIntento: z.ZodType<Intento> = z.object({
  id: z.string(),
  prueba_id: z.string(),
  user_id: z.string(),
  comprador: z.number().int(),
  resultado: z.enum(["RESERVADO", "SIN_DISPONIBILIDAD"]),
  asientos: z.array(z.number().int()),
  creado_en: fecha,
});

export const esquemaSala: z.ZodType<Sala> = z.object({
  ahora: fecha,
  reservas: z.array(esquemaReserva),
  prueba: esquemaPrueba.nullable(),
  intentos: z.array(esquemaIntento),
  pruebas_restantes: z.number().int().min(0),
  pruebas_disponibles_en: fecha.nullable(),
});
