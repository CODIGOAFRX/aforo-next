# Informe de testing · t08 · ronda 1

- **Fecha:** 26 de noviembre de 2026
- **Tarea:** t08 · Publicación
- **Ronda:** 1
- **Veredicto:** APROBADO

## Comprobaciones automáticas

| Comprobación | Resultado |
|---|---|
| `npm.cmd run lint` | Correcto (salida 0, `eslint --max-warnings=0` sin errores ni avisos) |
| `npx.cmd tsc --noEmit` | Correcto (salida 0) |
| `npm.cmd test` | Correcto: 33 archivos, 401 pruebas, todas pasan |
| `npm.cmd run build` | Correcto: `/` (PPR), `/_not-found`, `/como-esta-hecho` e `/icon.svg` generadas |

## Archivos de la tarea

`README.md`, `src/lib/repositorio.ts`, `src/lib/repositorio.test.ts`, `src/app/como-esta-hecho/page.tsx`,
`page.test.tsx`, `como-esta-hecho.module.css` y los nuevos `src/app/como-esta-hecho/extracto.ts` y
`extracto.test.ts`. No se toca `supabase/` ni nada fuera de la carpeta.

## Criterios de aceptación

| Criterio | Resultado |
|---|---|
| README con qué es, URL de producción, stack, arranque en local, «Cómo trabajan los agentes» y tabla de tareas con rondas e informes | Cumple. La tabla coincide con PLAN.md y con el veredicto de cada informe (t01, t04 y t05 con una ronda de fallos y otra aprobada; el resto aprobadas en la primera). La fila de t08 queda «En curso», como se ha indicado. Los 17 enlaces relativos apuntan a archivos que existen. Los datos que da se comprueban en el código: Node 20.9.0 o posterior (`engines` de Next), scripts `typecheck` y `check`, `supabase/pruebas/concurrencia.sql`, cinco pruebas cada cinco horas, 24 directrices. |
| README sin conversaciones con el usuario, sus preguntas, explicaciones paso a paso dadas ni para qué es el proyecto | Cumple. Grep de «usuario», «pregunt», «conversación», «chat», «portfolio», «para qué», etc.: sin resultados. El despliegue se describe como paso general. |
| Paso del usuario: repositorio público, Vercel, variables, despliegue y Vercel Authentication desactivada | Cumple. `https://github.com/CODIGOAFRX/aforo-next` responde 200 sin sesión y su `main` es `c6f4824` (igual que HEAD local). Producción responde sin pantalla de inicio de sesión de Vercel. |
| `URL_REPOSITORIO` con la URL real | Cumple. `https://github.com/CODIGOAFRX/aforo-next`, con prueba. Los 18 enlaces de `/como-esta-hecho` (en local) usan esa base; muestreados 10 en GitHub, todos 200. |
| Extracto de `reservar()` literal o con «…» | Cumple. Comparado a mano con `0001_aforo.sql:190-248`: cada trozo es literal y en orden; «…» marca la declaración y la validación, el límite de diez reservas y el `return`/`end`. `extracto.test.ts` lo compara con la migración y falla si se retoca una línea, se omite sin «…» o se cambia el orden. La figura indica el archivo y que «…» marca lo omitido. |
| Fallo de t04 con el foco en cada caso, como en `t04-ronda2` | Cumple. El texto dice: botones con `aria-disabled` y foco en el botón; al quitar, siguiente, anterior o asiento del plano; consulta correcta, foco al aviso. Coincide con `t04-ronda2.md:21`. Hay prueba. |
| Producción responde 200 sin sesión de Vercel | Cumple. Con curl: `/` 200, `/como-esta-hecho` 200, `/icon.svg` 200 (`image/svg+xml`), `/ruta-que-no-existe` 404 con «Página no encontrada · AFORO». Sin redirecciones ni rastro de Vercel Authentication. |
| La app funciona en incógnito | Cumple (ver abajo). |

### Producción con navegadores limpios (playwright-cli, tres contextos sin sesión de Vercel)

1. **Sesión anónima.** Cada contexto recibe su cookie de Supabase con `is_anonymous: true`. Los usuarios de A y B son distintos (comparados por hash, sin imprimir el id).
2. **Caché.** `/` sale con `X-Vercel-Cache: HIT` (`Age` de unos 230 s) y `Cache-Control: private, no-cache, no-store`. Tres peticiones seguidas con curl, todas HIT, reciben tres sesiones anónimas distintas en `Set-Cookie`: la caché no reparte la misma sesión.
3. **Reservar.** A reserva C3 y C4: los dos pasan a «reservado por ti» y salen en «Tus reservas» («C3 · C4», VIGENTE, 4:59, quedan 9 de 10).
4. **Aislamiento.** B, abierto después, ve los 60 asientos libres y «0 vigentes». B reserva F10; A sigue viendo sólo sus asientos (C3 y C4), ni F10 ocupado ni como suyo.
5. **Compradores.** B lanza 3 compradores, uno cada segundo, de un asiento: «Prueba terminada: 3 compradores reservaron y 0 se quedaron sin disponibilidad. Asientos ocupados: 4 de 60». Contadores 4 / 4 / 1 / 3 y pruebas restantes 4 / 5. Los tres asientos automáticos salen «ocupado» en B y no aparecen en A.
6. **Realtime.** Dos pestañas de A: hay un WebSocket abierto con el endpoint `realtime/v1/websocket` de Supabase. Al reservar D5, E1 y E2 en la segunda pestaña, la primera los muestra «reservado por ti» en 1,4 s cada vez (por debajo de la consulta de respaldo de 5 s).
7. **Consola.** Sin errores ni avisos en `/` ni en `/como-esta-hecho`. En la ruta inexistente sólo aparece el 404 del propio documento, que es lo esperado.

### Cambios locales (next start en el puerto 3100)

`/como-esta-hecho` a 390 px y 1440 px: `scrollWidth` igual al ancho de la ventana y ningún elemento sale del borde salvo el bloque de código, que se desplaza dentro de su región enfocable. La ruta del pie de figura cabe a 390 px. Consola sin errores.

## Claves

- `git grep` en HEAD y en el árbol de trabajo: sin `sb_secret_`, sin `sb_publishable_` con valor y sin `.supabase.co`.
- La referencia del proyecto y la clave publishable de `.env.local` (leídas en variables, sin imprimirlas) no aparecen en HEAD, en el árbol de trabajo ni en ningún commit del historial (`git log --all -p`).
- `.env.local` lo ignora `.gitignore:34` y nunca se ha subido. `git ls-files` sólo incluye `.env.example`.

## Directrices

| Directriz | Resultado | Detalle |
|---|---|---|
| D01 lint | Cumple | Sin errores ni avisos. |
| D02 tipos | Cumple | `tsc --noEmit` limpio. |
| D03 pruebas | Cumple | 401 pasan; sin `.skip`, `.only`, `xit` ni `xdescribe` en `src/`. |
| D04 build | Cumple | Compila sin errores. |
| D05 pruebas por función y componente | Cumple | `trozosDelExtracto` y `esCopiaLiteral` tienen pruebas que fallan si se rompen. `URL_REPOSITORIO` tiene prueba. Las dos pruebas nuevas de la página cubren el extracto y el texto del foco. |
| D06 sin any ni supresiones | Cumple | El único «any» de `src/` es texto visible de `page.tsx:384`, no un tipo. |
| D07 sin console.log | Cumple | Sin resultados en `src/`. |
| D08 clientes de Supabase | No aplica | Esta tarea no crea clientes. |
| D09 use client | Cumple | Los archivos tocados no lo usan y son de servidor o datos. |
| D10 dominio puro | No aplica | No se toca `src/lib/dominio/`. |
| D11 claves fuera del código | Cumple | Ver «Claves». La URL de GitHub no es una clave ni una URL de proyecto de Supabase. |
| D12 service_role | Cumple | Sólo en los documentos de proceso y en los informes, ya admitidos en t01. |
| D13 RLS | No aplica | No se tocan tablas ni políticas. |
| D14 funciones SQL con bloqueo | No aplica | No se tocan funciones SQL. En producción, la reserva y los compradores funcionan como se espera. |
| D15 validación con zod | No aplica | No hay server actions nuevas. |
| D16 migraciones | Cumple | `supabase/` sin cambios. |
| D17 texto en español | Cumple | Pie de figura, texto del fallo y README en español de España. Los nombres de menús de Vercel y Supabase van como en sus interfaces. |
| D18 carga, vacío y error | No aplica | No hay bloques nuevos que carguen datos. |
| D19 asientos accesibles | No aplica | El plano no cambia. En producción los asientos siguen siendo botones con fila, número y estado. |
| D20 sin desbordamiento a 390 y 1440 px | Cumple | Medido en `/como-esta-hecho` (local). |
| D21 prefers-reduced-motion | No aplica | No se añaden animaciones. |
| D22 CSS propio | Cumple | Tres reglas nuevas en el CSS Module, sin librerías. |
| D23 informe y PLAN.md | Cumple | Este informe. El orquestador marca PLAN.md al aprobar. |
| D24 nada fuera de la carpeta | Cumple | `../AFORO` sin cambios (`git status` limpio). |

## Veredicto

**APROBADO.** Los cambios locales cumplen las notas de t07 y el README cubre lo que pide la tarea.
Producción responde y funciona sin sesión de Vercel, y las sesiones están aisladas aunque `/` salga de la caché.

Sugerencias (no bloquean):

- Producción todavía corresponde al commit de t07. Al subir t08, conviene comprobar en https://aforo-next.vercel.app/como-esta-hecho que el extracto nuevo y los enlaces a GitHub están publicados.
- `esCopiaLiteral` busca cada trozo como subcadena, no por líneas completas: un trozo que empezara a mitad de una línea también pasaría. Con el extracto actual no pasa, porque todos los trozos son líneas enteras.
