/**
 * Extracto de reservar() que enseña «Cómo está hecho». Las líneas se copian tal cual de la
 * migración; cada línea que sólo tiene «…» marca un trozo omitido. La prueba de este archivo lo
 * compara con supabase/migrations/0001_aforo.sql para que no se desvíe del SQL real.
 */
export const ARCHIVO_EXTRACTO = "supabase/migrations/0001_aforo.sql";

export const OMISION = "…";

export const EXTRACTO_SQL = `create function public.reservar(asientos int[])
…
  -- Una sola operación por usuario a la vez. La segunda solicitud espera aquí hasta que la primera
  -- confirme, y como cada sentencia de esta función toma una foto nueva, la lectura de abajo ya ve
  -- la reserva de la primera.
  perform pg_advisory_xact_lock(hashtextextended('aforo:' || v_usuario::text, 0));

  …

  if exists (
    select 1
    from public.reservas r
    where r.user_id = v_usuario
      and r.expira_en > now()
      and r.asientos && v_asientos
  ) then
    raise exception using errcode = 'AFO03', message = 'Alguno de los asientos ya está ocupado.';
  end if;

  insert into public.reservas (user_id, asientos, origen, creada_en, expira_en)
  values (
    v_usuario,
    array(select a.id from unnest(v_asientos) as a(id) order by a.id),
    'TU',
    now(),
    now() + interval '5 minutes'
  );
…`;

/** Trozos copiados del extracto, en orden, sin las líneas de omisión ni los bordes en blanco. */
export function trozosDelExtracto(extracto: string): string[] {
  const trozos: string[][] = [[]];
  for (const linea of extracto.split("\n")) {
    if (linea.trim() === OMISION) {
      trozos.push([]);
    } else {
      trozos[trozos.length - 1].push(linea);
    }
  }
  return trozos
    .map((lineas) => lineas.join("\n").replace(/^\n+|\n+$/g, ""))
    .filter((trozo) => trozo.length > 0);
}

/** Comprueba que cada trozo aparece literalmente en el original y en el mismo orden. */
export function esCopiaLiteral(extracto: string, original: string): boolean {
  const texto = original.replace(/\r\n/g, "\n");
  let desde = 0;
  for (const trozo of trozosDelExtracto(extracto)) {
    const posicion = texto.indexOf(trozo, desde);
    if (posicion === -1) return false;
    desde = posicion + trozo.length;
  }
  return true;
}
