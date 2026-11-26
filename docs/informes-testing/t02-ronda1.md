# Informe de testing · t02 · ronda 1

- **Fecha:** 2026-11-26
- **Tarea:** t02 · Reglas puras del dominio
- **Ronda:** 1
- **Veredicto:** APROBADO

Archivos de la tarea (`git status --untracked-files=all`): `src/lib/dominio/` con `tipos.ts`, `asientos.ts`,
`seleccion.ts`, `plano.ts`, `grupos.ts`, `index.ts` y las pruebas `asientos.test.ts`, `seleccion.test.ts`,
`plano.test.ts` y `grupos.test.ts`. No hay más cambios.

## Comprobaciones automáticas

| Comprobación | Resultado |
|---|---|
| `npm.cmd run lint` (`eslint --max-warnings=0`) | ✓ sin errores ni avisos (exit 0) |
| `npx.cmd tsc --noEmit` | ✓ sin errores (exit 0) |
| `npm.cmd test` | ✓ 6 archivos, 97 pruebas pasadas, 0 saltadas (exit 0) |
| `npm.cmd run build` | ✓ compila; rutas `/`, `/_not-found` y `/icon.svg` estáticas (exit 0) |

## Equivalencia con `../AFORO/cloudflare/src/domain.js`

Leído (sólo lectura) y comparado con una prueba diferencial propia del revisor, ejecutada con Vitest desde
el directorio temporal de la sesión (fuera del repo, no queda en el proyecto). Importa `domain.js` y
`src/lib/dominio/index.ts` a la vez:

| Caso | Comparación | Diferencias |
|---|---|---|
| 30.000 selecciones aleatorias (0–8 ids, ids de -1 a 62, decimales, repetidos) sobre salas aleatorias con reservas que caducan de -2 a +2 ms respecto a la hora dada | `evaluarReserva` frente a `reserve` (resultado y mensaje, mismo orden: selección → límite de 10 → ocupado) | 0 |
| Las mismas 30.000 salas | `calcularPlano` frente a `snapshot().inventory.seats` (id, fila, número y libre/ocupado), `resumenSala` frente a `snapshot().counts`, `estadoReserva` frente a `holdView().state` | 0 |
| 2.000 semillas × 30 compradores, grupos aleatorio/1/2, con salas preocupadas al azar | `elegirGrupo(gruposLibres(tamanoGrupo(...)))` frente a `advance` con el mismo generador | 0 |
| Los tres casos fijos de `grupos.test.ts` | Recalculados con `advance`: salen `[[6],[15,16],[2,3]]`, `[[21,22],[38,39],[54,55]]` y `[[15],[18],[23]]`, iguales a los de la prueba | 0 |
| 343 configuraciones (compradores, intervalo y grupo, con 0, 31, decimales, NaN, etc.) | `validarConfiguracionPrueba` frente a la validación de `start` | 0 |

Revisión a mano: la condición de vigencia es `expira_en > ahora` (igual que `h.until > now`); el filtro de
fila de `gruposLibres` es el mismo que el de `advance` (`(id - 1) % 10 + tamaño > 10`); los mensajes de
`MENSAJES` son literales de `domain.js`; el límite manual cuenta también las reservas caducadas, como
`room.manual`.

## Cobertura de los límites de la aceptación

| Límite | Prueba |
|---|---|
| 0 asientos | `seleccion.test.ts:25` «rechaza una selección vacía (0 asientos)» |
| 1 asiento | `seleccion.test.ts:29` «acepta 1 asiento» |
| 6 asientos | `seleccion.test.ts:33` «acepta 6 asientos» |
| 7 asientos | `seleccion.test.ts:37` «rechaza 7 asientos» (ids distintos y válidos, aísla la longitud) |
| ids 0 y 61 | `seleccion.test.ts:41`; también `asientos.test.ts:9`, `:26`, `:69` |
| ids 1 y 60 | `seleccion.test.ts:47`; también `asientos.test.ts:5`, `:15`, `:63` |
| Repetidos | `seleccion.test.ts:53`; `grupos.test.ts:31` |
| Grupos que cruzarían de fila | `grupos.test.ts:23` (`[10,11]`, `[9,10,11]`, `[20,21]`) y `grupos.test.ts:45` |
| Reservas justo en el instante de caducar | `plano.test.ts:37`, `:61`, `:102`, `:131`; `seleccion.test.ts:101` (1 ms antes) y `:106` (instante exacto) |

## Directrices

| Directriz | Estado | Nota |
|---|---|---|
| D01 lint | Cumple | |
| D02 tipos | Cumple | |
| D03 pruebas | Cumple | Grep de `.skip`, `.only` y `xit` en `src/` sin resultados. |
| D05 cada función del dominio con prueba | Cumple | Las 18 funciones exportadas (`esIdAsiento`, `posicionDeAsiento`, `idDeAsiento`, `etiquetaAsiento`, `validarSeleccion`, `reservasManualesRestantes`, `evaluarReserva`, `validarConfiguracionPrueba`, `reservaVigente`, `estadoReserva`, `reservasVigentes`, `asientosOcupados`, `calcularPlano`, `resumenSala`, `esGrupoContiguo`, `gruposLibres`, `tamanoGrupo`, `elegirGrupo`) tienen pruebas con resultados concretos que fallarían si cambia su comportamiento. |
| D04 build | Cumple | |
| D06 `any`, `@ts-ignore`, `eslint-disable` | Cumple | Grep en `src/` sin resultados. |
| D07 `console.log` | Cumple | Grep de `console.` en `src/` sin resultados. |
| D08 clientes de Supabase | No aplica | No hay Supabase todavía. |
| D09 `"use client"` | No aplica | La tarea no añade componentes. |
| D10 dominio sin React, Next ni Supabase | Cumple | `src/lib/dominio/` sólo importa sus propios módulos y `vitest` en las pruebas. |
| D11 claves fuera del código | Cumple | Sin URL, claves ni `process.env` en `src/lib/`. `git ls-files` sólo incluye `.env.example`. |
| D12 `service_role` | Cumple | No aparece en `src/`. Sigue sólo en los documentos de proceso que enuncian la regla, ya admitidos en t01. |
| D13 RLS | No aplica | |
| D14 funciones SQL con bloqueo | No aplica | `evaluarReserva` documenta que sólo sirve para avisar y que decide la función SQL. |
| D15 validación zod | No aplica | No hay server actions ni route handlers. |
| D16 migraciones | No aplica | |
| D17 texto en español | Cumple | Comentarios, nombres y mensajes en español de España. |
| D18 carga, vacío y error | No aplica | No hay interfaz. |
| D19 asientos accesibles | No aplica | |
| D20 sin desbordamiento | No aplica | Sin cambios de interfaz. |
| D21 `prefers-reduced-motion` | No aplica | |
| D22 sin Tailwind ni librerías | Cumple | `package.json` sin cambios. |
| D23 informe y PLAN.md | Pendiente del orquestador | El informe es este; PLAN.md se marca al aprobar. |
| D24 nada fuera de la carpeta | Cumple | `git -C ../AFORO status --porcelain` vacío. |

## Criterios de aceptación

1. Tipos `Asiento`, `Reserva`, `Prueba` e `Intento`, conversión id ↔ fila/número, validación de la selección,
   grupos contiguos sin cruzar fila y cálculo del plano libre/ocupado/tuyo a partir de las reservas
   vigentes y una hora dada: **cumple** (`tipos.ts`, `asientos.ts`, `seleccion.ts`, `grupos.ts`, `plano.ts`).
2. Mismos resultados que `domain.js` en los casos equivalentes: **cumple** (prueba diferencial sin
   diferencias, arriba).
3. Pruebas de los límites (0, 1, 6, 7 asientos; ids 0, 1, 60, 61; repetidos; cruce de fila; instante de
   caducar): **cumple** (tabla de cobertura).

## Fallos

Ninguno.

## Sugerencias (no bloquean)

- `reservasManualesRestantes` y `evaluarReserva` cuentan el límite de 10 sobre la lista que reciben. Si en
  t03 o después la consulta trae sólo las vigentes o las últimas N (como `snapshot`, que corta en 30), el
  aviso del límite saldría mal. Conviene pasarles todas las reservas manuales de la sesión o el contador.
