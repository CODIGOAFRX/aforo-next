# Informe de testing · t04 · ronda 2

- **Fecha:** 2026-11-26
- **Tarea:** t04 · Plano y reservas
- **Ronda:** 2
- **Veredicto:** APROBADO

## Comprobaciones automáticas

| Comprobación | Resultado |
|---|---|
| `npm.cmd run lint` | Correcto (`eslint --max-warnings=0`, sin errores ni avisos) |
| `npx.cmd tsc --noEmit` | Correcto (sin errores) |
| `npm.cmd test` | Correcto: 19 archivos y 225 pruebas pasan |
| `npm.cmd run build` | Correcto: `/` con prerenderizado parcial (◐) |

## Fallos de la ronda 1

| Fallo | Estado | Comprobación |
|---|---|---|
| 1. [D19] [CRITERIO 1] El foco caía en `<body>` | Corregido | «Reservar 5 minutos», «Consultar de nuevo» y «Volver a intentar» usan `aria-disabled` y el manejador no hace nada si están desactivados (`SalaReservas.tsx:89,99,109,119,130`). «Quitar el asiento X» pasa el foco al siguiente de la lista, si no hay al anterior, y si era el único al asiento del plano (`SalaReservas.tsx:108-116`). Si la consulta va bien, el foco pasa al aviso (`tabIndex=-1`). El bloque «SalaReservas · foco» de `SalaReservas.test.tsx` tiene seis pruebas que lo cubren. |
| 2. [D17] «NOCTURNA / LIVE SESSION» | Corregido | `PlanoAsientos.tsx:41` muestra «NOCTURNA / EN DIRECTO». En pantalla se ve igual. |

## Comprobación contra Supabase real (`next start` y playwright-cli, sesión limpia)

1. Sala limpia: 60 `<button>` y el escenario dice «ESCENARIO / NOCTURNA / EN DIRECTO». Tab lleva a «Saltar a los asientos» y luego a A1. Con las flechas se llega a B4 y B5 y con Intro se eligen. El foco visible está activo en todos los pasos (`:focus-visible`).
2. Tab pasa por «Quitar el asiento B4», «Quitar el asiento B5» y llega a «Reservar 5 minutos». Al pulsar Intro, el foco **sigue en el botón** (`aria-disabled="true"` al vaciarse la selección). Aparece el aviso de reserva confirmada, la reserva «B4 · B5» sale VIGENTE con la cuenta atrás en 4:54 y quedan 9 de 10.
3. Mayúsculas+Tab vuelve al plano. B4 sale como «reservado por ti» y, al pulsar Intro, se ve el aviso «Ese asiento ya es tuyo: lo tienes en «Tus reservas».». El foco sigue en B4.
4. Quitar con teclado: con C1 y C2 elegidos, al pulsar «Quitar el asiento C1» el foco pasa a «Quitar el asiento C2». Al pulsar este, el foco pasa al asiento C2 del plano, que queda como única parada de Tab (`tabindex=0`).
5. Ocupado, con dos pestañas de la misma sesión: con D1 elegido en una, se reserva D1 en la otra. En la primera, al pulsar «Reservar» con Intro sale «Alguno de los asientos ya está ocupado.». D1 pasa a «reservado por ti», sale de la selección y quedan 7 de 10. El foco sigue en «Reservar».
6. Sin red (`network-state-set offline`): al reservar D2 sale «No ha llegado la respuesta del servidor…» y el foco sigue en «Reservar». Tab llega a «Consultar de nuevo». Si se pulsa sin red, sale «No hay conexión con AFORO…» y el foco se queda en el botón. Con la red de vuelta, sale «Plano actualizado con los datos del servidor.» y el foco pasa al aviso, con un contorno de 3 px. D2 sigue elegido. No aparecen códigos ni textos técnicos.
7. Límite de 6: con seis asientos elegidos, al pulsar el séptimo sale «Puedes elegir hasta seis asientos por reserva.» y el asiento sigue libre.
8. La nota de develop sobre Tab: al pulsar Tab desde «Reservar» o desde el aviso, `activeElement` es `BODY`. Es porque son los últimos elementos enfocables del documento y el foco pasa a la interfaz del navegador. Al pulsar Tab otra vez vuelve a «Saltar a los asientos», y con Mayúsculas+Tab a «Reservar». Es lo normal en un navegador y no cuenta como foco perdido.
9. No hay desbordamiento horizontal: `scrollWidth` es igual a `clientWidth` a 1440, 390 y 320 px. En la consola sólo hay los dos `ERR_INTERNET_DISCONNECTED`, que provoca la simulación sin red.

Nota: dos contextos de navegador distintos son dos sesiones anónimas y, según PLAN.md, cada una tiene su propia sala. Por eso, el que los dos tengan C5 reservado no es una doble reserva.

## Directrices

| Directriz | Estado | Detalle |
|---|---|---|
| D01 lint | Cumple | Sin errores ni avisos. |
| D02 tipos | Cumple | `tsc --noEmit` sin errores. |
| D03 pruebas | Cumple | 225/225. No hay `.skip`, `.only`, `xit` ni `xdescribe` en `src/`. |
| D04 build | Cumple | Compila. |
| D05 pruebas por función y componente | Cumple | Se mantienen las de la ronda 1. Las seis pruebas nuevas de foco fallan si se vuelve a usar `disabled` o si se quita el enfoque pendiente. |
| D06 any / ts-ignore / eslint-disable | Cumple | No aparece ninguno en `src/`. |
| D07 console | Cumple | Sólo hay `console.error` en los `catch` de las server actions (`src/app/acciones.ts:16,28`) y en el proxy (t03). |
| D08 clientes Supabase | Cumple | Sólo se crean en `src/lib/supabase/`. |
| D09 "use client" | Cumple | Sólo en `PlanoAsientos.tsx` y `SalaReservas.tsx`. |
| D10 dominio puro | Cumple | `src/lib/dominio/` no importa React, Next ni Supabase. El cambio en `tipos.ts` sólo añade dos mensajes. |
| D11 claves | Cumple | No hay URL ni claves en el código. Sólo `.env.example` está en git. |
| D12 service_role | Cumple | No aparece en `src/` ni en `supabase/`. |
| D13 RLS | No aplica | Esta tarea no toca el SQL. |
| D14 decide la SQL | Cumple | El rechazo por ocupado lo da la rpc `reservar` (punto 5). |
| D15 zod | Cumple | Igual que en la ronda 1: `reservarAsientos` valida con `esquemaAsientos` antes de llamar a Supabase. |
| D16 migraciones | No aplica | No hay cambios en `supabase/`. |
| D17 español | Cumple | El escenario dice «NOCTURNA / EN DIRECTO». Los mensajes nuevos («Plano cargado…», «Plano actualizado…») están en español. No queda ningún texto en inglés. |
| D18 carga, vacío y error | Cumple | Carga con Suspense, «Todavía no has reservado» y errores en español con «Volver a intentar» y «Consultar de nuevo». |
| D19 asientos accesibles y foco visible | Cumple | `<button>` con fila, número y estado, y un símbolo además del color. El foco ya no se pierde (puntos 2 a 6) y es visible en los botones y en el aviso. |
| D20 sin desbordamiento | Cumple | 1440, 390 y 320 px. |
| D21 reduced-motion | Cumple | Las transiciones se anulan con la regla global de `globals.css`. |
| D22 sin Tailwind | Cumple | CSS Modules propios. Los estilos de desactivado pasan a `[aria-disabled="true"]`. |
| D23 informe y PLAN | No aplica | Lo cierra el orquestador al aprobar. |
| D24 nada fuera | Cumple | `../AFORO` no tiene cambios. |

## Criterios de aceptación

| Criterio | Estado |
|---|---|
| Plano de 60 asientos, escenario arriba, filas A–F, accesible por teclado | Cumple (puntos 1 a 6). |
| Selección de 1 a 6, «Reservar», 5 minutos con cuenta atrás que usa la hora del servidor | Cumple (puntos 2 y 7). La prueba de `SalaReservas` pone el reloj del navegador desajustado. |
| «Tus reservas» con vigente o caducada y reservas manuales restantes | Cumple. |
| Mensajes para ocupado, límite y error de red | Cumple (puntos 3, 5, 6 y 7, y las pruebas del límite de 10). |
| Aceptación: reservar, ver ocupado, reintentar y ver el aviso; pruebas de selección, límite de 6 y errores | Cumple. |

## Veredicto

APROBADO.

## Sugerencias (no bloquean)

- Mientras se envía, los botones «Quitar el asiento X» no hacen nada pero tampoco lo indican (`aria-disabled`), así que parecen activos.
- El aviso que recibe el foco está dentro de la región `role="status"`, así que algunos lectores de pantalla pueden leerlo dos veces.
- Siguen en pie las dos sugerencias de la ronda 1: las comillas anidadas de `MENSAJES.asientoTuyo` y que el desfase del reloj se toma al hidratar.
