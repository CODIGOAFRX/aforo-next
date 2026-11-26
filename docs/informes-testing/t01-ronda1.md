# Informe de testing · t01 · ronda 1

- **Fecha:** 2026-11-26
- **Tarea:** t01 · Base del proyecto
- **Ronda:** 1
- **Veredicto:** FALLOS (1)

## Comprobaciones automáticas

| Comprobación | Resultado |
|---|---|
| `npm.cmd run lint` (`eslint --max-warnings=0`) | ✓ sin errores ni avisos (exit 0) |
| `npx.cmd tsc --noEmit` | ✓ sin errores (exit 0) |
| `npm.cmd test` | ✓ 2 archivos, 6 pruebas pasadas, 0 saltadas (exit 0) |
| `npm.cmd run build` | ✓ compila; rutas `/`, `/_not-found`, `/icon.svg` estáticas (exit 0) |
| `npm.cmd run check` | ✓ exit 0 |

Comprobaciones manuales extra:

- `next start` y `curl /`: `<html lang="es">`, `<title>AFORO — Reservas y compradores automáticos</title>` y la descripción en español.
- Navegador (playwright-cli): a 1440 px, `scrollWidth` = 1440; a 390 px, `scrollWidth` = 390. Sin desbordamiento.
  El h1 sale en `Georgia, "Times New Roman", serif`, el body en `Arial, Helvetica, sans-serif` y el fondo en `rgb(250, 250, 247)`.

## Directrices

| Directriz | Estado | Nota |
|---|---|---|
| D01 lint | Cumple | |
| D02 tipos | Cumple | |
| D03 pruebas | Cumple | Grep de `.skip`, `.only`, `xit` y `xdescribe` en `src/` sin resultados. |
| D04 build | Cumple | |
| D05 pruebas de dominio y componentes con lógica | No aplica | No hay `src/lib/dominio/` ni componentes con estado. Aun así, la página tiene 4 pruebas reales y el layout 2. |
| D06 `any`, `@ts-ignore`, `eslint-disable` | Cumple | Grep en `src/` sin resultados. |
| D07 `console.log` | Cumple | Grep de `console.` en `src/` sin resultados. |
| D08 clientes de Supabase | No aplica | Todavía no hay Supabase. |
| D09 `"use client"` | Cumple | No aparece; la página es de servidor. |
| D10 dominio sin React, Next ni Supabase | No aplica | |
| D11 claves fuera del código | Cumple | Sin URL de proyecto ni claves en `src/`. `git ls-files` no contiene ningún `.env`. `.gitignore` tiene `.env*` y luego `!.env.example`. |
| D12 `service_role` | **No cumple** | `.env.example:2`, archivo nuevo de esta tarea, contiene la cadena `service_role`. |
| D13 RLS | No aplica | |
| D14 funciones SQL con bloqueo | No aplica | |
| D15 validación zod | No aplica | No hay server actions ni route handlers. |
| D16 migraciones | No aplica | |
| D17 texto en español y sin plantilla | Cumple | No quedan Geist, textos de ejemplo ni SVG de la plantilla. `public/` está vacío y el favicon se ha sustituido por `icon.svg`. |
| D18 carga, vacío y error | No aplica | No se cargan datos. |
| D19 asientos accesibles | No aplica | Todavía no hay plano. Sí hay foco visible global (`:focus-visible`). |
| D20 sin desbordamiento a 390 y 1440 px | Cumple | Comprobado en el navegador. |
| D21 `prefers-reduced-motion` | Cumple | Bloque en `globals.css`. |
| D22 sin Tailwind ni librerías de componentes | Cumple | CSS propio, con los colores y las fuentes de `../AFORO/docs/design.md`. |
| D23 informe y PLAN.md | Pendiente del orquestador | El informe es este. PLAN.md se marca al aprobar. |
| D24 nada fuera de la carpeta | Cumple | `git -C ../AFORO status` limpio. |

## Criterios de aceptación

1. Vitest, Testing Library y jsdom configurados, con los scripts `test`, `typecheck` y `check`: **cumple**. Están en `vitest.config.mts`, `src/test/setup.ts` y `package.json`.
2. Nada de la plantilla de Next: **cumple**.
3. `layout.tsx` con `lang="es"`, título y descripción en español, Georgia y sans, fondo cálido y acento oliva: **cumple**. El fondo es `#fafaf7` y el oliva, `#536b47`.
4. Página provisional con «AFORO», el concierto ficticio («Nocturna») y el aviso «Concierto y compra de demostración»: **cumple**.
5. `.env.example` con las dos variables y `!.env.example` en `.gitignore`: **cumple**, aunque el comentario de `.env.example` incumple D12.
6. Aceptación (`check` pasa, hay una prueba real de la página y no queda plantilla): **cumple**.

## Fallos

1. [D12] `.env.example:2`. El comentario dice «nunca la service_role», así que la cadena `service_role` aparece en un archivo de esta tarea que se va a subir.
   Reproducir: `grep -n service_role .env.example`.
   Esperado: que no aparezca la cadena. Por ejemplo: «Sólo la URL y la clave publishable; ninguna otra clave».

## Sugerencias (no bloquean)

- `CLAUDE.md`, `DIRECTRICES.md` y `.claude/agents/testing.md` también contienen `service_role`, pero son del commit anterior y no de esta tarea. Conviene que el orquestador decida si D12 excluye esos documentos de proceso.
