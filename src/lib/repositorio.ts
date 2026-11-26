/**
 * Enlaces a los archivos del repositorio público. La página «Cómo está hecho» enlaza los .md y el
 * SQL desde aquí, así que la URL sólo se cambia en un sitio.
 */
export const URL_REPOSITORIO = "https://github.com/CODIGOAFRX/aforo-next";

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
