"use client";

import { useEffect, useRef, useState } from "react";
import {
  MAX_ASIENTOS_POR_RESERVA,
  MAX_RESERVAS_MANUALES,
  MENSAJES,
  TOTAL_ASIENTOS,
  alternarAsiento,
  calcularPlano,
  cambioConocido,
  cambioDePrueba,
  depurarSeleccion,
  etiquetaAsiento,
  pruebaEnCurso,
  reservasManualesRestantes,
  textoAsientosPerdidos,
  textoPruebaLanzada,
  type Asiento,
  type ConfiguracionPrueba,
  type Resultado,
  type Sala,
} from "@/lib/dominio";
import { conectarSala } from "@/lib/supabase/tiempo-real";
import { ID_PLANO } from "./destino";
import { PanelCompradores, type MensajePrueba } from "./PanelCompradores";
import { PlanoAsientos } from "./PlanoAsientos";
import { TusReservas } from "./TusReservas";
import { useCompradores } from "./useCompradores";
import { useRelojServidor } from "./useRelojServidor";
import { useSalaEnVivo } from "./useSalaEnVivo";
import styles from "./sala.module.css";

interface Props {
  /** Sala leída en el servidor al renderizar la página. */
  inicial: Resultado<Sala>;
  consultar: () => Promise<Resultado<Sala>>;
  reservar: (asientos: number[]) => Promise<Resultado<Sala>>;
  lanzar: (configuracion: ConfiguracionPrueba) => Promise<Resultado<Sala>>;
  avanzar: (pruebaId: string) => Promise<Resultado<Sala>>;
  detener: (pruebaId: string) => Promise<Resultado<Sala>>;
}

interface Mensaje {
  tipo: "exito" | "aviso" | "error";
  texto: string;
  /** Si se ofrece «Consultar de nuevo» junto al mensaje. */
  reintentar?: boolean;
}

const etiquetas = (ids: readonly number[]) => ids.map(etiquetaAsiento).join(" · ");

/**
 * Compradores automáticos, plano, selección y «Tus reservas». El navegador sólo prepara la selección
 * y marca el ritmo de los compradores: si los asientos están libres lo deciden las funciones SQL
 * `reservar` y `avanzar_prueba`, y lo que se pinta es su respuesta (o la sala recargada cuando la
 * rechazan).
 */
export function SalaReservas({ inicial, consultar, reservar, lanzar, avanzar, detener }: Props) {
  const [sala, setSala] = useState<Sala | null>(inicial.ok ? inicial.valor : null);
  const [errorCarga, setErrorCarga] = useState(inicial.ok ? null : inicial.error);
  const [seleccion, setSeleccion] = useState<number[]>([]);
  const [mensaje, setMensaje] = useState<Mensaje | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [mensajePrueba, setMensajePrueba] = useState<MensajePrueba | null>(null);
  const [enviandoPrueba, setEnviandoPrueba] = useState(false);
  const { ahora, sincronizar, leerAhora } = useRelojServidor(
    inicial.ok ? inicial.valor.ahora : null,
  );
  const raiz = useRef<HTMLDivElement>(null);
  // Copia de la selección para las respuestas que llegan solas (los compradores): así se sabe qué
  // asientos salen de ella sin hacer efectos secundarios dentro de un `setState`.
  const seleccionActual = useRef<number[]>([]);
  // Selector del elemento que debe recibir el foco tras el próximo render. Se usa cuando el control
  // que lo tenía desaparece (un asiento quitado, un aviso resuelto), para que el foco nunca caiga
  // en <body>.
  const enfoquePendiente = useRef<string | null>(null);
  // Última sala pintada y cuántas se han pintado: las lecturas de fondo (tiempo real) se comparan
  // con ellas para no pintar una sala más vieja que la que ya se ve.
  const salaActual = useRef<Sala | null>(inicial.ok ? inicial.valor : null);
  const versionSala = useRef(0);

  useEffect(() => {
    if (!enfoquePendiente.current) return;
    raiz.current?.querySelector<HTMLElement>(enfoquePendiente.current)?.focus();
    enfoquePendiente.current = null;
  });

  function avisarYEnfocar(nuevo: Mensaje) {
    setMensaje(nuevo);
    enfoquePendiente.current = "[data-aviso]";
  }

  function cambiarSeleccion(nueva: number[]) {
    seleccionActual.current = nueva;
    setSeleccion(nueva);
  }

  /** El elemento con el foco, si está dentro de la sala. */
  function enfocado(): HTMLElement | null {
    const activo = document.activeElement;
    return activo instanceof HTMLElement && raiz.current?.contains(activo) ? activo : null;
  }

  /**
   * Pinta una sala recibida del servidor y quita de la selección los asientos que ya no están
   * libres. Devuelve los que ha quitado. Si el foco estaba en el botón «Quitar» de uno de ellos, lo
   * deja en el vecino de la lista o en el asiento del plano, para que no caiga en <body>.
   */
  function aplicarSala(nueva: Sala): number[] {
    salaActual.current = nueva;
    versionSala.current += 1;
    setSala(nueva);
    setErrorCarga(null);
    sincronizar(nueva.ahora);
    const plano = calcularPlano(nueva.reservas, new Date(nueva.ahora));
    const previa = seleccionActual.current;
    const depurada = depurarSeleccion(previa, plano);
    if (depurada.length === previa.length) return [];

    const quitarEnfocado = Number(enfocado()?.dataset.quitar);
    if (quitarEnfocado && !depurada.includes(quitarEnfocado)) {
      const indice = previa.indexOf(quitarEnfocado);
      const vecino =
        previa.slice(indice + 1).find((id) => depurada.includes(id)) ??
        previa
          .slice(0, indice)
          .reverse()
          .find((id) => depurada.includes(id));
      enfoquePendiente.current =
        vecino === undefined ? `[data-asiento="${quitarEnfocado}"]` : `[data-quitar="${vecino}"]`;
    }
    cambiarSeleccion(depurada);
    return previa.filter((id) => !depurada.includes(id));
  }

  /**
   * Pinta una sala que llega sin que el visitante haya pulsado nada (la respuesta de un comprador o
   * una lectura tras un aviso de otra pestaña) y cuenta lo que ha cambiado. Devuelve si había algo
   * que contar sobre la prueba.
   */
  function aplicarSalaQueLlega(nueva: Sala): boolean {
    const anterior = salaActual.current?.prueba ?? null;
    const quitados = aplicarSala(nueva);
    if (quitados.length > 0) {
      // Si el foco está en el aviso (o en su botón), pasa al aviso nuevo.
      if (enfocado()?.closest("[data-aviso]")) enfoquePendiente.current = "[data-aviso]";
      setMensaje({
        tipo: "aviso",
        texto: textoAsientosPerdidos(quitados, nueva.reservas, new Date(nueva.ahora)),
      });
    }
    const aviso = cambioDePrueba(anterior, nueva);
    if (aviso) setMensajePrueba(aviso);
    return aviso !== null;
  }

  /** Respuesta de `avanzar_prueba`: llega sola, al ritmo de la prueba. */
  function aplicarAvance(nueva: Sala) {
    if (aplicarSalaQueLlega(nueva)) return;
    // Si había un aviso de reconexión, la primera respuesta buena lo retira.
    setMensajePrueba((actual) => (actual?.tipo === "error" ? null : actual));
  }

  const enVivo = useSalaEnVivo({
    conectar: conectarSala,
    consultar,
    conocido: (cambio) => cambioConocido(salaActual.current, cambio),
    version: () => versionSala.current,
    // Sin sala no hay plano que actualizar: el visitante la recupera con «Volver a intentar».
    activa: sala !== null && !enviando && !enviandoPrueba,
    alRecibir: (nueva) => void aplicarSalaQueLlega(nueva),
  });

  useCompradores({
    prueba: sala?.prueba ?? null,
    leerAhora,
    avanzar,
    alAvanzar: aplicarAvance,
    alFallar: (texto) => setMensajePrueba({ tipo: "error", texto }),
  });

  async function lanzarPrueba(configuracion: ConfiguracionPrueba) {
    if (enviandoPrueba) return;
    setEnviandoPrueba(true);
    setMensajePrueba(null);
    try {
      const resultado = await lanzar(configuracion);
      if (resultado.ok) {
        aplicarSala(resultado.valor);
        setMensajePrueba({ tipo: "exito", texto: textoPruebaLanzada(configuracion) });
      } else {
        setMensajePrueba({ tipo: "error", texto: resultado.error });
        // Puede que otra pestaña ya la haya lanzado: el panel tiene que enseñarla.
        await recargar();
      }
    } catch {
      setMensajePrueba({ tipo: "error", texto: MENSAJES.errorRedPrueba });
    } finally {
      setEnviandoPrueba(false);
    }
  }

  async function detenerPrueba() {
    const prueba = sala?.prueba;
    if (enviandoPrueba || !prueba) return;
    setEnviandoPrueba(true);
    try {
      const resultado = await detener(prueba.id);
      if (resultado.ok) {
        aplicarSala(resultado.valor);
        setMensajePrueba({ tipo: "exito", texto: MENSAJES.pruebaDetenida });
      } else {
        setMensajePrueba({ tipo: "error", texto: resultado.error });
        await recargar();
      }
    } catch {
      setMensajePrueba({ tipo: "error", texto: MENSAJES.errorRedPrueba });
    } finally {
      setEnviandoPrueba(false);
    }
  }

  /** Vuelve a leer la sala. Devuelve el mensaje de error, o null si ha ido bien. */
  async function recargar(): Promise<string | null> {
    try {
      const resultado = await consultar();
      if (!resultado.ok) return resultado.error;
      aplicarSala(resultado.valor);
      return null;
    } catch {
      return MENSAJES.errorRed;
    }
  }

  async function reintentarCarga() {
    if (enviando) return;
    setEnviando(true);
    const error = await recargar();
    setErrorCarga(error);
    // El botón «Volver a intentar» desaparece con el plano cargado: el foco pasa al aviso.
    if (!error) avisarYEnfocar({ tipo: "exito", texto: MENSAJES.salaCargada });
    setEnviando(false);
  }

  async function consultarDeNuevo() {
    if (enviando) return;
    setEnviando(true);
    const error = await recargar();
    if (error) setMensaje({ tipo: "error", texto: error, reintentar: true });
    else avisarYEnfocar({ tipo: "exito", texto: MENSAJES.salaActualizada });
    setEnviando(false);
  }

  /** Quita un asiento desde la lista de elegidos y deja el foco en el vecino de la lista. */
  function quitar(asiento: Asiento) {
    if (enviando) return;
    const id = asiento.id;
    const indice = seleccion.indexOf(id);
    const vecino = seleccion[indice + 1] ?? seleccion[indice - 1];
    enfoquePendiente.current =
      vecino === undefined ? `[data-asiento="${id}"]` : `[data-quitar="${vecino}"]`;
    alternar(asiento);
  }

  function alternar(asiento: Asiento) {
    if (enviando) return;
    const resultado = alternarAsiento(seleccion, asiento);
    if (resultado.ok) {
      cambiarSeleccion(resultado.valor);
      setMensaje(null);
    } else {
      setMensaje({ tipo: "aviso", texto: resultado.error });
    }
  }

  async function confirmarReserva() {
    if (enviando || seleccion.length === 0 || reservasManualesRestantes(sala?.reservas ?? []) === 0) {
      return;
    }
    setEnviando(true);
    setMensaje(null);
    const pedidos = seleccion;
    try {
      const resultado = await reservar(pedidos);
      if (resultado.ok) {
        aplicarSala(resultado.valor);
        cambiarSeleccion([]);
        setMensaje({
          tipo: "exito",
          texto: `Reserva confirmada: ${etiquetas(pedidos)}. Tus asientos quedan retenidos durante cinco minutos.`,
        });
      } else {
        setMensaje({ tipo: "error", texto: resultado.error });
        // Si otra pestaña o un comprador se ha adelantado, el plano tiene que enseñarlo ya.
        await recargar();
      }
    } catch {
      // No se sabe si la reserva llegó a hacerse: en vez de recargar a ciegas se ofrece consultar.
      setMensaje({ tipo: "error", texto: MENSAJES.errorRedReserva, reintentar: true });
    } finally {
      setEnviando(false);
    }
  }

  if (!sala) {
    return (
      <div id={ID_PLANO} className={styles.mensaje} data-tipo="error" role="alert">
        <p>{errorCarga ?? MENSAJES.errorInesperado}</p>
        <button
          type="button"
          className={styles.botonTexto}
          onClick={() => void reintentarCarga()}
          aria-disabled={enviando || undefined}
        >
          {enviando ? "Consultando…" : "Volver a intentar"}
        </button>
      </div>
    );
  }

  // Si la prueba ha cumplido sus 5 minutos sin red, ya no se va a reintentar: el aviso de
  // reconexión se cambia por uno que diga cómo ver el resultado.
  const mensajeVisiblePrueba =
    mensajePrueba?.texto === MENSAJES.reintentandoCompradores && !pruebaEnCurso(sala.prueba, ahora)
      ? { tipo: "error" as const, texto: MENSAJES.pruebaSinConexion }
      : mensajePrueba;
  const plano = calcularPlano(sala.reservas, ahora);
  const tuyas = sala.reservas.filter((reserva) => reserva.origen === "TU");
  const restantes = reservasManualesRestantes(sala.reservas);
  const libres = plano.filter((asiento) => asiento.estado === "LIBRE").length;
  const sinReservas = restantes === 0;

  return (
    <div ref={raiz}>
      <PanelCompradores
        sala={sala}
        ahora={ahora}
        enviando={enviandoPrueba}
        mensaje={mensajeVisiblePrueba}
        onLanzar={(configuracion) => void lanzarPrueba(configuracion)}
        onDetener={() => void detenerPrueba()}
      />

      <div className={styles.reservas}>
        <div id={ID_PLANO} className={styles.recinto}>
          {/* Aviso discreto: se anuncia sin mover el foco y desaparece al volver la conexión. */}
          <div role="status" aria-label="Conexión en tiempo real">
            {enVivo === "desconectado" && (
              <p className={styles.sinConexion}>
                <span aria-hidden="true">○</span> {MENSAJES.sinTiempoReal}
              </p>
            )}
          </div>
          <PlanoAsientos plano={plano} seleccion={seleccion} onAlternar={alternar} />
          <p className={styles.pie}>Sala íntima · 6 filas · {TOTAL_ASIENTOS} asientos numerados</p>
        </div>

        <aside className={styles.resumen} aria-labelledby="seleccion-titulo">
          <p className={styles.antetitulo}>TU SELECCIÓN</p>
          <h3 id="seleccion-titulo">
            {seleccion.length === 0
              ? "Sin asientos seleccionados"
              : `${seleccion.length} ${seleccion.length === 1 ? "asiento elegido" : "asientos elegidos"}`}
          </h3>
          <p className={styles.suave}>
            Elegir no reserva: el servidor comprueba que siguen libres al pulsar «Reservar». Hasta{" "}
            {MAX_ASIENTOS_POR_RESERVA} por reserva.
          </p>
          <ul className={styles.elegidos} aria-label="Asientos elegidos">
            {seleccion.length === 0 ? (
              <li className={styles.vacio}>Aún no has elegido asientos.</li>
            ) : (
              seleccion.map((id) => (
                <li key={id}>
                  <button
                    type="button"
                    data-quitar={id}
                    onClick={() => quitar(plano[id - 1])}
                    aria-label={`Quitar el asiento ${etiquetaAsiento(id)}`}
                  >
                    {etiquetaAsiento(id)} <span aria-hidden="true">×</span>
                  </button>
                </li>
              ))
            )}
          </ul>
          {/* `aria-disabled` y no `disabled`: el botón tiene el foco al reservar y, si se
              desactivara de verdad, el foco caería en <body>. */}
          <button
            type="button"
            className={styles.principal}
            aria-disabled={seleccion.length === 0 || enviando || sinReservas || undefined}
            onClick={() => void confirmarReserva()}
          >
            {enviando ? "Reservando…" : "Reservar 5 minutos"}
            <span aria-hidden="true">↗</span>
          </button>
          {sinReservas && <p className={styles.limite}>{MENSAJES.limiteReservas}</p>}
          <dl className={styles.cifras}>
            <div>
              <dt>Asientos libres</dt>
              <dd>
                {libres}
                <span> / {TOTAL_ASIENTOS}</span>
              </dd>
            </div>
            <div>
              <dt>Reservas manuales restantes</dt>
              <dd>
                {restantes}
                <span> / {MAX_RESERVAS_MANUALES}</span>
              </dd>
            </div>
          </dl>
        </aside>
      </div>

      <div
        className={styles.avisos}
        role="status"
        aria-live="polite"
        aria-label="Avisos de la reserva"
      >
        {mensaje && (
          <div className={styles.mensaje} data-tipo={mensaje.tipo} data-aviso tabIndex={-1}>
            <p>{mensaje.texto}</p>
            {mensaje.reintentar && (
              <button
                type="button"
                className={styles.botonTexto}
                onClick={() => void consultarDeNuevo()}
                aria-disabled={enviando || undefined}
              >
                Consultar de nuevo
              </button>
            )}
          </div>
        )}
      </div>

      <TusReservas reservas={tuyas} ahora={ahora} restantes={restantes} />
    </div>
  );
}
