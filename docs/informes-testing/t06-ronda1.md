# Informe de testing · t06 · ronda 1

- **Fecha:** 2026-11-26
- **Tarea:** t06 · Tiempo real entre pestañas
- **Ronda:** 1
- **Veredicto:** APROBADO

## Comprobaciones automáticas

| Comprobación | Resultado |
|---|---|
| `npm.cmd run lint` | Correcto (`eslint --max-warnings=0`, sin errores ni avisos) |
| `npx.cmd tsc --noEmit` | Correcto (sin errores) |
| `npm.cmd test` | Correcto: 25 archivos y 353 pruebas pasan |
| `npm.cmd run build` | Correcto: `/` con prerenderizado parcial (◐) |

## Criterios de t06, comprobados contra Supabase real

Con `next start` (puerto 3006) y playwright-cli. Se usaron dos pestañas del mismo contexto de navegador
(A y B), que comparten la misma sesión anónima. El contexto empezó limpio: 0 reservas y 5/5 pruebas.

**Reservar en una pestaña actualiza la otra**

1. B elige C3 y A reserva C3. A recibe «Reserva confirmada: C3…» en 253 ms. En B, sin recargar, C3 pasa a «Fila C, asiento 3, reservado por ti» a los 1,1 s. Sale el aviso «C3 ya está en «Tus reservas»: lo has reservado desde otra pestaña y sale de tu selección.».
2. B sólo hace una petición (la lectura de la sala tras el aviso de Realtime) y no hay sondeo: la actualización llega por el canal, con la RLS de lectura aplicada.

**Mismo asiento en las dos pestañas a la vez**

3. Las dos pestañas eligen E5. Se pulsa «Reservar» en las dos dentro del mismo `Promise.all`. Las dos peticiones salen con 1 ms de diferencia, antes de que vuelva ninguna respuesta.
4. B: «Reserva confirmada: E5. Tus asientos quedan retenidos durante cinco minutos.». A: «Alguno de los asientos ya está ocupado.». Hay un éxito y un aviso. Al final, las dos pestañas ven E5 como «reservado por ti» y «3 vigentes · Te quedan 7 de 10». El intento fallido no cuenta para el límite.
5. Nota del método: un primer intento con `locator.click()` no fue simultáneo, porque Playwright esperó en la pestaña de fondo. B reservó D7 y A recibió por tiempo real el aviso «D7 ya está en «Tus reservas»…» antes de pulsar. Eso también es correcto. La comprobación válida es la del punto 3, con `element.click()` en las dos pestañas.

**Sin conexión: sondeo cada 5 s y aviso discreto**

6. Se corta sólo el WebSocket de Realtime en A (`routeWebSocket`, cierre 1006) y se recarga. El aviso «○ Sin conexión en tiempo real: comprobamos la sala cada 5 segundos.» aparece al instante en `role="status"` («Conexión en tiempo real»). El foco sigue en «Fila A, asiento 1, libre».
7. Con el canal cortado, B reserva F2. A lo ve a los 4,9 s gracias al sondeo. Las lecturas de A llegan con huecos de 4 992 ms y 4 997 ms. El foco no se mueve.
8. Cuando vuelve el WebSocket, el aviso se quita a los 1,9 s y el foco sigue en su sitio.
9. Con el contexto entero sin red (`setOffline`), el aviso sale en las dos pestañas a los 47 s: es lo que tarda el latido de Realtime en dar la conexión por perdida. No aparece ningún error en pantalla. Con la red de vuelta, el aviso se quita a los 3,9 s. El foco se queda en B4 en todo momento.
10. Capturas del aviso a 390 y a 1440 px: es una línea fina con borde discontinuo sobre el escenario y no tapa el plano. El contraste del texto (#5b5233 sobre #f6f3e7) es de unos 7:1.

**Pruebas lanzadas o detenidas desde otra pestaña**

11. B lanza 30 compradores, uno cada 5 s. A muestra «Prueba lanzada desde otra pestaña: 30 compradores, uno cada 5 segundos.» a los 1,5 s. Los contadores de A y de B coinciden.
12. B detiene la prueba. A muestra «La prueba se ha detenido desde otra pestaña. Las reservas que ya hicieron los compradores siguen sus cinco minutos.» a los 2,9 s. Ya no sale el «se ha detenido sola» de t05.
13. B lanza 4 compradores, uno cada segundo y dos juntos. Mientras la prueba está en curso, los controles de A enseñan esa misma configuración (4, «Uno cada segundo», «Dos juntos») con `aria-disabled`. Al terminar, las dos pestañas muestran «Prueba terminada: 4 compradores reservaron y 0 se quedaron sin disponibilidad. Asientos ocupados: 15 de 60.».

**Lo aprobado en t04 y t05**

14. A 390 px, el primer Tab llega a «Saltar a los asientos». Intro lleva a `#plano` y el siguiente Tab, a «Fila A, asiento 1, libre». La flecha derecha pasa a A2. Sólo hay un `#plano`, y el aviso de conexión no tiene nada enfocable.
15. No hay desbordamiento horizontal: 390/390 y 1440/1440, con y sin el aviso.
16. La consola sólo muestra errores `ERR_INTERNET_DISCONNECTED`, que provoca la simulación sin red. La pestaña B no tiene ninguno.

## Revisión del código

- `src/lib/supabase/tiempo-real.ts` escucha `postgres_changes` INSERT en `reservas` e `intentos`, con `filter: user_id=eq.<uid>`. El uid sale de la sesión de las cookies. Al cerrar, no confunde el CLOSED con una desconexión.
- `src/components/sala/useSalaEnVivo.ts` cumple cuatro cosas:
  - sólo lee si llega una fila que no se conoce;
  - agrupa los avisos que llegan en 150 ms;
  - no pinta lecturas de fondo mientras espera la respuesta de un botón, y descarta las viejas por versión;
  - sondea cada 5 s sólo cuando está «desconectado».
- La publicación `supabase_realtime` ya incluía `reservas` e `intentos` en la migración 0001. No hay cambios en `supabase/`.

## Directrices

| Directriz | Estado | Detalle |
|---|---|---|
| D01 lint | Cumple | Sin errores ni avisos. |
| D02 tipos | Cumple | Sin errores. |
| D03 pruebas | Cumple | 353/353. No hay `.skip`, `.only`, `xit` ni `xdescribe` en `src/`. |
| D04 build | Cumple | Compila. |
| D05 pruebas por función y componente | Cumple | `sincronizacion.test.ts` cubre `cambioConocido`, `textoAsientosPerdidos`, `textoPruebaDetenida`, `cambioDePrueba` y `textoPruebaLanzada` con y sin otra pestaña. `tiempo-real.test.ts` cubre `suscribirSala` y `conectarSala`. `useSalaEnVivo.test.ts` cubre los avisos, la agrupación, el descarte, el sondeo y el cierre. `SalaReservas.test.tsx` tiene un bloque nuevo, «tiempo real entre pestañas», con 6 pruebas. |
| D06 any / ts-ignore / eslint-disable | Cumple | No aparece ninguno en `src/`. |
| D07 console | Cumple | Sólo hay `console.error` en `src/app/acciones.ts` y `src/lib/supabase/proxy.ts`, que ya estaban aprobados. Nada nuevo. |
| D08 clientes Supabase | Cumple | `tiempo-real.ts` usa `crearClienteNavegador` de `src/lib/supabase/navegador.ts`. |
| D09 use client | Cumple | Sólo lo llevan `PanelCompradores.tsx`, `PlanoAsientos.tsx` y `SalaReservas.tsx`. El hook y el módulo de tiempo real no lo llevan: los importa un componente de cliente. |
| D10 dominio puro | Cumple | `sincronizacion.ts` sólo importa de `./compradores`, `./plano` y `./tipos`. |
| D11 claves | Cumple | No hay claves ni URL en el código. De los `.env`, sólo `.env.example` está en git. |
| D12 service_role | Cumple | No aparece en `src/` ni en `supabase/`. Sólo sale en los `.md` de reglas. |
| D13 RLS | No aplica | No hay cambios de SQL. Realtime respeta la RLS de lectura de 0001 (punto 2). |
| D14 decide la SQL | Cumple | El canal sólo avisa. La sala se vuelve a leer con `estado_sala()`, y el empate del punto 4 lo resuelve la función SQL. |
| D15 zod | No aplica | No hay server actions ni route handlers nuevos o modificados. |
| D16 migraciones | No aplica | No hay cambios en `supabase/`. |
| D17 español | Cumple | Los textos nuevos (aviso de conexión, «desde otra pestaña», «detenido desde otra pestaña», asientos reservados en otra pestaña) y los comentarios están en español de España. |
| D18 carga, vacío y error | Cumple | Sin tiempo real hay un aviso comprensible. Las lecturas fallidas no muestran códigos ni stacks (punto 9). |
| D19 asientos accesibles y foco visible | Cumple | Los asientos siguen siendo botones con fila, número y estado. El foco no se mueve con el aviso ni con las lecturas de fondo (puntos 6 a 9), y se ve en las capturas. |
| D20 sin desbordamiento | Cumple | Punto 15. |
| D21 reduced-motion | Cumple | `.sinConexion` no tiene animación ni transición. Lo demás no cambia. |
| D22 sin Tailwind | Cumple | CSS propio en `sala.module.css`. |
| D23 informe y PLAN | No aplica | Lo cierra el orquestador al aprobar. |
| D24 nada fuera de la carpeta | Cumple | `git status` sólo muestra cambios en `src/`. |

## Sugerencias (no bloquean)

- Si se va la red entera, el aviso tarda unos 47 s en salir (punto 9): es lo que tarda el latido de Realtime. Escuchar los eventos `offline`/`online` de `window`, o bajar `heartbeatIntervalMs`, haría el aviso más inmediato.
- Cuando termina una prueba lanzada en otra pestaña, los controles de esta vuelven a sus valores locales (30, cada 2 s, aleatorio). Al recargar, en cambio, parten de la última prueba (4, cada segundo, dos juntos). No incumple ningún criterio, pero las dos pestañas quedan con controles distintos.
- El resumen de develop habla de 347 pruebas, pero hay 353.
