import type { Historial } from "@/lib/proceso/archivos";
import { contar, type Informe, type TareaConInformes } from "@/lib/proceso/historial";
import { enlaceArchivo, enlaceCarpeta } from "@/lib/repositorio";
import styles from "./proceso.module.css";

function textoVeredicto(informe: Informe): string {
  if (informe.veredicto === "APROBADO") {
    return "aprobado";
  }
  if (informe.veredicto === "FALLOS") {
    return contar(informe.fallos, "fallo", "fallos");
  }
  return "sin veredicto";
}

function estadoTarea(tarea: TareaConInformes): string {
  if (!tarea.hecha) {
    return tarea.informes.length > 0 ? "En revisión" : "Pendiente";
  }
  return tarea.rondas === null ? "Aprobada" : `Aprobada en ${contar(tarea.rondas, "ronda", "rondas")}`;
}

export function HistorialTareas({ historial }: { historial: Historial | null }) {
  if (historial === null) {
    return (
      <p className={styles.avisoHistorial} role="note">
        No se ha podido leer el historial al preparar esta página. Está en{" "}
        <a href={enlaceArchivo("PLAN.md")}>PLAN.md</a> y en{" "}
        <a href={enlaceCarpeta("docs/informes-testing")}>docs/informes-testing</a>.
      </p>
    );
  }

  if (historial.tareas.length === 0) {
    return (
      <p className={styles.avisoHistorial} role="note">
        PLAN.md todavía no tiene tareas.
      </p>
    );
  }

  const { resumen } = historial;
  const cifras = [
    { valor: `${resumen.aprobadas}/${resumen.tareas}`, texto: "tareas aprobadas" },
    { valor: String(resumen.rondas), texto: "rondas de revisión hasta aprobarlas" },
    { valor: String(resumen.aLaPrimera), texto: "aprobadas a la primera" },
    { valor: String(resumen.fallosDevueltos), texto: "fallos devueltos por testing" },
  ];

  return (
    <>
      <dl className={styles.cifras}>
        {cifras.map((cifra) => (
          <div key={cifra.texto}>
            <dt>{cifra.texto}</dt>
            <dd>{cifra.valor}</dd>
          </div>
        ))}
      </dl>
      <ol className={styles.tareas} aria-label="Tareas de PLAN.md">
        {historial.tareas.map((tarea) => (
          <li key={tarea.id} className={tarea.hecha ? styles.hecha : undefined}>
            <span className={styles.idTarea}>{tarea.id}</span>
            <span className={styles.tituloTarea}>{tarea.titulo}</span>
            <span className={styles.estadoTarea}>
              <span aria-hidden="true">{tarea.hecha ? "✓ " : "○ "}</span>
              {estadoTarea(tarea)}
            </span>
            <span className={styles.informesTarea}>
              {tarea.informes.length === 0 ? (
                <span className={styles.sinInformes}>Sin informes todavía</span>
              ) : (
                tarea.informes.map((informe) => (
                  <a
                    key={informe.archivo}
                    href={enlaceArchivo(`docs/informes-testing/${informe.archivo}`)}
                  >
                    Ronda {informe.ronda}: {textoVeredicto(informe)}
                  </a>
                ))
              )}
            </span>
          </li>
        ))}
      </ol>
      <p className={styles.nota}>
        Cifras leídas de PLAN.md y de los {contar(resumen.informes, "informe", "informes")} de
        docs/informes-testing al compilar esta versión de la página.
      </p>
    </>
  );
}
