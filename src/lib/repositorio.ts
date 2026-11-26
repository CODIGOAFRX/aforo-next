/**
 * Enlaces a los archivos del repositorio público. La página «Cómo está hecho» enlaza los .md y el
 * SQL desde aquí, así que la URL sólo se cambia en un sitio.
 *
 * PROVISIONAL: el repositorio público se crea al publicar la app (t08). Hasta entonces el valor es
 * evidentemente falso, para que nadie lo confunda con el bueno.
 */
export const URL_REPOSITORIO = "https://github.com/PENDIENTE-DE-CREAR/aforo-next";

// «HEAD» apunta a la rama por defecto del repositorio, se llame como se llame.
const RAMA = "HEAD";

function sinBarrasExtremas(ruta: string): string {
  return ruta.replace(/^\/+|\/+$/g, "");
}

export function enlaceArchivo(ruta: string): string {
  return `${URL_REPOSITORIO}/blob/${RAMA}/${sinBarrasExtremas(ruta)}`;
}

export function enlaceCarpeta(ruta: string): string {
  return `${URL_REPOSITORIO}/tree/${RAMA}/${sinBarrasExtremas(ruta)}`;
}
