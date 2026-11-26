import styles from "./page.module.css";

// Página provisional: el plano de asientos y los compradores llegan en tareas posteriores.
export default function Inicio() {
  return (
    <>
      <header className={styles.cabecera}>
        <p className={styles.marca}>
          AFORO<span aria-hidden="true">·</span>
        </p>
        <span className={styles.edicion}>DEMO / 001</span>
      </header>
      <main className={styles.principal}>
        <section className={styles.portada} aria-labelledby="titulo">
          <p className={styles.antetitulo}>
            RESERVAS DE CONCIERTO / DEMO INTERACTIVA
          </p>
          <h1 id="titulo" className={styles.titulo}>
            Nocturna
          </h1>
          <p className={styles.datos}>
            19 de junio de 2027 · 21:00 h · Sala Horizonte, Madrid
          </p>
          <p className={styles.aviso} role="note">
            Concierto y compra de demostración
          </p>
        </section>
      </main>
    </>
  );
}
