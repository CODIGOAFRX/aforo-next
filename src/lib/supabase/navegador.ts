import { createBrowserClient } from "@supabase/ssr";
import { configuracionSupabase } from "./config";
import type { Database } from "./tipos-bd";

/**
 * Cliente de Supabase para componentes de cliente. Guarda la sesión en cookies, así que comparte la
 * misma sala que el servidor. En el navegador `createBrowserClient` devuelve siempre la misma instancia.
 */
export function crearClienteNavegador() {
  const { url, clave } = configuracionSupabase();
  return createBrowserClient<Database>(url, clave);
}
