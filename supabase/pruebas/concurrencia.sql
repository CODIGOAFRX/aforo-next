-- AFORO · prueba de concurrencia de reservar()
--
-- Se pega entero en el SQL Editor de Supabase (después de aplicar 0001_aforo.sql) y se ejecuta de una
-- vez. No deja nada en la base de datos: borra al terminar lo que ha creado.
--
-- Simula un visitante con sesión: se fija request.jwt.claims (de ahí lee auth.uid()) y se cambia al
-- rol authenticated, igual que hace la API de Supabase con cada petición. Entonces dos solicitudes
-- consultan el plano, las dos ven libre el asiento 15 y las dos llaman a reservar() con él.
-- Debe salir una reserva y un error «Alguno de los asientos ya está ocupado.».
--
-- En la app las dos llamadas pueden llegar a la vez desde dos pestañas. Entonces la segunda se queda
-- esperando en pg_advisory_xact_lock hasta que la primera confirma y, al seguir, su nueva lectura con
-- now() ya ve el asiento ocupado. Aquí se lanzan una detrás de otra para que el resultado se pueda
-- leer en una sola tabla, pero recorren exactamente el mismo código.

drop table if exists pg_temp.resultado_concurrencia;
create temp table resultado_concurrencia (
  paso int primary key,
  que_ocurre text not null,
  resultado text not null
);

do $$
declare
  v_usuario uuid := gen_random_uuid();
  v_sala jsonb;
  v_libre_1 boolean;
  v_libre_2 boolean;
  v_resultado_1 text;
  v_resultado_2 text;
  v_extra_vacia text;
  v_extra_siete text;
  v_extra_fuera text;
  v_reservas_con_15 int;
begin
  -- Visitante simulado (sólo para esta transacción).
  perform set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', v_usuario, 'role', 'authenticated', 'is_anonymous', true)::text,
    true
  );
  set local role authenticated;

  -- Las dos solicitudes consultan el plano antes de reservar: las dos ven libre el asiento 15.
  v_sala := public.estado_sala();
  v_libre_1 := not exists (
    select 1 from jsonb_array_elements(v_sala -> 'reservas') r
    where (r ->> 'expira_en')::timestamptz > now() and (r -> 'asientos') @> '15'::jsonb
  );
  v_sala := public.estado_sala();
  v_libre_2 := not exists (
    select 1 from jsonb_array_elements(v_sala -> 'reservas') r
    where (r ->> 'expira_en')::timestamptz > now() and (r -> 'asientos') @> '15'::jsonb
  );

  -- Solicitud 1: asientos 14 y 15.
  begin
    v_sala := public.reservar(array[14, 15]);
    v_resultado_1 := 'RESERVA CREADA · asientos ' || (
      select string_agg(a, ', ')
      from jsonb_array_elements_text((v_sala -> 'reservas' -> 0) -> 'asientos') a
    );
  exception when others then
    v_resultado_1 := 'ERROR ' || sqlstate || ' · ' || sqlerrm;
  end;

  -- Solicitud 2: asientos 15 y 16 (el 15 coincide).
  begin
    v_sala := public.reservar(array[15, 16]);
    v_resultado_2 := 'RESERVA CREADA · asientos ' || (
      select string_agg(a, ', ')
      from jsonb_array_elements_text((v_sala -> 'reservas' -> 0) -> 'asientos') a
    );
  exception when others then
    v_resultado_2 := 'ERROR ' || sqlstate || ' · ' || sqlerrm;
  end;

  -- Comprobaciones extra de validación, con los mismos límites que el dominio.
  begin
    perform public.reservar('{}'::int[]);
    v_extra_vacia := 'RESERVA CREADA (no debería)';
  exception when others then
    v_extra_vacia := 'ERROR ' || sqlstate || ' · ' || sqlerrm;
  end;
  begin
    perform public.reservar(array[1, 2, 3, 4, 5, 6, 7]);
    v_extra_siete := 'RESERVA CREADA (no debería)';
  exception when others then
    v_extra_siete := 'ERROR ' || sqlstate || ' · ' || sqlerrm;
  end;
  begin
    perform public.reservar(array[61]);
    v_extra_fuera := 'RESERVA CREADA (no debería)';
  exception when others then
    v_extra_fuera := 'ERROR ' || sqlstate || ' · ' || sqlerrm;
  end;

  -- Vuelta al rol del editor para contar, apuntar los resultados y limpiar.
  reset role;

  select count(*) into v_reservas_con_15
  from public.reservas r
  where r.user_id = v_usuario and r.expira_en > now() and 15 = any (r.asientos);

  insert into resultado_concurrencia (paso, que_ocurre, resultado) values
    (1, 'Solicitud 1 consulta el plano: ¿asiento 15 libre?', case when v_libre_1 then 'sí, libre' else 'no' end),
    (2, 'Solicitud 2 consulta el plano: ¿asiento 15 libre?', case when v_libre_2 then 'sí, libre' else 'no' end),
    (3, 'Solicitud 1 llama a reservar({14,15})', v_resultado_1),
    (4, 'Solicitud 2 llama a reservar({15,16})', v_resultado_2),
    (5, 'Reservas vigentes que contienen el asiento 15', v_reservas_con_15::text),
    (6, 'Extra: reservar({}) sin asientos', v_extra_vacia),
    (7, 'Extra: reservar con 7 asientos', v_extra_siete),
    (8, 'Extra: reservar({61}), fuera del plano', v_extra_fuera),
    (9, 'Veredicto',
      case
        when v_resultado_1 like 'RESERVA CREADA%'
         and v_resultado_2 like '%Alguno de los asientos ya está ocupado.%'
         and v_reservas_con_15 = 1
        then 'CORRECTO: una reserva y un error de ocupado'
        else 'FALLO: revisa los pasos 3 a 5'
      end);

  delete from public.reservas r where r.user_id = v_usuario;
end;
$$;

select paso, que_ocurre, resultado from resultado_concurrencia order by paso;
