# Plan de AFORO (Next.js + Supabase)

El orquestador marca cada tarea al aprobarla: `[x]`, con las rondas que ha necesitado.

## Cómo funciona la app (referencia para todas las tareas)

- Cada visitante recibe una **sesión anónima de Supabase** (`signInAnonymously`) la primera vez que
  entra. Esa sesión es su «sala»: 60 asientos propios. Dos pestañas del mismo navegador comparten sala;
  una ventana privada tiene la suya.
- **Reserva**: de 1 a 6 asientos distintos, ids del 1 al 60 (fila = A–F, 10 por fila). Dura 5 minutos.
  Si alguno está ocupado por una reserva vigente → «Alguno de los asientos ya está ocupado». Máximo
  10 reservas manuales por sesión.
- **Compradores automáticos**: de 1 a 30, cada 1, 2 o 5 segundos, con grupos aleatorios (1–3 asientos
  contiguos de la misma fila), de 1 o de 2. Cada comprador intenta un grupo libre al azar. Si no hay
  ninguno, queda «Sin disponibilidad». Una prueba se detiene sola a los 5 minutos. Máximo 5 pruebas cada
  5 horas por sesión. El navegador marca el ritmo (llama a «avanzar»), pero quien decide es la función
  SQL, con `now()`.
- Las reservas caducadas no se borran: dejan de contar porque `expires_at <= now()`.
- Referencia de las reglas: `../AFORO/cloudflare/src/domain.js`. Referencia visual:
  `../AFORO/docs/design.md` y `../AFORO/frontend/src/`.

## Tareas

### [x] t01 · Base del proyecto (aprobada en 2 rondas)
- Vitest + Testing Library + jsdom configurados; scripts `test`, `typecheck` (`tsc --noEmit`) y `check`
  (lint + typecheck + test + build) en package.json.
- Eliminar todo lo de la plantilla de Next (página, estilos y textos de ejemplo).
- `layout.tsx` con `lang="es"`, título y descripción en español, y fuentes y estilos base de AFORO
  (Georgia para los titulares, sans para el cuerpo, fondo blanco cálido, acento oliva apagado).
- Página provisional con cabecera «AFORO», el nombre del concierto ficticio y el aviso «Concierto y
  compra de demostración».
- `.env.example` con `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Añadir
  `!.env.example` a `.gitignore`.
- **Aceptación:** `npm.cmd run check` pasa; hay al menos una prueba real de la página; no queda rastro de
  la plantilla.

### [x] t02 · Reglas puras del dominio (aprobada en 1 ronda)
- `src/lib/dominio/`: tipos (`Asiento`, `Reserva`, `Prueba`, `Intento`), conversión id ↔ fila/número,
  validación de una selección (1–6 distintos, 1–60), grupos contiguos sin cruzar fila, y el cálculo del
  plano (libre/ocupado/tuyo) a partir de las reservas vigentes y de una hora dada.
- Debe dar los mismos resultados que `../AFORO/cloudflare/src/domain.js` en los casos equivalentes.
- **Aceptación:** pruebas que cubren los límites (0, 1, 6 y 7 asientos; ids 0, 1, 60 y 61; repetidos;
  grupos que cruzarían de fila; reservas justo en el instante de caducar).

### [x] t03 · Base de datos y sesión (necesita al usuario) (aprobada en 1 ronda)
- `supabase/migrations/0001_aforo.sql`:
  - tablas `reservas` (id, user_id, asientos int[], origen 'TU'|'AUTOMATICO', creada_en, expira_en),
    `pruebas` (id, user_id, compradores, intervalo_s, asientos_por_comprador, completados, estado,
    iniciada_en, siguiente_en) e `intentos` (id, prueba_id, user_id, comprador, resultado, asientos,
    creado_en);
  - RLS en las tres tablas: cada usuario sólo ve sus filas, y la escritura directa está cerrada (sólo
    a través de las funciones);
  - funciones `security definer` con `search_path` fijado, que usan `auth.uid()`: `reservar(asientos int[])`,
    `iniciar_prueba(compradores, intervalo_s, asientos_por_comprador)`, `avanzar_prueba(prueba_id)` y
    `detener_prueba(prueba_id)`. Cada una toma `pg_advisory_xact_lock` sobre el usuario, vuelve a leer
    las reservas vigentes con `now()` y valida con los mismos límites que el dominio;
  - las tablas `reservas` e `intentos` se añaden a la publicación `supabase_realtime`.
- `src/lib/supabase/`: cliente de servidor y de navegador con `@supabase/ssr`, y el proxy/middleware que
  refresca la sesión. Si no hay sesión, se crea una anónima.
- Nota de t02: el límite de 10 reservas manuales cuenta también las caducadas. La consulta que alimente
  `evaluarReserva` y `reservasManualesRestantes` debe traer todas las reservas `TU` de la sesión, no sólo
  las vigentes. Los valores de los `check` del SQL son los de `src/lib/dominio/tipos.ts`.
- **Paso del usuario** (el orquestador para y lo pide): crear el proyecto en supabase.com, activar
  *Authentication › Sign In / Providers › Anonymous sign-ins*, pegar el SQL en el *SQL Editor* y
  ejecutarlo, y rellenar `.env.local`.
- **Aceptación:** las pruebas simulan el cliente; hay un script `supabase/pruebas/concurrencia.sql`
  que demuestra que dos llamadas a `reservar` con el mismo asiento dan una reserva y un error.

### [x] t04 · Plano y reservas (aprobada en 2 rondas)
- Plano de 60 asientos (escenario arriba, filas A–F), accesible por teclado.
- Selección de 1–6 asientos, botón «Reservar», reserva de 5 minutos con cuenta atrás que usa la hora
  del servidor.
- «Tus reservas» con su estado (vigente/caducada) y contador de reservas manuales restantes.
- Mensajes claros para ocupado, límite alcanzado y error de red.
- **Aceptación:** reservar, ver el asiento ocupado, intentar reservarlo otra vez y ver el aviso; las
  pruebas cubren selección, límite de 6 y mensajes de error.

### [x] t05 · Compradores automáticos (aprobada en 2 rondas)
- Panel: número de compradores (1–30), intervalo (1/2/5 s), tamaño de grupo (aleatorio/1/2), y los
  botones «Lanzar» y «Detener».
- El navegador llama a `avanzar_prueba` al ritmo elegido; la actividad muestra cada comprador
  (asientos reservados o «Sin disponibilidad»).
- Contadores: asientos ocupados, reservas totales, tuyas y automáticas, y pruebas restantes.
- Al recargar la página, la prueba en curso y su actividad se recuperan del servidor.
- **Aceptación:** 30 compradores con grupos de 2 ocupan las parejas libres sin solapes y sin aparecer en
  «Tus reservas». Al terminar no queda ninguna pareja de asientos contiguos libre en la misma fila; los
  compradores que ya no encuentran pareja quedan en «Sin disponibilidad».
- Decisión: se mantiene la regla de la original (cada comprador elige un grupo libre al azar). Con parejas
  al azar quedan asientos sueltos: la media es de unos 50 asientos ocupados de 60. La migración 0001 ya
  está aplicada: cualquier cambio de SQL va en 0002.

### [x] t06 · Tiempo real entre pestañas (aprobada en 1 ronda)
- Suscripción a Supabase Realtime (`postgres_changes` en `reservas` e `intentos`, filtrado por usuario)
  para que otra pestaña vea los cambios al momento. Si se pierde la conexión, sondeo cada 5 s y aviso
  discreto.
- **Aceptación:** con dos pestañas abiertas, reservar en una actualiza la otra; intentar reservar el
  mismo asiento en las dos a la vez da un éxito y un aviso.

### [x] t07 · «Cómo está construido» y pulido (aprobada en 1 ronda)
- Ruta `/como-esta-hecho`: explica en lenguaje claro la decisión de concurrencia (bloqueo, nueva lectura
  con `now()`, una transacción) y **cómo se hizo la app con tres agentes** (orquestador, develop y
  testing), con un esquema del bucle y enlaces a los `.md` del repositorio.
- Repaso a 390 px y a 1440 px, estados vacíos y de error, `prefers-reduced-motion`, metadatos e icono.
- **Aceptación:** D17–D22 se cumplen en todas las rutas.

### [x] t08 · Publicación (necesita al usuario) (aprobada en 1 ronda)
- README: qué es, la URL de producción, el stack, cómo arrancarla en local, la sección «Cómo trabajan los
  agentes» y una tabla con cada tarea, sus rondas y el informe correspondiente.
- **Paso del usuario**: crear el repositorio en GitHub (público), importarlo en Vercel, añadir las
  variables de entorno, desplegar y desactivar *Settings › Deployment Protection › Vercel
  Authentication*.
- Notas de t07: cambiar `URL_REPOSITORIO` (`src/lib/repositorio.ts`) por la URL real del repositorio.
  En `/como-esta-hecho`, el extracto de `reservar()` debe copiar la migración tal cual (o marcar con «…»
  lo que se omite), y el texto del fallo de t04 debe decir adónde va el foco en cada caso, como en
  `t04-ronda2`.
- **Aceptación:** la URL de producción responde 200 sin sesión de Vercel y la app funciona en una ventana
  de incógnito.
