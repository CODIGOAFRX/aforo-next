import {
  MAX_PRUEBAS_POR_VENTANA,
  TOTAL_ASIENTOS,
  formatearHoraCorta,
  resumenSala,
  type Sala,
} from "@/lib/dominio";
import styles from "./compradores.module.css";

interface Props {
  sala: Sala;
  /** Hora del servidor: las reservas caducadas dejan de contar en cuanto pasa su hora. */
  ahora: Date;
}

/** Contadores de la sala, como en la app original: sólo cuentan las reservas vigentes. */
export function ContadoresSala({ sala, ahora }: Props) {
  const resumen = resumenSala(sala.reservas, ahora);
  const cifras = [
    { nombre: "Asientos ocupados", valor: resumen.asientosOcupados, de: TOTAL_ASIENTOS },
    { nombre: "Reservas totales", valor: resumen.total },
    { nombre: "Tuyas", valor: resumen.tuyas },
    { nombre: "Automáticas", valor: resumen.automaticas },
    { nombre: "Pruebas restantes", valor: sala.pruebas_restantes, de: MAX_PRUEBAS_POR_VENTANA },
  ];

  return (
    <>
      <dl className={styles.contadores} aria-label="Contadores de la sala">
        {cifras.map((cifra) => (
          <div key={cifra.nombre}>
            <dt>{cifra.nombre}</dt>
            {/* La clave cambia con el valor para que la cifra nueva entre con su animación. */}
            <dd key={cifra.valor}>
              {cifra.valor}
              {cifra.de !== undefined && <small> / {cifra.de}</small>}
            </dd>
          </div>
        ))}
      </dl>
      {sala.pruebas_restantes === 0 && (
        <p className={styles.limite}>
          Has usado las cinco pruebas de esta sesión.
          {sala.pruebas_disponibles_en &&
            ` Podrás volver a probar a partir de las ${formatearHoraCorta(sala.pruebas_disponibles_en)}.`}
        </p>
      )}
    </>
  );
}
