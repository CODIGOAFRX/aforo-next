import type { Metadata } from "next";
import Link from "next/link";
import { Cabecera } from "@/components/Cabecera";
import styles from "./estado.module.css";

export const metadata: Metadata = {
  title: "Página no encontrada",
  description: "Esta dirección no corresponde a ninguna página de AFORO.",
};

export default function NoEncontrada() {
  return (
    <>
      <Cabecera actual={null} saltar={{ href: "#contenido", texto: "Saltar al contenido" }} />
      <main id="contenido" className={styles.principal}>
        <p className={styles.antetitulo}>AFORO / PÁGINA NO ENCONTRADA</p>
        <h1 className={styles.titulo}>
          Esta fila
          <br />
          <em>no existe.</em>
        </h1>
        <p className={styles.texto}>
          La dirección no corresponde a ninguna página de AFORO. Puede que el enlace esté mal escrito
          o que la página ya no exista.
        </p>
        <div className={styles.acciones}>
          <Link className={styles.principalBoton} href="/">
            Ir a la sala
          </Link>
          <Link href="/como-esta-hecho">Cómo está hecho</Link>
        </div>
      </main>
    </>
  );
}
