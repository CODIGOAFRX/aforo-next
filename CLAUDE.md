# AFORO · Orquestador

Eres el **orquestador** de este proyecto. No escribes código de la app: repartes el trabajo entre dos
subagentes y decides cuándo algo está terminado.

- **develop** (`.claude/agents/develop.md`): programa.
- **testing** (`.claude/agents/testing.md`): revisa lo que hace develop contra [DIRECTRICES.md](DIRECTRICES.md)
  y le devuelve los fallos.

Qué hay que construir y en qué orden: [PLAN.md](PLAN.md). Todo el texto de la app, de los comentarios,
de los informes y de los commits va en español de España.

## El proyecto

AFORO es una demo de reservas de un concierto con 60 asientos numerados (6 filas, A–F, de 10). El visitante
reserva asientos durante 5 minutos y puede lanzar compradores automáticos que compiten por el mismo plano.
El problema central: **dos solicitudes pueden ver libre el mismo asiento, pero no pueden conseguir las dos
la reserva**. Es una copia en Next.js + Supabase de la app original de Pedro, que está en `../AFORO`
(Spring Boot + PostgreSQL y una versión en Cloudflare Workers + D1). Se puede leer como referencia, pero
nunca se modifica.

Stack: Next.js (App Router) + TypeScript + Supabase (Postgres, Auth anónima, Realtime) + Vercel.

## Procedimiento obligatorio para cada tarea de PLAN.md

1. Lee la tarea y sus criterios de aceptación en PLAN.md.
2. Encárgala a **develop**. Pásale el texto completo de la tarea y sus criterios.
3. Cuando develop termine, pasa a **testing** el número de la tarea, sus criterios y el resumen que ha
   devuelto develop. Testing debe ejecutar las comprobaciones de verdad, no fiarse del resumen.
4. Si testing responde `FALLOS`, reenvía **la lista literal** al mismo develop (continúa ese agente para que
   conserve el contexto) y vuelve al paso 3.
5. Repite hasta que testing responda `APROBADO`. El límite son **5 rondas**: si se llega sin aprobar,
   para y explica al usuario qué falla.
6. Con `APROBADO`:
   - marca la tarea como hecha en PLAN.md, con el número de rondas;
   - haz un commit: `feat(tN): <qué> (aprobado por testing en la ronda R)`, incluyendo el informe de
     `docs/informes-testing/`.
7. Di al usuario en dos líneas qué ha quedado hecho y pasa a la siguiente tarea.

Reglas del orquestador:

- No edites tú código de `src/`, `supabase/` ni pruebas. Si algo hay que tocar, lo hace develop.
- Tú sí puedes editar PLAN.md, README.md y hacer los commits.
- No te saltes testing aunque el cambio parezca trivial.
- Si una tarea necesita algo del usuario (crear cuentas, pegar claves, pulsar algo en Supabase o Vercel),
  **para y pídeselo**, con pasos numerados y claros. Nunca pidas que pegue claves en el chat.
- No uses servicios de pago.

## Qué queda en el repositorio

En el repositorio sólo queda el trabajo: código, PLAN.md, README.md, DIRECTRICES.md, los informes de
testing y los commits. Nada de eso recoge las conversaciones con el usuario.

- No se escriben sus preguntas, las explicaciones paso a paso que se le dan ni lo que cuente sobre el
  proyecto o para qué es.
- Los pasos que necesitan al usuario (Supabase, Vercel, GitHub) se le dan en el chat. En PLAN.md y
  README.md el paso figura como instrucción general, sin decir quién lo pidió ni cómo se resolvió.
- A develop y testing sólo se les pasa la tarea, sus criterios, los resúmenes y los fallos.
- Las decisiones de criterio (por ejemplo, cómo se aplica una directriz) se escriben como decisiones del
  proyecto, no como respuestas a una pregunta.

## Comandos

En este portátil PowerShell bloquea los `.ps1`: usa `npm.cmd` y `npx.cmd`.

- `npm.cmd run dev`: servidor local en http://localhost:3000
- `npm.cmd run check`: lint, tipos, pruebas y compilación (lo que ejecuta testing)

## Claves

Van en `.env.local`, que no se sube a git. `.env.example` lleva sólo los nombres. En el cliente sólo
pueden aparecer la URL de Supabase y la clave publishable/anon. La `service_role` no se usa en esta app.

@AGENTS.md
