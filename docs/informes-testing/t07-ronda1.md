# Informe de testing · t07 · ronda 1

- **Fecha:** 2026-11-26
- **Tarea:** t07 · «Cómo está construido» y pulido
- **Ronda:** 1
- **Veredicto:** APROBADO

## Comprobaciones automáticas

| Comprobación | Resultado |
|---|---|
| `npm.cmd run lint` (`eslint --max-warnings=0`) | ✓ sin errores ni avisos (exit 0) |
| `npx.cmd tsc --noEmit` | ✓ sin errores (exit 0) |
| `npm.cmd test` | ✓ 32 archivos, 393 pruebas pasadas, 0 saltadas (exit 0) |
| `npm.cmd run build` | ✓ compila (exit 0). Rutas: `/` (prerender parcial), `/_not-found`, `/como-esta-hecho` e `/icon.svg` estáticas |

## Comprobaciones con la app en marcha (`next start` y playwright-cli)

1. Respuestas: `/` 200, `/como-esta-hecho` 200, `/no-existe` 404, `/icon.svg` 200.
2. Metadatos: `<html lang="es">`. `/` tiene «AFORO — Reservas y compradores automáticos». `/como-esta-hecho` tiene «Cómo está hecho · AFORO», su propia descripción y Open Graph (`og:locale` es_ES, `og:type` article). La 404 tiene «Página no encontrada · AFORO» y `noindex`. Todas las rutas enlazan `icon.svg`.
3. Desbordamiento: en `/`, `/como-esta-hecho` y la 404, `scrollWidth` es igual a `clientWidth` a 1440×900 y a 390×844, y ningún elemento se sale del ancho fuera de un contenedor con scroll. El extracto SQL (495 px dentro de 312 px) está en una región con `overflow-x: auto`, `tabIndex=0` y nombre accesible. La tabla del script cabe a 390 px. He revisado las capturas a página completa a 1440 px y por bloques a 390 px.
4. Teclado: en `/`, Tab va a «Saltar a los asientos», Intro lleva a `#plano` y el siguiente Tab llega a «Fila A, asiento 1, libre», así que se mantiene lo aprobado en t05. En `/como-esta-hecho`, Tab va a «Saltar al contenido», Intro lleva a `#contenido` y el siguiente Tab llega a «01 · Concurrencia». En la 404, Tab llega a «AFORO, ir a la sala». El foco es visible en todos (contorno sólido de 3 px).
5. `aria-current="page"` está en «La sala» en `/` y en «Cómo está hecho» en su página. En `/` siguen los 60 asientos `<button>`.
6. `prefers-reduced-motion: reduce` emulado: en `/como-esta-hecho` y la 404, ningún elemento tiene transición ni animación de más de 0,01 ms, y `scroll-behavior` pasa a `auto`.
7. La consola del navegador no muestra errores ni avisos en `/` ni en `/como-esta-hecho`.
8. El historial servido muestra 6/8 tareas aprobadas, 9 rondas, 3 aprobadas a la primera y 4 fallos devueltos. Coincide con PLAN.md (2+1+1+2+2+1 rondas) y con los veredictos de los informes: FALLOS (1) en t01, FALLOS (2) en t04 y FALLOS (1) en t05.
9. Error y vacío: `error.tsx` usa la prop `retry`, que es la estable en Next 16.4 según `node_modules/next/dist/docs/.../error.md`. No muestra el error, sólo el botón «Volver a intentar» (lo cubre `estado.test.tsx`). Para el historial hay estado de error (`null`, «No se ha podido leer el historial…») y de vacío («PLAN.md todavía no tiene tareas.»), y los dos tienen prueba. No hay carga en el cliente: los datos se leen al prerenderizar.

## Contenido de la página contra las fuentes

- **Concurrencia:** cuenta el bloqueo, la nueva lectura con `now()` y la decisión en una transacción, igual que en `0001_aforo.sql`. `pg_advisory_xact_lock` con la clave del usuario lo toman las cuatro funciones que escriben (`reservar` en :219, `iniciar_prueba` en :282, `avanzar_prueba` en :344 y `detener_prueba` en :431). La explicación de los compradores coincide con `avanzar_prueba`: un grupo al azar que no cruza de fila y «Sin disponibilidad». Coinciden también el sondeo de 5 s (`INTERVALO_SONDEO_MS = 5000`) y la tabla del script, con los pasos 1–9 de `concurrencia.sql` (asiento 15 = B5). La frase «testing lo ejecutó en t03 y dio CORRECTO» coincide con t03-ronda1.md.
- **Agentes:** los papeles coinciden con CLAUDE.md, `.claude/agents/develop.md` y `.claude/agents/testing.md`: reenvío literal de la lista, límite de 5 rondas, formato del commit, testing sin herramientas de edición y develop que no entrega si `check` falla. Los tres fallos reales coinciden con t01-ronda1 (D12, `.env.example`), t04-ronda1 (D19 por el foco en `body` y D17 por «LIVE SESSION») y t05-ronda1 (D19, salto al campo «Compradores»).
- **Qué queda en el repositorio:** no menciona conversaciones, preguntas, explicaciones al usuario, personas ni para qué es el proyecto. El historial quita las anotaciones entre paréntesis de PLAN.md («necesita al usuario»).
- **Enlaces:** todos los enlaces externos salen de `URL_REPOSITORIO` (`src/lib/repositorio.ts:8`, provisional por decisión del orquestador hasta t08). No hay otra URL en `src/` y lo cubre una prueba. Todas las rutas enlazadas existen y están en git: CLAUDE.md, `.claude/agents/develop.md`, `.claude/agents/testing.md`, DIRECTRICES.md, PLAN.md, `docs/informes-testing/` (t01-ronda1, t04-ronda1 y t05-ronda1), `supabase/migrations/0001_aforo.sql` y `supabase/pruebas/concurrencia.sql`.

## Directrices

| Directriz | Estado | Nota |
|---|---|---|
| D01 lint | Cumple | |
| D02 tipos | Cumple | |
| D03 pruebas | Cumple | 393/393. Sin `.skip`, `.only`, `xit` ni `xdescribe` en `src/`. |
| D04 build | Cumple | |
| D05 pruebas de lógica | Cumple | Hay pruebas de `historial.ts`, `archivos.ts` (incluido el caso de que falte un archivo), `repositorio.ts`, `HistorialTareas`, `Cabecera` (`aria-current`), `error.tsx` (llama a `retry` y oculta el error), `not-found` y la página. `BucleAgentes` es estático. |
| D06 any, ts-ignore, ts-expect-error, eslint-disable | Cumple | Grep en `src/` sin resultados. |
| D07 `console.log` | Cumple | Ningún `console.log`. Los `console.error` siguen sólo en `acciones.ts` y `lib/supabase/proxy.ts` (ya aprobados). Los archivos nuevos no tienen ninguno. |
| D08 clientes de Supabase | Cumple | No se crea ninguno fuera de `src/lib/supabase/`. |
| D09 use client | Cumple | Sólo se añade en `error.tsx`, que Next exige como componente de cliente y que tiene `onClick`. La página, la cabecera y el historial son de servidor. |
| D10 dominio puro | No aplica | `src/lib/dominio/` no cambia. `src/lib/proceso/historial.ts` es puro. |
| D11 claves fuera del código | Cumple | Sin URL de proyecto ni claves en `src/`, `supabase/` ni `next.config.ts`. `git ls-files` sólo incluye `.env.example`. |
| D12 service_role | Cumple | No aparece en `src/` ni `supabase/`. La página habla de «la clave secreta de Supabase» sin nombrarla. |
| D13 RLS | No aplica | Sin cambios de SQL. |
| D14 funciones SQL con bloqueo | No aplica | Sin cambios de SQL. La página lo describe fielmente. |
| D15 validación zod | No aplica | No hay server actions ni route handlers nuevos. |
| D16 migraciones | Cumple | `git status supabase` limpio: 0001 no se ha tocado. |
| D17 español y sin plantilla | Cumple | Todo el texto visible de las tres rutas está en español. Sólo quedan nombres propios técnicos (Next.js, Realtime, server actions) y no hay restos de la plantilla. |
| D18 carga, vacío y error | Cumple | El historial tiene estado de vacío y de error. Hay `error.tsx` sin detalles técnicos y una 404 sin códigos. No hay carga en el cliente (prerender). La sala no cambia. |
| D19 asientos accesibles y foco | Cumple | Siguen los 60 `<button>`. El salto a `#plano` sigue funcionando. El foco es visible en los enlaces y botones nuevos. |
| D20 sin desbordamiento a 390 y 1440 | Cumple | Comprobado en las tres rutas (punto 3). |
| D21 prefers-reduced-motion | Cumple | La regla global de `globals.css` cubre las transiciones nuevas. Comprobado con emulación (punto 6). |
| D22 sin Tailwind ni librerías | Cumple | Sólo CSS Modules propios. No hay dependencias nuevas en `package.json`. |
| D23 informe y PLAN.md | Pendiente del orquestador | Este es el informe. PLAN.md se marca al aprobar. |
| D24 nada fuera de la carpeta | Cumple | El repositorio de `../AFORO` no tiene cambios (`git status` limpio). |

## Criterios de aceptación

1. Ruta `/como-esta-hecho` que explica la concurrencia (bloqueo, nueva lectura con `now()`, una transacción) y el trabajo con tres agentes, con un esquema del bucle y enlaces a los `.md`: **cumple**.
2. Repaso a 390 y 1440 px, estados de vacío y de error, `prefers-reduced-motion`, metadatos e icono: **cumple** (puntos 2, 3, 6 y 9).
3. Aceptación, D17–D22 en todas las rutas: **cumple**.
4. Criterio del proyecto (no menciona conversaciones y los datos de los agentes coinciden con las fuentes): **cumple**.
5. Enlaces desde la constante única y rutas existentes: **cumple**.

## Sugerencias (no bloquean)

- El «Extracto de reservar()» no copia el código tal cual. Entre el bloqueo y la nueva lectura omite la comprobación del límite de diez reservas, sin poner «…», y en el `insert` pone `v_asientos` donde la migración guarda el array ordenado. Convendría marcar las omisiones o copiar las líneas exactas.
- En el fallo de t04 se lee «los botones usan aria-disabled y el foco se queda donde estaba». Según t04-ronda2, «Quitar el asiento X» pasa el foco al siguiente y, cuando la consulta va bien, el foco pasa al aviso. Se podría matizar.
- El historial se congela al compilar. El informe de t07 y la marca en PLAN.md sólo aparecerán en la página después de volver a compilar (por ejemplo, en el despliegue de t08).
