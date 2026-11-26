import Link from "next/link";
import styles from "./cabecera.module.css";

export type Seccion = "sala" | "como-esta-hecho";

const ENLACES: { seccion: Seccion; href: string; texto: string }[] = [
  { seccion: "sala", href: "/", texto: "La sala" },
  { seccion: "como-esta-hecho", href: "/como-esta-hecho", texto: "Cómo está hecho" },
];

type Props = {
  /** Sección en la que está la página; null en las que no son de ninguna (la 404). */
  actual: Seccion | null;
  /** Enlace para saltar con el teclado directamente al contenido de esa página. */
  saltar: { href: string; texto: string };
};

export function Cabecera({ actual, saltar }: Props) {
  return (
    <>
      <a className={styles.saltar} href={saltar.href}>
        {saltar.texto}
      </a>
      <header className={styles.cabecera}>
        <Link className={styles.marca} href="/" aria-label="AFORO, ir a la sala">
          AFORO<span aria-hidden="true">·</span>
        </Link>
        <nav aria-label="Principal">
          <ul className={styles.menu}>
            {ENLACES.map((enlace) => (
              <li key={enlace.seccion}>
                <Link
                  href={enlace.href}
                  aria-current={enlace.seccion === actual ? "page" : undefined}
                >
                  {enlace.texto}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </header>
    </>
  );
}
