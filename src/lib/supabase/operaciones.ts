import type { PostgrestError } from "@supabase/supabase-js";
import { MENSAJES, type Resultado, type Sala } from "@/lib/dominio";
import { esquemaAsientos, esquemaConfiguracionPrueba, esquemaIdPrueba } from "@/lib/validacion";
import type { ClienteAforo } from "./cliente";
import { esquemaSala } from "./esquemas";

// Operaciones de la sala. Validan la entrada con zod antes de llamar a Supabase (con los mismos
// límites que la función SQL) y devuelven siempre un mensaje en español, nunca el error técnico.

/** Mensajes de los errores propios de las funciones SQL (SQLSTATE «AFOxx»). */
const MENSAJES_SQL: Record<string, string> = {
  AFO00: MENSAJES.sinSesion,
  AFO01: MENSAJES.seleccionInvalida,
  AFO02: MENSAJES.limiteReservas,
  AFO03: MENSAJES.ocupado,
  AFO04: MENSAJES.configuracionInvalida,
  AFO05: MENSAJES.pruebaEnCurso,
  AFO06: MENSAJES.limitePruebas,
  AFO07: MENSAJES.pruebaNoEncontrada,
};

/** Traduce un error de Supabase a un mensaje para el visitante. */
export function mensajeDeError(error: Pick<PostgrestError, "code" | "message">): string {
  // El límite de pruebas lleva la hora a la que se libera la siguiente; ese texto lo compone la
  // función SQL y ya está en español.
  if (error.code === "AFO06" && error.message.startsWith("Has usado las cinco pruebas")) {
    return error.message;
  }
  return MENSAJES_SQL[error.code] ?? MENSAJES.errorInesperado;
}

function leerRespuesta(respuesta: {
  data: unknown;
  error: PostgrestError | null;
}): Resultado<Sala> {
  if (respuesta.error) return { ok: false, error: mensajeDeError(respuesta.error) };
  const sala = esquemaSala.safeParse(respuesta.data);
  if (!sala.success) return { ok: false, error: MENSAJES.errorInesperado };
  return { ok: true, valor: sala.data };
}

/** Estado de la sala: reservas (todas las tuyas, también las caducadas), prueba e intentos. */
export async function leerSala(cliente: ClienteAforo): Promise<Resultado<Sala>> {
  return leerRespuesta(await cliente.rpc("estado_sala"));
}

export async function reservar(cliente: ClienteAforo, entrada: unknown): Promise<Resultado<Sala>> {
  const asientos = esquemaAsientos.safeParse(entrada);
  if (!asientos.success) return { ok: false, error: MENSAJES.seleccionInvalida };
  return leerRespuesta(await cliente.rpc("reservar", { asientos: asientos.data }));
}

export async function iniciarPrueba(
  cliente: ClienteAforo,
  entrada: unknown,
): Promise<Resultado<Sala>> {
  const configuracion = esquemaConfiguracionPrueba.safeParse(entrada);
  if (!configuracion.success) return { ok: false, error: MENSAJES.configuracionInvalida };
  return leerRespuesta(await cliente.rpc("iniciar_prueba", configuracion.data));
}

export async function avanzarPrueba(
  cliente: ClienteAforo,
  pruebaId: unknown,
): Promise<Resultado<Sala>> {
  const id = esquemaIdPrueba.safeParse(pruebaId);
  if (!id.success) return { ok: false, error: MENSAJES.pruebaNoEncontrada };
  return leerRespuesta(await cliente.rpc("avanzar_prueba", { prueba_id: id.data }));
}

export async function detenerPrueba(
  cliente: ClienteAforo,
  pruebaId: unknown,
): Promise<Resultado<Sala>> {
  const id = esquemaIdPrueba.safeParse(pruebaId);
  if (!id.success) return { ok: false, error: MENSAJES.pruebaNoEncontrada };
  return leerRespuesta(await cliente.rpc("detener_prueba", { prueba_id: id.data }));
}
