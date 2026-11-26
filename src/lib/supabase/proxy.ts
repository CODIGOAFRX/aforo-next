import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { leerConfiguracionSupabase } from "./config";
import { asegurarSesion } from "./sesion";
import type { Database } from "./tipos-bd";

/**
 * Lo llama `src/proxy.ts` en cada petición de página: refresca el token si ha caducado y, si el
 * visitante no tiene sesión, le abre una anónima. Las cookies nuevas se escriben en la petición
 * (para que el render de esta misma petición ya las vea) y en la respuesta (para el navegador).
 */
export async function actualizarSesion(request: NextRequest): Promise<NextResponse> {
  let respuesta = NextResponse.next({ request });

  const configuracion = leerConfiguracionSupabase();
  if (!configuracion) {
    console.error("Supabase sin configurar: faltan variables en .env.local.");
    return respuesta;
  }

  const cliente = createServerClient<Database>(configuracion.url, configuracion.clave, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesNuevas, cabeceras) {
        for (const { name, value } of cookiesNuevas) request.cookies.set(name, value);
        respuesta = NextResponse.next({ request });
        for (const { name, value, options } of cookiesNuevas) {
          respuesta.cookies.set(name, value, options);
        }
        // Una respuesta que fija la sesión no debe guardarse en ninguna caché compartida.
        for (const [nombre, valor] of Object.entries(cabeceras)) respuesta.headers.set(nombre, valor);
      },
    },
  });

  const sesion = await asegurarSesion(cliente);
  if (!sesion.ok) console.error("No se ha podido abrir la sesión anónima de Supabase.");
  return respuesta;
}
