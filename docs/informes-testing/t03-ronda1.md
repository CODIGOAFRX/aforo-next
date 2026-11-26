# Informe de testing · t03 · ronda 1

- **Fecha:** 2026-11-26
- **Tarea:** t03 · Base de datos y sesión
- **Ronda:** 1
- **Veredicto:** APROBADO

Archivos de la tarea (`git status --untracked-files=all`):

- Modificados: `package.json`, `package-lock.json` (añade `@supabase/supabase-js`, `@supabase/ssr` y `zod`),
  `src/lib/dominio/tipos.ts` (tipo `Sala`, `MAX_PRUEBAS_POR_VENTANA`, `VENTANA_PRUEBAS_MS` y mensajes nuevos).
- Nuevos: `supabase/migrations/0001_aforo.sql`, `supabase/pruebas/concurrencia.sql`, `src/proxy.ts`,
  `src/lib/supabase/` (`config`, `cliente`, `tipos-bd`, `esquemas`, `navegador`, `servidor`, `sesion`,
  `proxy`, `operaciones` y las pruebas `clientes`, `migracion`, `operaciones`, `proxy`, `sesion`),
  `src/lib/validacion.ts` con su prueba y `src/test/supabase-simulado.ts`.

## Comprobaciones automáticas

| Comprobación | Resultado |
|---|---|
| `npm.cmd run lint` (`eslint --max-warnings=0`) | ✓ sin errores ni avisos (exit 0) |
| `npx.cmd tsc --noEmit` | ✓ sin errores (exit 0) |
| `npm.cmd test` | ✓ 12 archivos, 142 pruebas pasadas, 0 saltadas (exit 0) |
| `npm.cmd run build` | ✓ compila; rutas `/`, `/_not-found` y `/icon.svg` estáticas y `ƒ Proxy (Middleware)` reconocido (exit 0) |

## Comprobaciones de ejecución

- **Sesión anónima** (`next start` en local, puerto 3123, con el `.env.local` del proyecto):
  - 1.ª petición a `/` sin cookies: `200` con `Set-Cookie: sb-…-auth-token` (valor no mostrado) y
    `Cache-Control: private, no-cache, no-store, must-revalidate, max-age=0`.
  - 2.ª petición con esa cookie: `200` sin `Set-Cookie`; la sesión se reutiliza y no se crea otra.
  - `/icon.svg` sin cookies: `200` sin `Set-Cookie` (el `matcher` deja fuera los estáticos).
- **Script de concurrencia** `supabase/pruebas/concurrencia.sql`: ejecutado en el proyecto de Supabase: CORRECTO.
- Next 16: `node_modules/next/dist/docs/01-app/01-getting-started/16-proxy.md` confirma que `proxy.ts`
  sustituye a `middleware.ts`; la exportación `proxy` y `config.matcher` siguen esa convención.

## Revisión del SQL (`0001_aforo.sql`)

| Punto | Estado | Detalle |
|---|---|---|
| Tablas y columnas pedidas | Cumple | `reservas`, `pruebas` e `intentos` con todas las columnas del criterio. |
| `check` con los valores de `tipos.ts` | Cumple | `origen`, `estado`, `resultado`, `intervalo_s in (1, 2, 5)`, `asientos_por_comprador in (0, 1, 2)`, `compradores between 1 and 30`, de 1 a 6 asientos entre 1 y 60. `migracion.test.ts` los compara con las constantes del dominio. |
| RLS | Cumple | `enable row level security` en las tres tablas; sólo políticas `for select to authenticated using ((select auth.uid()) = user_id)`. Ninguna `using (true)` ni política de escritura. |
| Escritura directa cerrada | Cumple | `revoke all ... from public, anon, authenticated` y `grant select ... to authenticated`. |
| Funciones `security definer`, `search_path` fijado y `auth.uid()` | Cumple | Las cuatro pedidas y `estado_sala`, con `search_path` vacío. Todas las referencias a objetos van cualificadas (`public.`, `auth.`, `aforo_interno.`); lo demás es de `pg_catalog`. |
| `pg_advisory_xact_lock` por usuario | Cumple | La misma clave (`hashtextextended` de `aforo:` más el uid) en las cuatro, así que `reservar` y `avanzar_prueba` también se excluyen entre sí. |
| Relectura con `now()` tras el bloqueo | Cumple | `reservar` (límite y ocupación) y `avanzar_prueba` (asientos ocupados) leen después del bloqueo; `iniciar_prueba` y `detener_prueba` devuelven `aforo_interno.sala`, que vuelve a leer con `now()` en la misma transacción. Funciones `volatile` en READ COMMITTED: cada sentencia toma foto nueva. |
| Mismos límites y orden que el dominio | Cumple | `reservar`: selección, límite de 10 (cuenta las caducadas) y ocupación, en el orden de `evaluarReserva`. `avanzar_prueba`: tamaño de 1 a 3 con `1 + floor(random() * 3)` y filtro de fila `(inicio - 1) % 10 + tamaño <= 10`, igual que `tamanoGrupo` y `gruposLibres`. |
| Realtime | Cumple | `alter publication supabase_realtime add table public.reservas, public.intentos;` |
| Permisos de ejecución | Cumple | `revoke ... from public, anon` y `grant execute ... to authenticated` en las cinco funciones públicas. |
| `user_id` sin clave foránea | No incumple | D13 pide que las políticas limiten cada fila a `auth.uid()`, y así es. `user_id` sólo lo escriben las funciones `security definer` a partir de `auth.uid()` y la escritura directa está cerrada, así que nadie puede poner el id de otro. |
| Función extra `estado_sala()` | No incumple | Sólo lectura, `security definer`, `search_path` fijado, rechaza sin sesión (AFO00) y filtra por `auth.uid()`. Sólo `authenticated` puede ejecutarla. Trae todas las reservas `TU` (también las caducadas), como pide la nota de t02. |
| Auxiliar `aforo_interno.sala(uuid)` | No incumple | Fuera de `public` (no la expone la API), sin `usage` del esquema para `public` y sin `execute` para `public`. |

## Directrices

| Directriz | Estado | Nota |
|---|---|---|
| D01 lint | Cumple | |
| D02 tipos | Cumple | |
| D03 pruebas | Cumple | 142/142. Grep de `.skip(`, `.only(`, `xit(` y `xdescribe(` en `src/` sin resultados. |
| D04 build | Cumple | |
| D05 cada función del dominio con prueba | Cumple | `tipos.ts` sólo añade constantes, un tipo y mensajes; no hay funciones nuevas en `src/lib/dominio/`. |
| D06 `any`, `@ts-ignore`, `@ts-expect-error`, `eslint-disable` | Cumple | Grep en `src/` sin resultados. Los `as unknown as` están sólo en pruebas y en el simulador de pruebas. |
| D07 `console.log` | Cumple | No hay `console.log`. Los dos `console.error` están en `src/lib/supabase/proxy.ts:17` y `:39`, en el proxy (servidor) y en los caminos de error (falta configuración o falla la sesión anónima). |
| D08 clientes sólo en `src/lib/supabase/` | Cumple | `createServerClient` y `createBrowserClient` sólo aparecen en `src/lib/supabase/` (y sus pruebas). `src/proxy.ts` delega en `actualizarSesion`. |
| D09 `"use client"` | No aplica | La tarea no añade componentes. |
| D10 dominio sin React, Next ni Supabase | Cumple | Grep de imports de `react`, `next` y `@supabase` en `src/lib/dominio/` sin resultados. |
| D11 claves fuera del código | Cumple | URL y clave se leen de `process.env` (`config.ts`); sus nombres están en `.env.example`. Grep de `supabase.co`, `sb_publishable`, `sb_secret` y JWT en `src/`, `supabase/` y `.env.example` sin resultados. `git ls-files` sólo incluye `.env.example`; `.env.local` lo ignora `.gitignore:34`. |
| D12 `service_role` | Cumple | No aparece en `src/`, `supabase/` ni `.env.example`. Sigue sólo en los documentos de proceso que enuncian la regla, ya admitidos en t01. |
| D13 RLS en todas las tablas | Cumple | Ver la revisión del SQL. |
| D14 reservar y avanzar en funciones SQL con bloqueo, relectura con `now()` y escritura en una transacción | Cumple | Ver la revisión del SQL. El navegador no decide: `operaciones.ts` sólo valida la forma y llama a la función. |
| D15 zod antes de Supabase con los mismos límites | Cumple | Aún no hay server actions ni route handlers; `operaciones.ts` valida con `validacion.ts` antes de cada `rpc` (de 1 a 6 asientos distintos, ids de 1 a 60, de 1 a 30 compradores, intervalo 1/2/5, grupo 0/1/2, id uuid) y no llama a Supabase si falla (probado en `operaciones.test.ts`). |
| D16 migraciones | Cumple | En `supabase/migrations/`. Es la primera; ninguna aplicada antes. A partir de ahora 0001 está aplicada en Supabase: cualquier cambio debe ir en una `0002`. |
| D17 texto en español | Cumple | Mensajes, errores SQL y comentarios en español de España. |
| D18 carga, vacío y error | No aplica | Sin interfaz. Los errores ya salen traducidos (`mensajeDeError`), nunca el técnico. |
| D19 asientos accesibles | No aplica | |
| D20 sin desbordamiento | No aplica | Sin cambios de interfaz. |
| D21 `prefers-reduced-motion` | No aplica | |
| D22 sin Tailwind ni librerías de componentes | Cumple | Las dependencias nuevas son `@supabase/supabase-js`, `@supabase/ssr` y `zod`. |
| D23 informe y PLAN.md | Pendiente del orquestador | El informe es este; PLAN.md se marca al aprobar. |
| D24 nada fuera de la carpeta | Cumple | `git -C ../AFORO status --porcelain` vacío. |

## Criterios de aceptación

1. Migración con las tres tablas, RLS de lectura propia y escritura cerrada, las cuatro funciones
   `security definer` con `search_path` fijado, `auth.uid()`, `pg_advisory_xact_lock` por usuario,
   relectura con `now()` y los límites del dominio, y `reservas` e `intentos` en `supabase_realtime`:
   **cumple** (revisión del SQL, arriba).
2. `src/lib/supabase/` con cliente de servidor y de navegador de `@supabase/ssr` y proxy que refresca la
   sesión y crea una anónima si no hay: **cumple** (`servidor.ts`, `navegador.ts`, `proxy.ts`, `sesion.ts`;
   comprobado en local: se crea `sb-…-auth-token` y se reutiliza).
3. Nota de t02 (límite de 10 con las caducadas; la consulta trae todas las `TU`; `check` con los valores
   de `tipos.ts`): **cumple** (`reservar` cuenta todas las `TU`; `aforo_interno.sala` devuelve todas las
   `TU`; `check` comparados en `migracion.test.ts`).
4. Las pruebas simulan el cliente: **cumple** (`operaciones`, `sesion`, `proxy` y `clientes` usan
   clientes simulados o `vi.mock` de `@supabase/ssr` y `next/headers`; ninguna llama a Supabase).
5. Script `supabase/pruebas/concurrencia.sql` con dos llamadas a `reservar` con el mismo asiento que dan
   una reserva y un error: **cumple**; ejecutado en el proyecto de Supabase: CORRECTO.

## Fallos

Ninguno.

## Sugerencias (no bloquean)

- `concurrencia.sql` hace las dos llamadas una detrás de otra dentro de la misma transacción, así que
  comprueba la regla de ocupación pero no llega a ejercitar la espera en `pg_advisory_xact_lock` entre dos
  transacciones. La prueba real entre pestañas queda para la aceptación de t06.
- `MAX_PRUEBAS_POR_VENTANA` y `VENTANA_PRUEBAS_MS` no se usan en ningún sitio, y `migracion.test.ts` no
  compara con ellas el `5` y el `interval '5 hours'` del SQL. Conviene ligarlas en la prueba, como el resto
  de límites.
- `revoke all on function aforo_interno.sala(uuid) from public` no nombra `anon` ni `authenticated`. Hoy no
  hay forma de llamarla (sin `usage` del esquema), pero recibe cualquier `p_usuario`; añadir
  `anon, authenticated` lo dejaría cerrado también por la función.
- Sin clave foránea a `auth.users`, las filas de los usuarios anónimos que se borren se quedan huérfanas.
  No afecta a la seguridad; si crece la tabla, convendrá una limpieza periódica.
- `esquemaIntento.asientos` no limita los ids de 1 a 60, al contrario que `esquemaReserva`.
