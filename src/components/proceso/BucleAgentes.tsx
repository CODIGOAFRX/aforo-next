import styles from "./proceso.module.css";

const PASOS = [
  { quien: "PLAN.md", que: "La tarea y sus criterios de aceptación." },
  { quien: "Orquestador", que: "Se la encarga a develop con el texto completo." },
  { quien: "develop", que: "Programa y no entrega hasta que pasa npm run check." },
  { quien: "testing", que: "Lo comprueba todo de nuevo y escribe el informe." },
];

/** Esquema del bucle de cada tarea, tal como lo describe el procedimiento de CLAUDE.md. */
export function BucleAgentes() {
  return (
    <figure className={styles.bucle} aria-labelledby="bucle-leyenda">
      <figcaption id="bucle-leyenda" className={styles.leyendaBucle}>
        El bucle de cada tarea
      </figcaption>
      <ol className={styles.pasosBucle}>
        {PASOS.map((paso, indice) => (
          <li key={paso.quien}>
            <span className={styles.numeroBucle} aria-hidden="true">
              0{indice + 1}
            </span>
            <b>{paso.quien}</b>
            <span>{paso.que}</span>
          </li>
        ))}
      </ol>
      <div className={styles.salidas}>
        <div className={styles.salidaFallos}>
          <p className={styles.veredicto}>
            <span aria-hidden="true">↺ </span>FALLOS
          </p>
          <p>
            El orquestador reenvía la lista literal al mismo develop, que corrige sólo eso y responde
            punto por punto. Vuelve a revisar testing. Como mucho, cinco rondas: si no se aprueba, el
            bucle se para y se explica qué falla.
          </p>
        </div>
        <div className={styles.salidaAprobado}>
          <p className={styles.veredicto}>
            <span aria-hidden="true">✓ </span>APROBADO
          </p>
          <p>
            La tarea se marca en PLAN.md con sus rondas y se hace el commit{" "}
            <code>feat(tN): … (aprobado por testing en la ronda R)</code> junto con el informe. Luego,
            la siguiente tarea.
          </p>
        </div>
      </div>
    </figure>
  );
}
