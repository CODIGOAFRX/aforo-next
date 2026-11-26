# Informe de testing · t01 · ronda 2

- **Fecha:** 2026-11-26
- **Tarea:** t01 · Base del proyecto
- **Ronda:** 2
- **Veredicto:** APROBADO

## Fallo de la ronda 1

1. [D12] `.env.example:2` contenía `service_role`: **corregido**. La línea 2 dice ahora «Sólo la URL y la clave publishable; ninguna otra clave.». `grep -n service_role .env.example` no devuelve nada.

## Comprobaciones automáticas (ejecutadas de nuevo en esta ronda)

| Comprobación | Resultado |
|---|---|
| `npm.cmd run lint` (`eslint --max-warnings=0`) | ✓ sin errores ni avisos (exit 0) |
| `npx.cmd tsc --noEmit` | ✓ sin errores (exit 0) |
| `npm.cmd test` | ✓ 2 archivos, 6 pruebas pasadas, 0 saltadas (exit 0) |
| `npm.cmd run build` | ✓ compila; rutas `/`, `/_not-found` y `/icon.svg` estáticas (exit 0) |
| `npm.cmd run check` | ✓ exit 0 |

Comprobaciones manuales extra:

- `next start` y `curl /`: `<html lang="es">`, `<title>AFORO — Reservas y compradores automáticos</title>`, la descripción en español y el texto «Concierto y compra de demostración».
- Navegador (playwright-cli): a 1440×900, `scrollWidth` = 1440; a 390×844, `scrollWidth` = 390. Sin desbordamiento.

## Directrices

| Directriz | Estado | Nota |
|---|---|---|
| D01 lint | Cumple | |
| D02 tipos | Cumple | |
| D03 pruebas | Cumple | Grep de `.skip`, `.only`, `xit` y `xdescribe` en `src/` sin resultados. |
| D04 build | Cumple | |
| D05 pruebas de dominio y componentes con lógica | No aplica | No hay `src/lib/dominio/` ni componentes con estado. La página tiene 4 pruebas reales y el layout, 2. |
| D06 `any`, `@ts-ignore`, `eslint-disable` | Cumple | Grep en `src/` sin resultados. |
| D07 `console.log` | Cumple | Grep de `console.` en `src/` sin resultados. |
| D08 clientes de Supabase | No aplica | Todavía no hay Supabase. |
| D09 `"use client"` | Cumple | No aparece; la página es de servidor. |
| D10 dominio sin React, Next ni Supabase | No aplica | |
| D11 claves fuera del código | Cumple | Sin URL de proyecto ni claves en `src/` ni en `.env.example`. `git ls-files` no contiene ningún `.env`. `.gitignore` tiene `.env*` y después `!.env.example`. |
| D12 `service_role` | Cumple | No aparece en código, configuración ni archivos de entorno (`src/`, `.env.example`, `package.json`, `next.config.ts`, `vitest.config.mts`, `.gitignore`, `README.md`). Sí aparece en `CLAUDE.md`, `DIRECTRICES.md`, `.claude/agents/testing.md` y `docs/informes-testing/t01-ronda1.md`: por decisión del orquestador, los documentos de proceso que enuncian la regla y los informes de testing no cuentan como incumplimiento, porque nombran la clave para prohibirla, no la usan. |
| D13 RLS | No aplica | |
| D14 funciones SQL con bloqueo | No aplica | |
| D15 validación zod | No aplica | No hay server actions ni route handlers. |
| D16 migraciones | No aplica | |
| D17 texto en español y sin plantilla | Cumple | No quedan Geist, textos de ejemplo ni SVG de la plantilla. `public/` ya no existe y el favicon se ha sustituido por `icon.svg`. |
| D18 carga, vacío y error | No aplica | No se cargan datos. |
| D19 asientos accesibles | No aplica | Todavía no hay plano. Hay foco visible global (`:focus-visible`). |
| D20 sin desbordamiento a 390 y 1440 px | Cumple | Comprobado en el navegador en esta ronda. |
| D21 `prefers-reduced-motion` | Cumple | Bloque en `globals.css`. |
| D22 sin Tailwind ni librerías de componentes | Cumple | CSS propio; ni Tailwind ni librerías de componentes en `package.json`. |
| D23 informe y PLAN.md | Pendiente del orquestador | El informe es este. PLAN.md se marca al aprobar. |
| D24 nada fuera de la carpeta | Cumple | `git -C ../AFORO status` limpio. |

## Criterios de aceptación

1. Vitest, Testing Library y jsdom configurados, con los scripts `test`, `typecheck` (`tsc --noEmit`) y `check` (lint + typecheck + test + build): **cumple** (`vitest.config.mts`, `src/test/setup.ts`, `package.json`).
2. Nada de la plantilla de Next (página, estilos ni textos de ejemplo): **cumple**.
3. `layout.tsx` con `lang="es"`, título y descripción en español, Georgia para titulares, sans para el cuerpo, fondo blanco cálido (`#fafaf7`) y acento oliva apagado (`#536b47`): **cumple**.
4. Página provisional con la cabecera «AFORO», el concierto ficticio («Nocturna») y el aviso «Concierto y compra de demostración»: **cumple**.
5. `.env.example` con `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, y `!.env.example` en `.gitignore`: **cumple**.
6. Aceptación: `npm.cmd run check` pasa, hay pruebas reales de la página y no queda rastro de la plantilla: **cumple**.

## Fallos

Ninguno.
