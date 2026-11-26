-- AFORO · esquema inicial
-- Se pega entero en el SQL Editor de Supabase y se ejecuta de una vez. Va dentro de una transacción:
-- si algo falla, no queda nada a medias.
--
-- Cada visitante es un usuario anónimo de Supabase y su «sala» son sus propias filas. Las tablas sólo
-- se leen (con RLS); todo lo que escribe pasa por las funciones de abajo, que bloquean al usuario,
-- vuelven a leer las reservas vigentes con now() y deciden dentro de la misma transacción.
--
-- Errores propios (SQLSTATE «AFOxx»); la app los traduce a los mismos textos:
--   AFO00 sin sesión · AFO01 selección inválida · AFO02 límite de reservas · AFO03 ocupado
--   AFO04 configuración inválida · AFO05 prueba en curso · AFO06 límite de pruebas
--   AFO07 prueba no encontrada

begin;

-- Funciones auxiliares fuera de «public» para que la API de Supabase no las exponga.
create schema if not exists aforo_interno;
revoke all on schema aforo_interno from public;

-- ---------------------------------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------------------------------
-- user_id siempre sale de auth.uid() dentro de las funciones. No lleva clave foránea a auth.users para
-- no depender del esquema interno de Auth y para que el script de pruebas pueda simular un usuario.

create table public.reservas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  asientos int[] not null,
  origen text not null,
  creada_en timestamptz not null default now(),
  expira_en timestamptz not null,
  constraint reservas_origen_valido check (origen in ('TU', 'AUTOMATICO')),
  constraint reservas_asientos_validos check (
    array_ndims(asientos) = 1
    and cardinality(asientos) between 1 and 6
    and array_position(asientos, null) is null
    and 1 <= all (asientos)
    and 60 >= all (asientos)
  ),
  constraint reservas_caducidad_posterior check (expira_en > creada_en)
);

create table public.pruebas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  compradores int not null,
  intervalo_s int not null,
  -- 0 significa «aleatorio»: cada comprador intenta un grupo de 1 a 3 asientos.
  asientos_por_comprador int not null,
  completados int not null default 0,
  estado text not null default 'EN_CURSO',
  iniciada_en timestamptz not null default now(),
  siguiente_en timestamptz not null default now(),
  constraint pruebas_compradores_validos check (compradores between 1 and 30),
  constraint pruebas_intervalo_valido check (intervalo_s in (1, 2, 5)),
  constraint pruebas_grupo_valido check (asientos_por_comprador in (0, 1, 2)),
  constraint pruebas_completados_validos check (completados between 0 and compradores),
  constraint pruebas_estado_valido check (estado in ('EN_CURSO', 'COMPLETADA', 'DETENIDA'))
);

create table public.intentos (
  id uuid primary key default gen_random_uuid(),
  prueba_id uuid not null references public.pruebas (id) on delete cascade,
  user_id uuid not null,
  comprador int not null,
  resultado text not null,
  asientos int[] not null default '{}',
  creado_en timestamptz not null default now(),
  constraint intentos_comprador_unico unique (prueba_id, comprador),
  constraint intentos_comprador_valido check (comprador between 1 and 30),
  constraint intentos_resultado_valido check (resultado in ('RESERVADO', 'SIN_DISPONIBILIDAD')),
  -- Un intento con éxito tiene de 1 a 3 asientos; «Sin disponibilidad» no tiene ninguno.
  constraint intentos_asientos_coherentes check (
    (resultado = 'RESERVADO' and cardinality(asientos) between 1 and 3)
    or (resultado = 'SIN_DISPONIBILIDAD' and cardinality(asientos) = 0)
  )
);

create index reservas_usuario_caducidad on public.reservas (user_id, expira_en);
create index reservas_usuario_origen on public.reservas (user_id, origen);
create index pruebas_usuario_inicio on public.pruebas (user_id, iniciada_en desc);
create index intentos_usuario on public.intentos (user_id);

-- ---------------------------------------------------------------------------------------------------
-- Seguridad: RLS de sólo lectura de las filas propias y escritura directa cerrada
-- ---------------------------------------------------------------------------------------------------

alter table public.reservas enable row level security;
alter table public.pruebas enable row level security;
alter table public.intentos enable row level security;

create policy reservas_leer_propias on public.reservas
  for select to authenticated using ((select auth.uid()) = user_id);
create policy pruebas_leer_propias on public.pruebas
  for select to authenticated using ((select auth.uid()) = user_id);
create policy intentos_leer_propios on public.intentos
  for select to authenticated using ((select auth.uid()) = user_id);

-- No hay políticas de insert/update/delete, así que RLS ya las rechaza. Además se quitan los
-- permisos que Supabase concede por defecto, para que ni siquiera lleguen a intentarlo.
revoke all on table public.reservas, public.pruebas, public.intentos from public, anon, authenticated;
grant select on table public.reservas, public.pruebas, public.intentos to authenticated;

-- ---------------------------------------------------------------------------------------------------
-- Estado de la sala (lectura)
-- ---------------------------------------------------------------------------------------------------
-- Devuelve en un solo JSON, y con una sola foto de la base de datos, todo lo que pinta la app:
--   ahora                   hora del servidor, para las cuentas atrás;
--   reservas                todas las «TU» (las caducadas cuentan para el límite de diez) y las
--                           automáticas vigentes, de la más reciente a la más antigua;
--   prueba                  la última prueba (una prueba «EN_CURSO» que ya pasó de 5 minutos se
--                           muestra como «DETENIDA», aunque nadie haya llamado a avanzar);
--   intentos                los de esa prueba, del último comprador al primero;
--   pruebas_restantes       de las cinco que se pueden lanzar cada cinco horas;
--   pruebas_disponibles_en  cuándo se libera la siguiente, si no queda ninguna.

create function aforo_interno.sala(p_usuario uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with ultima as (
    select p.*
    from public.pruebas p
    where p.user_id = p_usuario
    order by p.iniciada_en desc
    limit 1
  ),
  ventana as (
    select count(*) as usadas, min(p.iniciada_en) as primera
    from public.pruebas p
    where p.user_id = p_usuario
      and p.iniciada_en > now() - interval '5 hours'
  )
  select jsonb_build_object(
    'ahora', now(),
    'reservas', coalesce((
      select jsonb_agg(to_jsonb(r) order by r.creada_en desc, r.id)
      from public.reservas r
      where r.user_id = p_usuario
        and (r.origen = 'TU' or r.expira_en > now())
    ), '[]'::jsonb),
    'prueba', (
      select to_jsonb(u) || jsonb_build_object(
        'estado',
        case
          when u.estado = 'EN_CURSO' and now() >= u.iniciada_en + interval '5 minutes' then 'DETENIDA'
          else u.estado
        end
      )
      from ultima u
    ),
    'intentos', coalesce((
      select jsonb_agg(to_jsonb(i) order by i.comprador desc)
      from public.intentos i
      where i.prueba_id = (select u.id from ultima u)
    ), '[]'::jsonb),
    'pruebas_restantes', (select greatest(0, 5 - v.usadas) from ventana v),
    'pruebas_disponibles_en', (
      select case when v.usadas >= 5 then v.primera + interval '5 hours' end from ventana v
    )
  );
$$;

revoke all on function aforo_interno.sala(uuid) from public;

create function public.estado_sala()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
begin
  if v_usuario is null then
    raise exception using errcode = 'AFO00', message = 'Tu sesión ha caducado. Recarga la página.';
  end if;
  return aforo_interno.sala(v_usuario);
end;
$$;

-- ---------------------------------------------------------------------------------------------------
-- reservar(asientos): reserva manual de 1 a 6 asientos durante 5 minutos
-- ---------------------------------------------------------------------------------------------------

create function public.reservar(asientos int[])
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_asientos int[] := reservar.asientos;
begin
  if v_usuario is null then
    raise exception using errcode = 'AFO00', message = 'Tu sesión ha caducado. Recarga la página.';
  end if;

  -- Mismo orden que el dominio: primero la selección, luego el límite y por último la ocupación.
  if v_asientos is null
     or coalesce(array_ndims(v_asientos), 0) <> 1
     or cardinality(v_asientos) not between 1 and 6
     or array_position(v_asientos, null) is not null
     or exists (select 1 from unnest(v_asientos) as a(id) where a.id not between 1 and 60)
     or (select count(distinct a.id) from unnest(v_asientos) as a(id)) <> cardinality(v_asientos)
  then
    raise exception using errcode = 'AFO01', message = 'Selecciona entre uno y seis asientos distintos.';
  end if;

  -- Una sola operación por usuario a la vez. La segunda solicitud espera aquí hasta que la primera
  -- confirme, y como cada sentencia de esta función toma una foto nueva, la lectura de abajo ya ve
  -- la reserva de la primera.
  perform pg_advisory_xact_lock(hashtextextended('aforo:' || v_usuario::text, 0));

  -- Las caducadas también cuentan para el límite de diez.
  if (select count(*) from public.reservas r where r.user_id = v_usuario and r.origen = 'TU') >= 10 then
    raise exception using errcode = 'AFO02',
      message = 'Has alcanzado las diez reservas de esta sesión de demostración.';
  end if;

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

  return aforo_interno.sala(v_usuario);
end;
$$;

-- ---------------------------------------------------------------------------------------------------
-- iniciar_prueba(compradores, intervalo_s, asientos_por_comprador)
-- ---------------------------------------------------------------------------------------------------

create function public.iniciar_prueba(compradores int, intervalo_s int, asientos_por_comprador int)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_compradores int := iniciar_prueba.compradores;
  v_intervalo int := iniciar_prueba.intervalo_s;
  v_grupo int := iniciar_prueba.asientos_por_comprador;
  v_en_curso public.pruebas%rowtype;
  v_usadas int;
  v_libre_en timestamptz;
begin
  if v_usuario is null then
    raise exception using errcode = 'AFO00', message = 'Tu sesión ha caducado. Recarga la página.';
  end if;

  if v_compradores is null or v_compradores not between 1 and 30
     or v_intervalo is null or v_intervalo not in (1, 2, 5)
     or v_grupo is null or v_grupo not in (0, 1, 2)
  then
    raise exception using errcode = 'AFO04',
      message = 'Usa de 1 a 30 compradores, intervalos de 1, 2 o 5 segundos y grupos aleatorios, de uno o de dos.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('aforo:' || v_usuario::text, 0));

  select p.* into v_en_curso
  from public.pruebas p
  where p.user_id = v_usuario and p.estado = 'EN_CURSO'
  order by p.iniciada_en desc
  limit 1
  for update;

  if found then
    if now() < v_en_curso.iniciada_en + interval '5 minutes' then
      raise exception using errcode = 'AFO05', message = 'Ya hay una prueba en curso.';
    end if;
    -- Pasó de 5 minutos sin que nadie la avanzara (p. ej. se cerró la pestaña): queda detenida.
    update public.pruebas p set estado = 'DETENIDA' where p.id = v_en_curso.id;
  end if;

  -- Ventana deslizante: como mucho cinco pruebas en las últimas cinco horas.
  select count(*), min(p.iniciada_en) + interval '5 hours' into v_usadas, v_libre_en
  from public.pruebas p
  where p.user_id = v_usuario and p.iniciada_en > now() - interval '5 hours';

  if v_usadas >= 5 then
    -- La demo es para público de España: la hora se da en la de Madrid.
    raise exception using errcode = 'AFO06',
      message = 'Has usado las cinco pruebas. Podrás volver a probar a partir de las '
        || to_char(v_libre_en at time zone 'Europe/Madrid', 'HH24:MI') || '.';
  end if;

  insert into public.pruebas (
    user_id, compradores, intervalo_s, asientos_por_comprador, completados, estado, iniciada_en, siguiente_en
  )
  values (v_usuario, v_compradores, v_intervalo, v_grupo, 0, 'EN_CURSO', now(), now());

  return aforo_interno.sala(v_usuario);
end;
$$;

-- ---------------------------------------------------------------------------------------------------
-- avanzar_prueba(prueba_id): el navegador marca el ritmo; esta función decide si toca y qué pasa
-- ---------------------------------------------------------------------------------------------------

create function public.avanzar_prueba(prueba_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_id uuid := avanzar_prueba.prueba_id;
  v_prueba public.pruebas%rowtype;
  v_ocupados int[];
  v_tamano int;
  v_grupo int[];
  v_comprador int;
begin
  if v_usuario is null then
    raise exception using errcode = 'AFO00', message = 'Tu sesión ha caducado. Recarga la página.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('aforo:' || v_usuario::text, 0));

  select p.* into v_prueba
  from public.pruebas p
  where p.id = v_id and p.user_id = v_usuario
  for update;

  if not found then
    raise exception using errcode = 'AFO07', message = 'Prueba no encontrada.';
  end if;

  if v_prueba.estado <> 'EN_CURSO' then
    return aforo_interno.sala(v_usuario);
  end if;

  -- Se detiene sola a los 5 minutos.
  if now() >= v_prueba.iniciada_en + interval '5 minutes' then
    update public.pruebas p set estado = 'DETENIDA' where p.id = v_prueba.id;
    return aforo_interno.sala(v_usuario);
  end if;

  -- Aún no le toca al siguiente comprador. El margen de 250 ms evita saltarse un turno cuando el
  -- temporizador del navegador se adelanta un poco respecto al reloj de la base de datos.
  if now() + interval '250 milliseconds' < v_prueba.siguiente_en then
    return aforo_interno.sala(v_usuario);
  end if;

  -- Nueva lectura de los asientos ocupados por reservas vigentes, ya con el bloqueo tomado.
  select coalesce(array_agg(distinct a.id), '{}'::int[]) into v_ocupados
  from public.reservas r
  cross join lateral unnest(r.asientos) as a(id)
  where r.user_id = v_usuario and r.expira_en > now();

  v_tamano := case
    when v_prueba.asientos_por_comprador = 0 then 1 + floor(random() * 3)::int
    else v_prueba.asientos_por_comprador
  end;

  -- Un grupo libre al azar entre todos los de ese tamaño que no cruzan de fila.
  select array(select generate_series(g.inicio, g.inicio + v_tamano - 1)) into v_grupo
  from generate_series(1, 60) as g(inicio)
  where (g.inicio - 1) % 10 + v_tamano <= 10
    and not (array(select generate_series(g.inicio, g.inicio + v_tamano - 1)) && v_ocupados)
  order by random()
  limit 1;

  v_comprador := v_prueba.completados + 1;

  if v_grupo is not null then
    insert into public.reservas (user_id, asientos, origen, creada_en, expira_en)
    values (v_usuario, v_grupo, 'AUTOMATICO', now(), now() + interval '5 minutes');
    insert into public.intentos (prueba_id, user_id, comprador, resultado, asientos, creado_en)
    values (v_prueba.id, v_usuario, v_comprador, 'RESERVADO', v_grupo, now());
  else
    insert into public.intentos (prueba_id, user_id, comprador, resultado, asientos, creado_en)
    values (v_prueba.id, v_usuario, v_comprador, 'SIN_DISPONIBILIDAD', '{}', now());
  end if;

  update public.pruebas p
  set completados = v_comprador,
      siguiente_en = now() + make_interval(secs => v_prueba.intervalo_s),
      estado = case when v_comprador >= v_prueba.compradores then 'COMPLETADA' else 'EN_CURSO' end
  where p.id = v_prueba.id;

  return aforo_interno.sala(v_usuario);
end;
$$;

-- ---------------------------------------------------------------------------------------------------
-- detener_prueba(prueba_id)
-- ---------------------------------------------------------------------------------------------------

create function public.detener_prueba(prueba_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_id uuid := detener_prueba.prueba_id;
begin
  if v_usuario is null then
    raise exception using errcode = 'AFO00', message = 'Tu sesión ha caducado. Recarga la página.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('aforo:' || v_usuario::text, 0));

  if not exists (select 1 from public.pruebas p where p.id = v_id and p.user_id = v_usuario) then
    raise exception using errcode = 'AFO07', message = 'Prueba no encontrada.';
  end if;

  update public.pruebas p
  set estado = 'DETENIDA'
  where p.id = v_id and p.user_id = v_usuario and p.estado = 'EN_CURSO';

  -- La respuesta vuelve a leer las reservas vigentes con now(), igual que las demás funciones.
  return aforo_interno.sala(v_usuario);
end;
$$;

-- Sólo los usuarios con sesión (también las anónimas, que tienen el rol authenticated) pueden llamarlas.
revoke all on function public.estado_sala() from public, anon;
revoke all on function public.reservar(int[]) from public, anon;
revoke all on function public.iniciar_prueba(int, int, int) from public, anon;
revoke all on function public.avanzar_prueba(uuid) from public, anon;
revoke all on function public.detener_prueba(uuid) from public, anon;
grant execute on function public.estado_sala() to authenticated;
grant execute on function public.reservar(int[]) to authenticated;
grant execute on function public.iniciar_prueba(int, int, int) to authenticated;
grant execute on function public.avanzar_prueba(uuid) to authenticated;
grant execute on function public.detener_prueba(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------------
-- Tiempo real: las otras pestañas reciben las reservas y los intentos nuevos (con RLS)
-- ---------------------------------------------------------------------------------------------------

alter publication supabase_realtime add table public.reservas, public.intentos;

commit;
