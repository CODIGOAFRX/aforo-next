import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { configuracionSupabase } from "./config";
import type { Database } from "./tipos-bd";

/**
 * Cliente de Supabase para componentes de servidor, server actions y route handlers.
 * Hay que crear uno nuevo en cada petición: lleva dentro las cookies de esa petición.
 */
export async function crearClienteServidor() {
  const almacen = await cookies();
  const { url, clave } = configuracionSupabase();
  return createServerClient<Database>(url, clave, {
    cookies: {
      getAll() {
        return almacen.getAll();
      },
      setAll(cookiesNuevas) {
        try {
          for (const { name, value, options } of cookiesNuevas) almacen.set(name, value, options);
        } catch {
          // Un componente de servidor no puede escribir cookies. No pasa nada: el proxy ya ha
          // refrescado la sesión antes de renderizar.
        }
      },
    },
  });
}
