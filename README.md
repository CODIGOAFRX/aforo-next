# AFORO

AFORO es una demo de reservas para un concierto ficticio con 60 asientos numerados (seis filas, de la A
a la F, de diez asientos). Cada visitante reserva de uno a seis asientos durante cinco minutos y puede
lanzar compradores automáticos que compiten con él por el mismo plano.

El problema central es la concurrencia: dos solicitudes pueden ver libre el mismo asiento, pero sólo una
puede quedárselo. Lo decide una función de PostgreSQL que, en una sola transacción, toma un bloqueo,
vuelve a leer las reservas vigentes con `now()` y escribe. Ni el navegador ni el servidor de Next deciden
si un asiento está libre.

- **Producción:** https://aforo-next.vercel.app
- **Cómo está hecho:** la ruta `/como-esta-hecho` explica la decisión de concurrencia y el proceso con
  agentes.

## Qué hace

- **Sesión anónima.** La primera visita crea una sesión anónima de Supabase, y esa sesión es la sala del
  visitante: 60 asientos propios. Dos pestañas del mismo navegador comparten sala; una ventana privada
  tiene la suya.
- **Reservas.** De uno a seis asientos distintos, cinco minutos de duración y una cuenta atrás que parte
  de la hora del servidor. Como máximo, diez reservas manuales por sesión. Las caducadas no se borran:
  dejan de contar cuando `expira_en <= now()`.
- **Compradores automáticos.** De 1 a 30 compradores, cada 1, 2 o 5 segundos, con grupos de uno o de
  dos asientos contiguos de la misma fila (o al azar entre uno y tres). Cada comprador intenta un grupo
  libre al azar y, si no queda ninguno, aparece como «Sin disponibilidad». El navegador marca el ritmo,
  pero decide la función SQL. Como máximo, cinco pruebas cada cinco horas por sesión.
- **Tiempo real.** Las pestañas se avisan con Supabase Realtime. Si se pierde la conexión, la app consulta
  cada cinco segundos y lo indica.

## Stack

- [Next.js](https://nextjs.org) 16 (App Router, componentes de servidor y server actions) con
  TypeScript estricto.
- [Supabase](https://supabase.com): PostgreSQL con RLS y funciones `security definer`, Auth anónima y
  Realtime, a través de `@supabase/ssr`.
- [zod](https://zod.dev) para validar la entrada de cada server action.
- CSS Modules propios, sin Tailwind ni librerías de componentes.
- [Vitest](https://vitest.dev) y Testing Library para las pruebas, que simulan el cliente de Supabase.
- [Vercel](https://vercel.com) para el despliegue.

Estructura:

| Carpeta | Contenido |
|---|---|
| `src/app/` | Rutas, server actions y páginas. |
| `src/components/` | Componentes de interfaz (plano, reservas, compradores, proceso). |
| `src/lib/dominio/` | Reglas puras: asientos, selección, grupos contiguos y cálculo del plano. |
| `src/lib/supabase/` | Los únicos archivos que crean clientes de Supabase, más el proxy que refresca la sesión. |
| `supabase/migrations/` | El SQL de la base de datos: tablas, RLS, funciones y publicación de Realtime. |
| `supabase/pruebas/` | `concurrencia.sql`, que demuestra que dos reservas del mismo asiento dan una reserva y un error. |
| `docs/informes-testing/` | Un informe por cada ronda de revisión. |

## Cómo arrancarla en local

Hace falta Node.js 20.9 o posterior y un proyecto de Supabase. En Windows con los scripts de PowerShell
bloqueados, se usan `npm.cmd` y `npx.cmd`; en otros sistemas, `npm` y `npx`.

1. Instala las dependencias:

   ```sh
   npm.cmd install
   ```

2. En el proyecto de Supabase, activa *Authentication › Sign In / Providers › Anonymous sign-ins*.
3. Abre el *SQL Editor* de ese proyecto, pega el contenido de
   [`supabase/migrations/0001_aforo.sql`](supabase/migrations/0001_aforo.sql) y ejecútalo.
4. Copia [`.env.example`](.env.example) como `.env.local` y rellena las dos variables con los datos de
   *Project Settings › API*:
   - `NEXT_PUBLIC_SUPABASE_URL`: la URL del proyecto.
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: la clave publishable (o anon). La app no usa ninguna otra
     clave.
5. Arranca el servidor de desarrollo y abre http://localhost:3000:

   ```sh
   npm.cmd run dev
   ```

6. Antes de entregar un cambio, pasa lint, tipos, pruebas y compilación:

   ```sh
   npm.cmd run check
   ```

Otros comandos: `npm.cmd test` (sólo las pruebas), `npm.cmd run typecheck` (sólo los tipos) y
`npm.cmd run lint`.

Para desplegar en Vercel se importa el repositorio, se añaden las mismas dos variables de entorno y se
desactiva *Settings › Deployment Protection › Vercel Authentication* para que la URL sea pública.

## Cómo trabajan los agentes

La app se ha construido tarea a tarea con tres agentes de Claude Code. Cada uno tiene sus instrucciones
en el repositorio y ninguno hace el trabajo de otro.

- **Orquestador** ([CLAUDE.md](CLAUDE.md)). No escribe código de la app. Lee cada tarea en
  [PLAN.md](PLAN.md), se la encarga a develop con sus criterios de aceptación y, cuando develop termina,
  pasa a testing la tarea, los criterios y el resumen de develop. Si testing devuelve fallos, reenvía la
  lista literal al mismo develop. Con el aprobado, marca la tarea en PLAN.md con sus rondas y hace el
  commit `feat(tN): … (aprobado por testing en la ronda R)`. El límite es de cinco rondas por tarea.
- **develop** ([.claude/agents/develop.md](.claude/agents/develop.md)). Programa. Antes de escribir lee
  las directrices, la tarea y la guía de Next.js que trae el paquete instalado. Las reglas puras van en
  `src/lib/dominio/` con sus pruebas; las reservas, en funciones SQL; la entrada se valida con zod. No
  entrega si `npm.cmd run check` falla y responde a cada fallo con su mismo número.
- **testing** ([.claude/agents/testing.md](.claude/agents/testing.md)). Revisa y no tiene herramientas de
  edición, a propósito. Ejecuta lint, tipos, pruebas y build; recorre las directrices punto por punto y
  comprueba los criterios con la app en marcha. Deja un informe en
  [docs/informes-testing/](docs/informes-testing/) y responde `APROBADO` o `FALLOS`, con la directriz, el
  archivo y la línea, cómo reproducirlo y qué se espera.
- **Directrices** ([DIRECTRICES.md](DIRECTRICES.md)). Las 24 reglas que testing comprueba en cada ronda
  (D01–D24): compilación y pruebas, código, seguridad y datos, interfaz y proceso. Cada una se puede
  verificar con un comando o leyendo el código.
- **Plan** ([PLAN.md](PLAN.md)). Las tareas en orden, cada una con sus criterios de aceptación, las
  decisiones del proyecto y las rondas que ha necesitado.

El bucle de cada tarea:

```
PLAN.md ─► develop ─► testing ─┬─► APROBADO ─► PLAN.md marcado + commit
              ▲                │
              └──── FALLOS ────┘   (hasta cinco rondas)
```

Las tareas que necesitan pasos fuera del repositorio (crear el proyecto de Supabase, el repositorio o el
despliegue en Vercel) se detienen hasta que esos pasos están hechos.

## Tareas

| Tarea | Qué | Rondas | Informes de testing |
|---|---|---|---|
| t01 | Base del proyecto | 2 | [ronda 1](docs/informes-testing/t01-ronda1.md) (fallos) · [ronda 2](docs/informes-testing/t01-ronda2.md) (aprobado) |
| t02 | Reglas puras del dominio | 1 | [ronda 1](docs/informes-testing/t02-ronda1.md) (aprobado) |
| t03 | Base de datos y sesión | 1 | [ronda 1](docs/informes-testing/t03-ronda1.md) (aprobado) |
| t04 | Plano y reservas | 2 | [ronda 1](docs/informes-testing/t04-ronda1.md) (fallos) · [ronda 2](docs/informes-testing/t04-ronda2.md) (aprobado) |
| t05 | Compradores automáticos | 2 | [ronda 1](docs/informes-testing/t05-ronda1.md) (fallos) · [ronda 2](docs/informes-testing/t05-ronda2.md) (aprobado) |
| t06 | Tiempo real entre pestañas | 1 | [ronda 1](docs/informes-testing/t06-ronda1.md) (aprobado) |
| t07 | «Cómo está construido» y pulido | 1 | [ronda 1](docs/informes-testing/t07-ronda1.md) (aprobado) |
| t08 | Publicación | 1 | [ronda 1](docs/informes-testing/t08-ronda1.md) (aprobado) |
