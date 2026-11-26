# Informe de testing · t05 · ronda 1

- **Fecha:** 2026-11-26
- **Tarea:** t05 · Compradores automáticos
- **Ronda:** 1
- **Veredicto:** FALLOS (1)

## Comprobaciones automáticas

| Comprobación | Resultado |
|---|---|
| `npm.cmd run lint` | Correcto (`eslint --max-warnings=0`, sin errores ni avisos) |
| `npx.cmd tsc --noEmit` | Correcto (sin errores) |
| `npm.cmd test` | Correcto: 22 archivos y 307 pruebas pasan (repetido cuatro veces más, siempre en verde) |
| `npm.cmd run build` | Correcto: `/` con prerenderizado parcial (◐) |

## Comprobación contra Supabase real (`next start` y playwright-cli, tres sesiones limpias)

**Sesión A: aceptación (30 compradores, uno cada segundo, dos juntos)**

1. Se lanzan los compradores. El estado pasa a «● En curso» y aparece el aviso «Prueba lanzada: 30 compradores, uno cada segundo.».
2. Con 17 compradores atendidos se recarga la página. Vuelve «● En curso» con 18 intentos y la barra en 18, y el ritmo sigue sin hacer nada.
3. Al terminar se ve «✓ Terminada» y el aviso «Prueba terminada: 26 compradores reservaron y 4 se quedaron sin disponibilidad. Asientos ocupados: 52 de 60.». Los compradores 27 a 30 aparecen como «Sin disponibilidad».
4. **Sin solapes:** los 26 grupos (52 asientos) son distintos. A y B están completas. En C, D y E están ocupados del 2 al 9, y en F, F2–F3 y F5–F10.
5. **Sin parejas libres:** quedan libres C1, C10, D1, D10, E1, E10, F1 y F4. Ninguno tiene al lado otro libre de la misma fila.
6. **«Tus reservas»:** dice «0 vigentes · Te quedan 10 de 10» y «Todavía no has reservado». Contadores: ocupados 52/60, totales 26, tuyas 0, automáticas 26, pruebas restantes 4/5.
7. No hay desbordamiento horizontal: `scrollWidth` es igual a `clientWidth` a 1440 y a 390 px, y ningún elemento del panel pasa del borde. Se ha revisado la captura a 390 px.
8. Con `prefers-reduced-motion: reduce`, el latido del estado, la entrada de la actividad, las cifras y la barra (`::-webkit-progress-value`) duran 0,01 ms gracias a la regla global.

**Sesión B: controles, selección, reserva manual, Detener, red y límite**

9. Con 0 y con 31 compradores sale «Elige entre 1 y 30 compradores.» y el campo queda con `aria-invalid`. Al pulsar «Lanzar» no pasa nada: sigue «○ Lista para empezar» y quedan 5/5 pruebas.
10. Se eligen A1, B1, C1, D1, E1 y F1 y se lanzan 30 compradores de uno en uno cada segundo. Los compradores se llevan A1 y B1, que salen de la selección con el aviso «Un comprador se ha adelantado: A1 ya no está libre y sale de tu selección.».
11. Con la prueba en marcha se reservan a mano C1, D1, E1 y F1. Los contadores marcan tuyas 1 y automáticas 22. «Tus reservas» sólo tiene esa reserva (VIGENTE, 4:52) y quedan 9 de 10.
12. Se enfoca «Detener» y se pulsa Intro. El estado pasa a «Ⅱ Detenida» y sale el aviso «Prueba detenida…». El foco sigue en el botón (`aria-disabled="true"`). Pasados 4 s no hay más intentos (siguen 26).
13. Se corta la red durante una prueba. Sale «Se ha perdido la conexión con los compradores automáticos…» y se reintenta cada 3 s. Cuando vuelve la red, el aviso desaparece y la prueba continúa.
14. Se agotan las cinco pruebas. Las pruebas restantes bajan de 3/5 a 0/5, «Lanzar» queda con `aria-disabled="true"` y sale «Has usado las cinco pruebas de esta sesión. Podrás volver a probar a partir de las 21:00.» (las 16:00 de Madrid más 5 h).

**Sesión C: se detiene sola a los 5 minutos**

15. Se lanzan compradores cada 5 s y se corta la red tras el primero. Pasados 5 minutos, el navegador muestra «Ⅱ Detenida» y «Lanzar» vuelve a estar activo. Con la red de vuelta, al recargar la página, el servidor también la da por «Detenida», con 1/30 atendidos, y quedan 4/5 pruebas.

**Accesibilidad del plano (lo aprobado en t04)**

16. Se pulsa «Saltar a los asientos» y luego Tab. El foco va al campo **«Compradores»**, no a A1. Al pulsar la flecha abajo dos veces, como se haría para moverse por el plano, el número de compradores baja de 30 a 28. Ver el fallo 1.
17. En la consola del navegador sólo aparecen los `ERR_INTERNET_DISCONNECTED` que provoca la simulación sin red. No hay errores de hidratación.

## Directrices

| Directriz | Estado | Detalle |
|---|---|---|
| D01 lint | Cumple | Sin errores ni avisos. |
| D02 tipos | Cumple | Sin errores. |
| D03 pruebas | Cumple | 307/307. No hay `.skip`, `.only` ni `xit` en `src/`. |
| D04 build | Cumple | Compila. |
| D05 pruebas por función y componente | Cumple | `compradores.test.ts` cubre `finDePrueba`, `pruebaEnCurso`, `esperaHastaAvanzar`, `estadoVisiblePrueba`, `unirEtiquetas`, `describirIntento`, `resumenIntentos`, `leerCompradores`, `formatearHora` y `formatearHoraCorta`. `textoPruebaLanzada`, `textoPruebaTerminada` y `textoAsientosPerdidos` se comprueban con el texto exacto en `SalaReservas.test.tsx`. Tienen sus pruebas `PanelCompradores`, `useCompradores` (ritmo, 5 minutos, reintento, sin llamadas dobles, desmontaje), `SalaReservas` (bloque de compradores) y `SalaServidor` (recarga). `ActividadCompradores` y `ContadoresSala` sólo pintan y se prueban a través de `PanelCompradores`. |
| D06 any / ts-ignore / eslint-disable | Cumple | No aparece ninguno en `src/`. |
| D07 console | Cumple | Sólo hay `console.error` en los `catch` de las server actions nuevas (`src/app/acciones.ts`). |
| D08 clientes Supabase | Cumple | Las acciones usan `crearClienteServidor` de `src/lib/supabase/`. |
| D09 use client | Cumple | Sólo está en `PanelCompradores.tsx` (estado), `PlanoAsientos.tsx` y `SalaReservas.tsx`. `ActividadCompradores`, `ContadoresSala` y `useCompradores` no lo llevan. |
| D10 dominio puro | Cumple | `src/lib/dominio/compradores.ts` sólo importa del propio dominio. |
| D11 claves | Cumple | No hay claves ni URL en el código. Sólo `.env.example` está en git. |
| D12 service_role | Cumple | No aparece en `src/` ni en `supabase/`. Sólo sale en la documentación de proceso. |
| D13 RLS | No aplica | No hay cambios de SQL. |
| D14 decide la SQL | Cumple | El navegador sólo llama a `avanzar_prueba`. Si toca, qué grupo y el límite de 5 minutos los decide la SQL con `now()` y bloqueo (puntos 4, 5, 14 y 15). |
| D15 zod | Cumple | `lanzarCompradores` valida con `esquemaConfiguracionPrueba` (1–30, 1/2/5, 0/1/2), y `avanzarCompradores` y `detenerCompradores` validan el uuid con `esquemaIdPrueba` antes de llamar a Supabase. Las pruebas comprueban que lo inválido no llega a crearse el cliente. |
| D16 migraciones | No aplica | No hay cambios en `supabase/`. |
| D17 español | Cumple | Todos los textos nuevos están en español de España y las horas son de Madrid. |
| D18 carga, vacío y error | Cumple | Vacío: «Todavía no has lanzado compradores…» y «Esperando al primer comprador…». Envío: «Enviando…» y «Deteniendo…». Errores en español: red, prueba en curso, límite y configuración (puntos 9, 13 y 14). |
| D19 asientos accesibles y foco visible | **No cumple** | Los asientos siguen siendo botones con fila, número y estado, y el foco es visible. Pero «Saltar a los asientos» ya no lleva al plano (punto 16, fallo 1). |
| D20 sin desbordamiento | Cumple | 1440 y 390 px (punto 7). |
| D21 reduced-motion | Cumple | Punto 8. |
| D22 sin Tailwind | Cumple | `compradores.module.css` es CSS propio. |
| D23 informe y PLAN | No aplica | Lo cierra el orquestador al aprobar. |
| D24 nada fuera | Cumple | `../AFORO` no tiene cambios. |

## Criterios de aceptación

| Criterio | Estado |
|---|---|
| Panel: compradores 1–30, intervalo 1/2/5 s, grupo aleatorio/1/2, «Lanzar» y «Detener» | Cumple (puntos 1, 9, 12 y 14). |
| El navegador llama a `avanzar_prueba` a su ritmo; la actividad muestra cada comprador | Cumple (puntos 3 y 13). |
| Contadores: ocupados, totales, tuyas, automáticas y pruebas restantes | Cumple (puntos 6, 11 y 14). |
| Al recargar se recuperan la prueba en curso y su actividad | Cumple (puntos 2 y 15). |
| Aceptación: 30 compradores con parejas, sin solapes, fuera de «Tus reservas», sin parejas libres al final y el resto en «Sin disponibilidad» | Cumple (puntos 3 a 6). |
| Se mantiene lo aprobado en t04 (accesibilidad del plano) | **No cumple** (fallo 1). |

## Fallos

1. **[D19] [t04, accesibilidad del plano]** `src/components/sala/SalaReservas.tsx:310`. Ahora el panel de compradores va antes que el plano, dentro de la sección con `id="asientos"` (`src/app/page.tsx:8` y `:33`). Por eso «Saltar a los asientos» lleva al panel y no al plano. Desde el enlace hacen falta cinco o seis Tab (Compradores, Ritmo, Asientos por comprador, Lanzar, Detener y la actividad) para llegar a A1. Si se usan las flechas como en el plano, se cambia sin querer el número de compradores. **Cómo reproducirlo:** con `next start`, pulsar Tab hasta «Saltar a los asientos», Intro, Tab: el foco está en el campo «Compradores». Flecha abajo dos veces: pasa de 30 a 28. **Esperado:** como en t04 (informe t04-ronda2, punto 1), después del enlace el siguiente Tab llega al plano (A1, o el asiento con `tabindex=0`). Hay que hacer que el destino del salto sea el plano o colocar el panel después del destino. Falta también una prueba que lo proteja.

## Sugerencias (no bloquean)

- Cuando la prueba se detiene sola sin red, el aviso «Se ha perdido la conexión… Volvemos a intentarlo en unos segundos…» sigue a la vista (punto 15), aunque ya no se va a reintentar. Convendría cambiarlo o quitarlo al pasar a «Detenida».
- Al recargar con una prueba terminada, los controles vuelven a los valores por defecto (uno cada 2 segundos, aleatorio) aunque la actividad sea de otra configuración. Se podría partir de la configuración de la última prueba.
