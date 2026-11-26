"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import {
  FILAS,
  asientoVecino,
  describirAsiento,
  esTeclaPlano,
  type Asiento,
} from "@/lib/dominio";
import styles from "./sala.module.css";

interface Props {
  plano: readonly Asiento[];
  seleccion: readonly number[];
  onAlternar: (asiento: Asiento) => void;
}

/**
 * Plano de 60 asientos, con el escenario arriba. Es una sola parada de tabulación: dentro se va con
 * las flechas (tabindex móvil), para no obligar a pulsar Tab sesenta veces. Los asientos no libres
 * usan `aria-disabled` y no `disabled`, porque un botón desactivado no puede recibir el foco y el
 * lector de pantalla no los recorrería.
 */
export function PlanoAsientos({ plano, seleccion, onAlternar }: Props) {
  const ayuda = useId();
  const contenedor = useRef<HTMLDivElement>(null);
  const [activo, setActivo] = useState(1);

  function mover(evento: KeyboardEvent<HTMLButtonElement>, id: number) {
    if (!esTeclaPlano(evento.key)) return;
    evento.preventDefault();
    const destino = asientoVecino(id, evento.key);
    setActivo(destino);
    contenedor.current?.querySelector<HTMLButtonElement>(`[data-asiento="${destino}"]`)?.focus();
  }

  return (
    <>
      <div className={styles.escenario} aria-hidden="true">
        ESCENARIO<span>NOCTURNA / EN DIRECTO</span>
      </div>
      <div
        ref={contenedor}
        className={styles.plano}
        role="group"
        aria-label="Plano de asientos. El escenario está delante de la fila A."
        aria-describedby={ayuda}
      >
        {FILAS.map((fila) => (
          <div key={fila} className={styles.fila} role="group" aria-label={`Fila ${fila}`}>
            <span className={styles.letraFila} aria-hidden="true">
              {fila}
            </span>
            {plano
              .filter((asiento) => asiento.fila === fila)
              .map((asiento) => {
                const elegido = seleccion.includes(asiento.id);
                const libre = asiento.estado === "LIBRE";
                return (
                  <button
                    key={asiento.id}
                    type="button"
                    data-asiento={asiento.id}
                    data-estado={asiento.estado.toLowerCase()}
                    data-elegido={elegido || undefined}
                    className={styles.asiento}
                    tabIndex={asiento.id === activo ? 0 : -1}
                    aria-label={describirAsiento(asiento, elegido)}
                    aria-pressed={libre ? elegido : undefined}
                    aria-disabled={!libre && !elegido ? true : undefined}
                    onFocus={() => setActivo(asiento.id)}
                    onKeyDown={(evento) => mover(evento, asiento.id)}
                    onClick={() => onAlternar(asiento)}
                  >
                    <span aria-hidden="true">
                      {asiento.estado === "OCUPADO"
                        ? "×"
                        : asiento.estado === "TUYO"
                          ? "✓"
                          : asiento.numero}
                    </span>
                  </button>
                );
              })}
          </div>
        ))}
      </div>
      <p id={ayuda} className={styles.ayudaTeclado}>
        Con el teclado: flechas para moverte por el plano, Intro o espacio para elegir.
      </p>
      <ul className={styles.leyenda} aria-label="Leyenda del plano">
        <li>
          <i className={styles.muestra} data-estado="libre" aria-hidden="true">
            4
          </i>
          Libre
        </li>
        <li>
          <i className={styles.muestra} data-estado="libre" data-elegido aria-hidden="true">
            4
          </i>
          Tu selección
        </li>
        <li>
          <i className={styles.muestra} data-estado="tuyo" aria-hidden="true">
            ✓
          </i>
          Reservado por ti
        </li>
        <li>
          <i className={styles.muestra} data-estado="ocupado" aria-hidden="true">
            ×
          </i>
          Ocupado
        </li>
      </ul>
    </>
  );
}
