import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { MENSAJES, type Resultado } from "@/lib/dominio";
import type { ClienteAforo } from "./cliente";

/**
 * Garantiza que hay sesión y devuelve el id del usuario. Si no hay ninguna, abre una anónima: esa
 * sesión es la «sala» del visitante. Si Auth no responde (fallo de red) no se crea otra, porque
 * sustituiría la sesión que ya tiene y el visitante perdería sus reservas.
 */
export async function asegurarSesion(cliente: ClienteAforo): Promise<Resultado<string>> {
  const { data, error } = await cliente.auth.getClaims();
  const actual = data?.claims.sub;
  if (actual) return { ok: true, valor: actual };
  if (error && isAuthRetryableFetchError(error)) {
    return { ok: false, error: MENSAJES.sesionNoDisponible };
  }

  const anonima = await cliente.auth.signInAnonymously();
  if (anonima.error || !anonima.data.user) {
    return { ok: false, error: MENSAJES.sesionNoDisponible };
  }
  return { ok: true, valor: anonima.data.user.id };
}
