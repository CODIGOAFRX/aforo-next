import {
  MAX_RESERVAS_MANUALES,
  estadoReserva,
  etiquetaAsiento,
  formatearCuentaAtras,
  segundosRestantes,
  type Reserva,
} from "@/lib/dominio";
import styles from "./sala.module.css";

interface Props {
  /** Reservas manuales del visitante, también las caducadas. */
  reservas: readonly Reserva[];
  /** Hora del servidor. */
  ahora: Date;
  restantes: number;
}

export function TusReservas({ reservas, ahora, restantes }: Props) {
  const vigentes = reservas.filter((reserva) => estadoReserva(reserva, ahora) === "VIGENTE");

  return (
    <section className={styles.tusReservas} aria-labelledby="tus-reservas-titulo">
      <div className={styles.cabeceraBloque}>
        <h3 id="tus-reservas-titulo">Tus reservas</h3>
        <p className={styles.contador}>
          {vigentes.length} {vigentes.length === 1 ? "vigente" : "vigentes"} · Te quedan{" "}
          <strong>{restantes}</strong> de {MAX_RESERVAS_MANUALES} reservas manuales
        </p>
      </div>

      {reservas.length === 0 ? (
        <p className={styles.vacio}>
          Todavía no has reservado. Elige asientos en el plano y pulsa «Reservar 5 minutos».
        </p>
      ) : (
        <ul className={styles.billetes}>
          {reservas.map((reserva) => {
            const vigente = estadoReserva(reserva, ahora) === "VIGENTE";
            const asientos = reserva.asientos.map(etiquetaAsiento).join(" · ");
            return (
              <li key={reserva.id}>
                <article
                  className={styles.billete}
                  data-estado={vigente ? "vigente" : "caducada"}
                  aria-label={`Reserva de ${asientos}, ${vigente ? "vigente" : "caducada"}`}
                >
                  <div className={styles.billeteIcono} aria-hidden="true">
                    A.
                  </div>
                  <div className={styles.billeteDatos}>
                    <p className={styles.antetitulo}>TU RESERVA / NOCTURNA</p>
                    <h4>{asientos}</h4>
                    <p className={styles.referencia}>Ref. {reserva.id.slice(0, 8)}</p>
                  </div>
                  <div className={styles.billeteTiempo}>
                    <span className={styles.estadoReserva}>{vigente ? "Vigente" : "Caducada"}</span>
                    {vigente ? (
                      <>
                        <strong>{formatearCuentaAtras(segundosRestantes(reserva, ahora))}</strong>
                        <span>Tiempo restante</span>
                      </>
                    ) : (
                      <>
                        <strong aria-hidden="true">—</strong>
                        <span>Asientos liberados</span>
                      </>
                    )}
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}
      <p className={styles.nota}>
        El servidor decide cuándo caduca cada reserva; la cuenta atrás sigue su reloj. Las caducadas
        también cuentan para el límite de {MAX_RESERVAS_MANUALES}.
      </p>
    </section>
  );
}
