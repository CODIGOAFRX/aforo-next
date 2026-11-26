# Informe de testing · t05 · ronda 2

- **Fecha:** 2026-11-26
- **Tarea:** t05 · Compradores automáticos
- **Ronda:** 2
- **Veredicto:** APROBADO

## Comprobaciones automáticas

| Comprobación | Resultado |
|---|---|
| `npm.cmd run lint` | Correcto (`eslint --max-warnings=0`, sin errores ni avisos) |
| `npx.cmd tsc --noEmit` | Correcto (sin errores) |
| `npm.cmd test` | Correcto: 22 archivos y 311 pruebas pasan |
| `npm.cmd run build` | Correcto: `/` con prerenderizado parcial (◐) |

## Fallo de la ronda 1: «Saltar a los asientos»

El enlace apunta ahora a `#plano` (`src/app/page.tsx:11`). Ese id lo lleva el recuadro del plano
(`SalaReservas.tsx:328`). Mientras el plano no está, lo llevan el aviso de carga (`SalaServidor.tsx:36`) y
el de error (`SalaReservas.tsx:290`). El id se define en `src/components/sala/destino.ts`.

Comprobación contra Supabase real, con `next start` y playwright-cli en contextos limpios:

1. A 1440×900, desde el principio de la página: Tab lleva a «Saltar a los asientos» e Intro cambia la dirección a `#plano`. El siguiente Tab llega a **«Fila A, asiento 1, libre»**. Flecha derecha lleva a A2 y flecha abajo a B2: las flechas mueven por el plano y ya no cambian el número de compradores.
2. A 390×844 pasa lo mismo: el plano queda a 25 px del borde superior (`scroll-margin-top`) y el siguiente Tab va a A1. Se han revisado las capturas a 390 y a 1440 px.
3. En el DOM ya montado sólo hay un `#plano`. En el HTML servido salen el aviso de carga (un párrafo con `id="plano"` y `role="status"`) y el plano que llega por streaming. React sustituye el primero por el segundo y al final sólo queda uno.
4. Hay pruebas que lo protegen. `SalaReservas.test.tsx:566` comprueba que el destino contiene el plano, que el panel de compradores queda antes y que el siguiente enfocable es A1. `:582` comprueba que el aviso de error lleva el id. `page.test.tsx` comprueba el `href` y `SalaServidor.test.tsx:63`, el aviso de carga.

## Criterios de t05, comprobados de nuevo contra Supabase real

**Sesión A: aceptación (30 compradores, uno cada segundo, dos juntos)**

5. Sin pruebas anteriores, los controles parten de 30 compradores, uno cada 2 segundos y grupos aleatorios. Hay 5/5 pruebas.
6. Se lanzan los compradores y aparece «Prueba lanzada: 30 compradores, uno cada segundo.» con «● En curso».
7. Con 21 compradores atendidos se recarga la página. Vuelve «En curso» con la actividad de los 21. Los controles enseñan 30, «Uno cada segundo» y «Dos juntos», bloqueados, y «Detener» está activo.
8. Al terminar se ve «✓ Terminada» y el aviso «Prueba terminada: 23 compradores reservaron y 7 se quedaron sin disponibilidad. Asientos ocupados: 46 de 60.». Los compradores 24 a 30 aparecen como «Sin disponibilidad».
9. **Sin solapes:** los 23 grupos son 46 asientos distintos, todos parejas contiguas de la misma fila.
10. **Sin parejas libres:** quedan libres A1, A4, A7, A10, B1, B6, C5, C8, D3, D10, E1, E6, F1 y F8. Ninguno tiene al lado otro libre de la misma fila. Las 14 libres y las 46 ocupadas suman 60.
11. **«Tus reservas»:** «0 vigentes · Te quedan 10 de 10». Contadores: ocupados 46/60, totales 23, tuyas 0, automáticas 23 y pruebas restantes 4/5.
12. Al recargar con la prueba terminada, los controles parten de su configuración (30, uno cada segundo, dos juntos) y se pueden cambiar. Con 7, «Uno cada 5 segundos» y «Un asiento» el botón pasa a «Lanzar 7 compradores».

**Sesión A: 5 minutos sin red (sugerencia de la ronda 1)**

13. Se lanzan 30 compradores, uno cada 5 segundos y de uno en uno, y se corta la red a los 7 s. Aparece «Se ha perdido la conexión con los compradores automáticos. Volvemos a intentarlo en unos segundos…».
14. Pasados los 5 minutos, el aviso cambia a «La prueba ha cumplido sus cinco minutos sin conexión con AFORO. Recarga la página para ver cómo ha terminado.». Se ve «Ⅱ Detenida», «Lanzar» vuelve a estar activo y «Detener» queda con `aria-disabled`. En 12 s más no sale ninguna petición POST: siguen 132.
15. Con la red de vuelta, al recargar, el servidor la da por «Detenida» con «2 / 30 compradores atendidos» (D3 y E1). Quedan 3/5 pruebas y los controles enseñan 30, 5 s y un asiento.

**Otros**

16. No hay desbordamiento horizontal: `scrollWidth` es igual a `clientWidth` a 390 (390/390) y a 1440 px (1440/1440).
17. La consola del navegador no muestra errores ni avisos, aparte de los `ERR_INTERNET_DISCONNECTED` que provoca la simulación sin red.

## Directrices

| Directriz | Estado | Detalle |
|---|---|---|
| D01 lint | Cumple | Sin errores ni avisos. |
| D02 tipos | Cumple | Sin errores. |
| D03 pruebas | Cumple | 311/311. No hay `.skip`, `.only`, `xit` ni `xdescribe` en `src/`. |
| D04 build | Cumple | Compila. |
| D05 pruebas por función y componente | Cumple | Lo nuevo de esta ronda tiene pruebas. El destino del salto, en el punto 4. El aviso de los 5 minutos sin red, con la comprobación de que no hay más llamadas, en `SalaReservas.test.tsx`. La configuración de partida, tanto la de la última prueba como la de por defecto, en `PanelCompradores.test.tsx:41` y `:142`. `destino.ts` sólo exporta una constante. Lo demás, como en la ronda 1. |
| D06 any / ts-ignore / eslint-disable | Cumple | No aparece ninguno en `src/`. |
| D07 console | Cumple | Sólo hay `console.error` en los `catch` de `src/app/acciones.ts` y en `src/lib/supabase/proxy.ts`, que ya estaba aprobado. |
| D08 clientes Supabase | Cumple | Sólo se crean en `src/lib/supabase/`. |
| D09 use client | Cumple | Sólo lo llevan `PanelCompradores.tsx`, `PlanoAsientos.tsx` y `SalaReservas.tsx`. |
| D10 dominio puro | Cumple | `src/lib/dominio/` sólo importa de sí mismo, y de `vitest` en las pruebas. |
| D11 claves | Cumple | No hay claves ni URL en el código. De los `.env`, sólo `.env.example` está en git. |
| D12 service_role | Cumple | No aparece en `src/` ni en `supabase/`. |
| D13 RLS | No aplica | No hay cambios de SQL. |
| D14 decide la SQL | Cumple | El navegador sólo llama a `avanzar_prueba`. El grupo y el límite de 5 minutos los decide el servidor (puntos 9, 10 y 15). |
| D15 zod | Cumple | Sin cambios desde la ronda 1. |
| D16 migraciones | No aplica | No hay cambios en `supabase/`. |
| D17 español | Cumple | Los textos nuevos (`pruebaSinConexion` y los comentarios) están en español de España. |
| D18 carga, vacío y error | Cumple | El aviso de los 5 minutos sin red se entiende y dice qué hacer (punto 14). Los demás estados, como en la ronda 1. |
| D19 asientos accesibles y foco visible | Cumple | Después del salto, el siguiente Tab llega al plano y las flechas se mueven por él (puntos 1 y 2). Los asientos siguen siendo botones con fila, número y estado. |
| D20 sin desbordamiento | Cumple | Punto 16. |
| D21 reduced-motion | Cumple | Esta ronda sólo añade `scroll-margin-top`, sin animación. Lo demás, como en la ronda 1. |
| D22 sin Tailwind | Cumple | CSS propio. |
| D23 informe y PLAN | No aplica | Lo cierra el orquestador al aprobar. |
| D24 nada fuera | Cumple | `git status` de `../AFORO` está limpio. |

## Criterios de aceptación

| Criterio | Estado |
|---|---|
| Panel: compradores 1–30, intervalo 1/2/5 s, grupo aleatorio/1/2, «Lanzar» y «Detener» | Cumple (puntos 5, 7, 12 y 14). La validación de 1–30 se comprobó en la ronda 1 y no ha cambiado. |
| El navegador llama a `avanzar_prueba` a su ritmo y la actividad muestra cada comprador | Cumple (puntos 7, 8 y 14). |
| Contadores: ocupados, totales, tuyas, automáticas y pruebas restantes | Cumple (puntos 11 y 15). |
| Al recargar se recuperan la prueba en curso y su actividad | Cumple (puntos 7, 12 y 15). |
| Aceptación: 30 compradores con parejas, sin solapes, fuera de «Tus reservas», sin parejas libres al final y el resto en «Sin disponibilidad» | Cumple (puntos 8 a 11). |
| Se mantiene lo aprobado en t04 (accesibilidad del plano) | Cumple (puntos 1 a 4). |

## Fallos

Ninguno.
