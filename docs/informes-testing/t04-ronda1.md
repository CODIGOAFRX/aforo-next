# Informe de testing · t04 · ronda 1

- **Fecha:** 2026-11-26
- **Tarea:** t04 · Plano y reservas
- **Ronda:** 1
- **Veredicto:** FALLOS (2)

## Comprobaciones automáticas

| Comprobación | Resultado |
|---|---|
| `npm.cmd run lint` | Correcto (`eslint --max-warnings=0`, sin errores ni avisos) |
| `npx.cmd tsc --noEmit` | Correcto (sin errores) |
| `npm.cmd test` | Correcto: 19 archivos y 219 pruebas pasan |
| `npm.cmd run build` | Correcto: `/` con prerenderizado parcial (◐) y la sala por streaming |

## Comprobación contra Supabase real (`next start` y playwright-cli, sesión limpia)

1. Plano: escenario arriba, filas A–F, 60 `<button>` con nombre «Fila X, asiento N, estado». Una sola parada de Tab (A1); las flechas y Fin mueven el foco; Intro y espacio eligen. Foco visible (contorno oliva).
2. Con el teclado: B4 y B5 elegidos y reservados. Aviso «Reserva confirmada: B4 · B5…». Los asientos pasan a «reservado por ti» con ✓; «Tus reservas» muestra VIGENTE con cuenta atrás (4:55) y «Te quedan 9 de 10».
3. Intentar elegir B4 otra vez: aviso «Ese asiento ya es tuyo: lo tienes en «Tus reservas».» y la selección no cambia.
4. Dos pestañas: C1 reservado en una y, en la otra (con el plano sin actualizar), al reservar C1 sale «Alguno de los asientos ya está ocupado.». El plano se recarga, C1 sale de la selección y el contador queda en 8 de 10.
5. Sin red (`network-state-set offline`): sale «No ha llegado la respuesta del servidor…» con «Consultar de nuevo». Al reintentar sin red sale «No hay conexión con AFORO…»; con red, el aviso se va. No aparecen códigos ni textos técnicos.
6. Sin desbordamiento horizontal: `scrollWidth` es igual a `clientWidth` a 1440, 390 y 320 px. Sin errores en la consola tras recargar.
7. **Foco perdido:** después de pulsar «Reservar 5 minutos» con Intro, `document.activeElement` es `<body>`, y lo mismo después de pulsar «Quitar el asiento D3». Desde ahí, Tab no lleva a ningún control de la página: `activeElement` sigue siendo `<body>`.

## Directrices

| Directriz | Estado | Detalle |
|---|---|---|
| D01 lint | Cumple | Sin errores ni avisos. |
| D02 tipos | Cumple | `tsc --noEmit` sin errores. |
| D03 pruebas | Cumple | 219/219. No hay `.skip`, `.only`, `xit` ni `xdescribe` en `src/`. |
| D04 build | Cumple | Compila. |
| D05 pruebas por función y componente | Cumple | Tienen prueba alternarAsiento, depurarSeleccion, asientoVecino, esTeclaPlano, describirAsiento, segundosRestantes, formatearCuentaAtras y desfaseReloj, además de PlanoAsientos, SalaReservas, TusReservas, SalaServidor, useRelojServidor y las acciones. Cubren la selección, el límite de 6, el de 10, el aviso de ocupado y los errores de red. |
| D06 any / ts-ignore / eslint-disable | Cumple | No aparece ninguno en `src/`. |
| D07 console | Cumple | Sólo hay `console.error` en los `catch` de las server actions (`src/app/acciones.ts:16,28`) y en el proxy (t03). |
| D08 clientes Supabase | Cumple | Sólo se crean en `src/lib/supabase/`. |
| D09 "use client" | Cumple | Sólo en `PlanoAsientos.tsx` y `SalaReservas.tsx`, que tienen estado y eventos. |
| D10 dominio puro | Cumple | `src/lib/dominio/` no importa React, Next ni Supabase. |
| D11 claves | Cumple | No hay URL ni claves en el código. Sólo `.env.example` está en git. |
| D12 service_role | Cumple | No aparece en `src/` ni en `supabase/`. Sólo está en los documentos de proceso ya admitidos. |
| D13 RLS | No aplica | Esta tarea no toca el SQL. |
| D14 decide la SQL | Cumple | `reservarAsientos` llama a la rpc `reservar`. El navegador sólo prepara la selección y pinta lo que responde el servidor (comprobado en el punto 4). |
| D15 zod | Cumple | `reservarAsientos` valida con `esquemaAsientos` (1–6, ids 1–60, distintos) antes de crear el cliente. `consultarSala` no recibe entrada. |
| D16 migraciones | No aplica | No hay cambios en `supabase/`. |
| D17 español | **No cumple** | `src/components/sala/PlanoAsientos.tsx:41`: el escenario muestra «NOCTURNA / LIVE SESSION», que está en inglés y se ve en pantalla (el `aria-hidden` no lo oculta a la vista). |
| D18 carga, vacío y error | Cumple | Suspense con «Preparando tu sesión…», «Todavía no has reservado» y error con «Volver a intentar». Los mensajes están en español y sin códigos. |
| D19 asientos accesibles y foco visible | **No cumple** | Los asientos cumplen (`<button>`, nombre con fila, número y estado, y un símbolo además del color). Pero el foco se pierde: «Reservar 5 minutos» se desactiva con `disabled` mientras envía (`SalaReservas.tsx:186`), y los botones «Quitar el asiento…» (`SalaReservas.tsx:171-178`) y «Consultar de nuevo» desaparecen al usarse. El foco cae en `<body>` y no queda ningún foco visible. |
| D20 sin desbordamiento | Cumple | 1440, 390 y 320 px sin desbordamiento horizontal. |
| D21 reduced-motion | Cumple | Las transiciones de `sala.module.css` se anulan con la regla global de `globals.css:89-100`. |
| D22 sin Tailwind | Cumple | CSS Modules propios, sin Tailwind ni librerías de componentes. |
| D23 informe y PLAN | No aplica | Lo cierra el orquestador al aprobar. |
| D24 nada fuera | Cumple | `../AFORO` no tiene cambios (`git status` vacío). |

## Criterios de aceptación

| Criterio | Estado |
|---|---|
| Plano de 60 asientos, escenario arriba, filas A–F, accesible por teclado | **No cumple del todo.** El plano se recorre bien, pero al reservar o quitar asientos el foco se pierde (fallo 1). |
| Selección de 1 a 6, «Reservar», 5 minutos con cuenta atrás que usa la hora del servidor | Cumple. La cuenta atrás parte de `sala.ahora` más el desfase; lo prueban SalaReservas y useRelojServidor con el reloj del navegador desajustado. |
| «Tus reservas» con vigente o caducada y reservas manuales restantes | Cumple. |
| Mensajes para ocupado, límite y error de red | Cumple (puntos 3, 4 y 5, y las pruebas). |
| Aceptación: reservar, ver ocupado, reintentar y ver el aviso; pruebas de selección, límite de 6 y errores | Cumple. |

## Fallos

1. [D19] [CRITERIO 1] `src/components/sala/SalaReservas.tsx:186` (y `:171-178`, `:217-224`): al pulsar «Reservar 5 minutos» con el teclado, el botón pasa a `disabled` y, al terminar, la selección vacía lo deja desactivado. El foco cae en `<body>`. Lo mismo ocurre al pulsar «Quitar el asiento X», que se desmonta, y «Consultar de nuevo», que desaparece si la consulta va bien. Después, Tab no devuelve el foco a la página.
   - Reproducir: elegir B4 con Intro, ir con Tab a «Reservar 5 minutos», pulsar Intro y evaluar `document.activeElement`: es `BODY`.
   - Esperado: el foco nunca se pierde. Por ejemplo, devolverlo a un sitio lógico (el asiento activo del plano o el aviso) o no desactivar con `disabled` el botón que tiene el foco. Debe haber una prueba que lo cubra.
2. [D17] `src/components/sala/PlanoAsientos.tsx:41`: el texto visible «NOCTURNA / LIVE SESSION» está en inglés.
   - Reproducir: abrir `/` y mirar el bloque del escenario.
   - Esperado: un texto en español de España (p. ej. «NOCTURNA / EN DIRECTO»).

## Sugerencias (no bloquean)

- `MENSAJES.asientoTuyo` pone comillas latinas dentro de otras («…«Tus reservas».»). En español, las de segundo nivel son las inglesas: «…“Tus reservas”.».
- La cuenta atrás toma el desfase al hidratar, no al leer la sala en el servidor, así que el tiempo que tarda en llegar la página se cuenta de más (unos pocos segundos).
