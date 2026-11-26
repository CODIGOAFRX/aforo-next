# Directrices de AFORO

Develop tiene que cumplirlas y testing las comprueba en cada tarea. Cada una se puede verificar con un
comando o leyendo el código. Si una directriz no aplica a una tarea, testing lo indica en su informe.

## Compilación y pruebas

- **D01.** `npm.cmd run lint` termina sin errores ni avisos.
- **D02.** `npx.cmd tsc --noEmit` termina sin errores.
- **D03.** `npm.cmd test` pasa entero y no hay pruebas saltadas (`.skip`, `.only`, `xit`).
- **D04.** `npm.cmd run build` termina sin errores.
- **D05.** Cada función de `src/lib/dominio/` y cada componente con lógica (estado, eventos o cálculos)
  tiene al menos una prueba que falla si se rompe su comportamiento principal.

## Código

- **D06.** Ningún `any`, `@ts-ignore`, `@ts-expect-error` ni `eslint-disable` en `src/`.
- **D07.** Ningún `console.log` en `src/`. `console.error` sólo en manejadores de error del servidor.
- **D08.** Los clientes de Supabase sólo se crean en `src/lib/supabase/`.
- **D09.** `"use client"` sólo en componentes que usan estado, efectos o eventos del navegador.
- **D10.** `src/lib/dominio/` no importa nada de React, de Next ni de Supabase.

## Seguridad y datos

- **D11.** Ninguna clave, token ni URL de proyecto escrita en el código. Se leen de `process.env` y sus
  nombres están en `.env.example`. `git ls-files` no incluye ningún `.env` salvo `.env.example`.
- **D12.** No aparece `service_role` en el repositorio.
- **D13.** Todas las tablas tienen RLS activado y políticas que limitan cada fila a su `auth.uid()`.
  Ninguna política usa `using (true)` para escribir.
- **D14.** Reservar asientos y avanzar compradores se hace en funciones SQL que, en una sola transacción,
  bloquean (`pg_advisory_xact_lock` o `for update`), vuelven a comprobar la disponibilidad con `now()`
  y escriben. El navegador nunca decide si un asiento está libre.
- **D15.** Toda server action o route handler valida su entrada con zod antes de llamar a Supabase, y los
  límites coinciden con los de la función SQL (1–6 asientos, ids 1–60, 1–30 compradores, intervalo 1/2/5).
- **D16.** Las migraciones están en `supabase/migrations/` y no se edita una que ya se haya dado por
  aplicada en PLAN.md: los cambios van en una migración nueva.

## Interfaz

- **D17.** Todo el texto visible está en español de España, sin textos de relleno ni restos de la
  plantilla de Next.js.
- **D18.** Cada pantalla o bloque que carga datos tiene estado de carga, de vacío y de error, y los
  errores se muestran con mensajes comprensibles (nunca códigos HTTP, `[object Object]` ni stacks).
- **D19.** Los asientos son `<button>` con nombre accesible (fila, número y estado). El estado no depende
  sólo del color (también texto, símbolo o patrón) y el foco es visible.
- **D20.** El diseño funciona sin desbordamiento horizontal a 390 px y a 1440 px de ancho.
- **D21.** Las animaciones respetan `prefers-reduced-motion`.
- **D22.** Sin Tailwind ni librerías de componentes: CSS propio siguiendo `../AFORO/docs/design.md`.

## Proceso

- **D23.** Cada tarea deja su informe en `docs/informes-testing/` y PLAN.md actualizado.
- **D24.** No se modifica nada fuera de esta carpeta (en particular, nada de `../AFORO`).
