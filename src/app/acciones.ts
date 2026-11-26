"use server";

import { MENSAJES, type Resultado, type Sala } from "@/lib/dominio";
import {
  avanzarPrueba,
  detenerPrueba,
  iniciarPrueba,
  leerSala,
  reservar,
} from "@/lib/supabase/operaciones";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { esquemaAsientos, esquemaConfiguracionPrueba, esquemaIdPrueba } from "@/lib/validacion";

// Server actions de la sala. Cualquiera puede enviarles un POST, así que validan la entrada aunque la
// función SQL vuelva a hacerlo; la sesión sale de las cookies y la comprueba `auth.uid()` en la SQL.

/** Estado actual de la sala del visitante, con la hora de la base de datos. */
export async function consultarSala(): Promise<Resultado<Sala>> {
  try {
    return await leerSala(await crearClienteServidor());
  } catch (error) {
    console.error("No se ha podido leer la sala.", error);
    return { ok: false, error: MENSAJES.errorInesperado };
  }
}

/** Reserva manual de 1 a 6 asientos. Quien decide si están libres es `reservar` en Postgres. */
export async function reservarAsientos(asientos: unknown): Promise<Resultado<Sala>> {
  const entrada = esquemaAsientos.safeParse(asientos);
  if (!entrada.success) return { ok: false, error: MENSAJES.seleccionInvalida };
  try {
    return await reservar(await crearClienteServidor(), entrada.data);
  } catch (error) {
    console.error("No se ha podido reservar.", error);
    return { ok: false, error: MENSAJES.errorInesperado };
  }
}

/** Lanza una prueba de 1 a 30 compradores automáticos, cada 1, 2 o 5 segundos. */
export async function lanzarCompradores(configuracion: unknown): Promise<Resultado<Sala>> {
  const entrada = esquemaConfiguracionPrueba.safeParse(configuracion);
  if (!entrada.success) return { ok: false, error: MENSAJES.configuracionInvalida };
  try {
    return await iniciarPrueba(await crearClienteServidor(), entrada.data);
  } catch (error) {
    console.error("No se ha podido lanzar la prueba.", error);
    return { ok: false, error: MENSAJES.errorInesperado };
  }
}

/**
 * El navegador la llama al ritmo de la prueba. Si ya le toca al siguiente comprador, y qué grupo
 * consigue, lo decide `avanzar_prueba` en Postgres con su propio reloj.
 */
export async function avanzarCompradores(pruebaId: unknown): Promise<Resultado<Sala>> {
  const entrada = esquemaIdPrueba.safeParse(pruebaId);
  if (!entrada.success) return { ok: false, error: MENSAJES.pruebaNoEncontrada };
  try {
    return await avanzarPrueba(await crearClienteServidor(), entrada.data);
  } catch (error) {
    console.error("No se ha podido avanzar la prueba.", error);
    return { ok: false, error: MENSAJES.errorInesperado };
  }
}

/** Detiene la prueba. Las reservas que ya hicieron los compradores siguen sus cinco minutos. */
export async function detenerCompradores(pruebaId: unknown): Promise<Resultado<Sala>> {
  const entrada = esquemaIdPrueba.safeParse(pruebaId);
  if (!entrada.success) return { ok: false, error: MENSAJES.pruebaNoEncontrada };
  try {
    return await detenerPrueba(await crearClienteServidor(), entrada.data);
  } catch (error) {
    console.error("No se ha podido detener la prueba.", error);
    return { ok: false, error: MENSAJES.errorInesperado };
  }
}
