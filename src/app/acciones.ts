"use server";

import { MENSAJES, type Resultado, type Sala } from "@/lib/dominio";
import { leerSala, reservar } from "@/lib/supabase/operaciones";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { esquemaAsientos } from "@/lib/validacion";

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
