import {
  describirIntento,
  formatearHora,
  resumenIntentos,
  type Intento,
  type Prueba,
} from "@/lib/dominio";
import styles from "./compradores.module.css";

interface Props {
  prueba: Prueba | null;
  /** Intentos de esa prueba, del último comprador al primero. */
  intentos: readonly Intento[];
}

/** Progreso de la última prueba y lo que consiguió cada comprador, según el servidor. */
export function ActividadCompradores({ prueba, intentos }: Props) {
  if (!prueba) {
    return (
      <p className={styles.vacio}>
        Todavía no has lanzado compradores. Elige cuántos entran y pulsa «Lanzar».
      </p>
    );
  }

  const resumen = resumenIntentos(intentos);

  return (
    <div className={styles.resultados}>
      <div className={styles.progresoCabecera}>
        <strong>
          {prueba.completados} / {prueba.compradores}{" "}
          {prueba.compradores === 1 ? "comprador atendido" : "compradores atendidos"}
        </strong>
        <span>
          {resumen.reservados} {resumen.reservados === 1 ? "reserva" : "reservas"} ·{" "}
          {resumen.sinDisponibilidad} sin disponibilidad
        </span>
      </div>
      <progress
        className={styles.progreso}
        value={prueba.completados}
        max={prueba.compradores}
        aria-label="Compradores atendidos"
      />
      {intentos.length === 0 ? (
        <p className={styles.vacio}>Esperando al primer comprador…</p>
      ) : (
        // La lista tiene altura máxima con scroll: se puede enfocar para recorrerla con el teclado.
        <div
          className={styles.actividad}
          role="region"
          aria-label="Actividad de compradores"
          tabIndex={0}
        >
          <ol>
            {intentos.map((intento) => (
              <li key={intento.id} data-resultado={intento.resultado.toLowerCase()}>
                <span className={styles.numeroComprador} aria-hidden="true">
                  {String(intento.comprador).padStart(2, "0")}
                </span>
                <span className={styles.datosIntento}>
                  <b>Comprador {intento.comprador}</b>
                  <span>
                    <span aria-hidden="true">
                      {intento.resultado === "RESERVADO" ? "✓ " : "— "}
                    </span>
                    {describirIntento(intento)}
                  </span>
                </span>
                <time dateTime={intento.creado_en}>{formatearHora(intento.creado_en)}</time>
              </li>
            ))}
          </ol>
        </div>
      )}
      <p className={styles.nota}>
        Los compradores llegan de uno en uno, no todos a la vez. Cada resultado lo decide la base de
        datos; esta prueba no mide la capacidad de un servidor de producción.
      </p>
    </div>
  );
}
