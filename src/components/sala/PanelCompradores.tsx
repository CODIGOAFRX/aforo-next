"use client";

import { useId, useState } from "react";
import {
  MAX_COMPRADORES,
  MENSAJES,
  MIN_COMPRADORES,
  OPCIONES_GRUPO,
  OPCIONES_INTERVALO,
  TEXTO_ESTADO_PRUEBA,
  estadoVisiblePrueba,
  leerCompradores,
  validarConfiguracionPrueba,
  type ConfiguracionPrueba,
  type Sala,
} from "@/lib/dominio";
import { ActividadCompradores } from "./ActividadCompradores";
import { ContadoresSala } from "./ContadoresSala";
import styles from "./compradores.module.css";

export interface MensajePrueba {
  tipo: "exito" | "aviso" | "error";
  texto: string;
}

interface Props {
  sala: Sala;
  /** Hora del servidor. */
  ahora: Date;
  enviando: boolean;
  mensaje: MensajePrueba | null;
  onLanzar: (configuracion: ConfiguracionPrueba) => void;
  onDetener: () => void;
}

const SIMBOLO_ESTADO = { SIN_PRUEBA: "○", EN_CURSO: "●", COMPLETADA: "✓", DETENIDA: "Ⅱ" } as const;

/**
 * Panel de los compradores automáticos. Los controles no se desactivan con `disabled` mientras hay
 * una prueba en curso: si tuvieran el foco cuando empieza (p. ej. desde otra pestaña), el foco caería
 * en <body>. Se marcan con `aria-disabled`/`readOnly` y enseñan la configuración de la prueba.
 */
export function PanelCompradores({ sala, ahora, enviando, mensaje, onLanzar, onDetener }: Props) {
  const ids = useId();
  // Se parte de la configuración de la última prueba (al recargar se ve qué se lanzó) o, si no hay
  // ninguna, de la de la app original: 30 compradores, uno cada 2 s, grupos aleatorios.
  const [compradoresTexto, setCompradoresTexto] = useState(() =>
    String(sala.prueba?.compradores ?? 30),
  );
  const [intervalo, setIntervalo] = useState<number>(() => sala.prueba?.intervalo_s ?? 2);
  const [grupo, setGrupo] = useState<number>(() => sala.prueba?.asientos_por_comprador ?? 0);
  const [mostrarError, setMostrarError] = useState(false);

  const { prueba } = sala;
  const estado = estadoVisiblePrueba(prueba, ahora);
  const enCurso = estado === "EN_CURSO" && prueba !== null;
  const sinPruebas = sala.pruebas_restantes === 0;
  const compradores = leerCompradores(compradoresTexto);
  const compradoresInvalidos = !enCurso && compradores === null;
  const bloqueados = enCurso || enviando;

  const valorCompradores = enCurso ? String(prueba.compradores) : compradoresTexto;
  const numeroMostrado = enCurso ? prueba.compradores : compradores;
  const valorIntervalo = enCurso ? prueba.intervalo_s : intervalo;
  const valorGrupo = enCurso ? prueba.asientos_por_comprador : grupo;

  function lanzar() {
    if (bloqueados || sinPruebas) return;
    const configuracion = validarConfiguracionPrueba({
      compradores: compradores ?? Number.NaN,
      intervalo_s: intervalo,
      asientos_por_comprador: grupo,
    });
    if (!configuracion.ok) {
      setMostrarError(true);
      return;
    }
    onLanzar(configuracion.valor);
  }

  function detener() {
    if (!enCurso || enviando) return;
    onDetener();
  }

  const errorVisible = compradoresInvalidos && mostrarError;

  return (
    <section className={styles.panel} aria-labelledby={`${ids}-titulo`}>
      <div className={styles.cabecera}>
        <div>
          <p className={styles.antetitulo}>PRUEBA INTERACTIVA</p>
          <h3 id={`${ids}-titulo`}>Llena la sala.</h3>
          <p className={styles.entradilla}>
            Lanza compradores automáticos y reserva tú mientras ocupan los asientos libres.
          </p>
        </div>
        <p className={styles.estado} data-estado={estado.toLowerCase()}>
          <span aria-hidden="true">{SIMBOLO_ESTADO[estado]}</span> {TEXTO_ESTADO_PRUEBA[estado]}
        </p>
      </div>

      <div className={styles.controles}>
        <div className={styles.campo}>
          <label htmlFor={`${ids}-compradores`}>Compradores</label>
          <input
            id={`${ids}-compradores`}
            type="number"
            inputMode="numeric"
            min={MIN_COMPRADORES}
            max={MAX_COMPRADORES}
            step={1}
            value={valorCompradores}
            readOnly={bloqueados}
            aria-invalid={errorVisible || undefined}
            aria-describedby={errorVisible ? `${ids}-error` : undefined}
            onChange={(evento) => {
              if (bloqueados) return;
              setCompradoresTexto(evento.target.value);
              setMostrarError(leerCompradores(evento.target.value) === null);
            }}
          />
        </div>
        <div className={styles.campo}>
          <label htmlFor={`${ids}-ritmo`}>Ritmo</label>
          <select
            id={`${ids}-ritmo`}
            value={valorIntervalo}
            aria-disabled={bloqueados || undefined}
            onChange={(evento) => {
              if (!bloqueados) setIntervalo(Number(evento.target.value));
            }}
          >
            {OPCIONES_INTERVALO.map((opcion) => (
              <option key={opcion.valor} value={opcion.valor}>
                {opcion.texto}
              </option>
            ))}
          </select>
        </div>
        <div className={styles.campo}>
          <label htmlFor={`${ids}-grupo`}>Asientos por comprador</label>
          <select
            id={`${ids}-grupo`}
            value={valorGrupo}
            aria-disabled={bloqueados || undefined}
            onChange={(evento) => {
              if (!bloqueados) setGrupo(Number(evento.target.value));
            }}
          >
            {OPCIONES_GRUPO.map((opcion) => (
              <option key={opcion.valor} value={opcion.valor}>
                {opcion.texto}
              </option>
            ))}
          </select>
        </div>
        <div className={styles.botones}>
          <button
            type="button"
            className={styles.lanzar}
            aria-disabled={bloqueados || sinPruebas || undefined}
            onClick={lanzar}
          >
            {enviando && !enCurso
              ? "Enviando…"
              : numeroMostrado === null
                ? "Lanzar compradores"
                : `Lanzar ${numeroMostrado} ${numeroMostrado === 1 ? "comprador" : "compradores"}`}
            <span aria-hidden="true">↗</span>
          </button>
          <button
            type="button"
            className={styles.detener}
            aria-disabled={!enCurso || enviando || undefined}
            onClick={detener}
          >
            {enviando && enCurso ? "Deteniendo…" : "Detener"}
            <span aria-hidden="true">Ⅱ</span>
          </button>
        </div>
      </div>
      {errorVisible && (
        <p id={`${ids}-error`} className={styles.errorCampo}>
          {MENSAJES.compradoresInvalidos}
        </p>
      )}

      <p className={styles.nota}>
        Hacen reservas reales de cinco minutos en este plano y no cuentan en «Tus reservas». Esta
        pestaña marca el ritmo: si la cierras, la prueba se queda en pausa hasta que vuelvas o se
        detiene sola a los cinco minutos. Detenerla no cancela las reservas ya hechas.
      </p>

      <div role="status" aria-live="polite" aria-label="Avisos de los compradores">
        {mensaje && (
          <p className={styles.mensaje} data-tipo={mensaje.tipo}>
            {mensaje.texto}
          </p>
        )}
      </div>

      <ContadoresSala sala={sala} ahora={ahora} />
      <ActividadCompradores prueba={prueba} intentos={sala.intentos} />
    </section>
  );
}
