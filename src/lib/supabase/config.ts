export interface ConfiguracionSupabase {
  url: string;
  clave: string;
}

/**
 * Lee la URL y la clave publishable de Supabase. Se accede a cada variable por su nombre completo
 * porque Next sólo sustituye así las `NEXT_PUBLIC_*` en el código del navegador.
 * Devuelve null si falta alguna, para que quien llame decida cómo avisar.
 */
export function leerConfiguracionSupabase(): ConfiguracionSupabase | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !clave) return null;
  return { url, clave };
}

export function configuracionSupabase(): ConfiguracionSupabase {
  const configuracion = leerConfiguracionSupabase();
  if (!configuracion) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Cópialas en .env.local (mira .env.example).",
    );
  }
  return configuracion;
}
