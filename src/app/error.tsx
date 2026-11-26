"use client";

import Link from "next/link";
import { Cabecera } from "@/components/Cabecera";
import styles from "./estado.module.css";

type Props = {
  error: unknown;
  retry: () => void;
};

/**
 * Último recurso si una página falla al pintarse. Nunca enseña el error: sólo un mensaje y la
 * forma de volver a intentarlo. Los fallos de la sala ya tienen sus propios avisos.
 */
export default function ErrorDePagina({ retry }: Props) {
  return (
    <>
      <Cabecera actual={null} saltar={{ href: "#contenido", texto: "Saltar al contenido" }} />
      <main id="contenido" className={styles.principal}>
        <p className={styles.antetitulo}>AFORO / ALGO HA FALLADO</p>
        <h1 className={styles.titulo}>
          No hemos podido
          <br />
          <em>cargar esta página.</em>
        </h1>
        <p className={styles.texto} role="alert">
          Ha fallado algo al preparar la página. Vuelve a intentarlo en unos segundos; si sigue
          pasando, recarga el navegador.
        </p>
        <div className={styles.acciones}>
          <button type="button" className={styles.principalBoton} onClick={() => retry()}>
            Volver a intentar
          </button>
          <Link href="/">Ir a la sala</Link>
        </div>
      </main>
    </>
  );
}
