import { Suspense } from "react";
import { ID_PLANO } from "@/components/sala/destino";
import { CargandoSala, SalaServidor } from "@/components/sala/SalaServidor";
import styles from "./page.module.css";

export default function Inicio() {
  return (
    <>
      {/* Apunta al plano, no a la sección: el panel de compradores va antes y el siguiente Tab
          tiene que caer en los asientos. */}
      <a className={styles.saltar} href={`#${ID_PLANO}`}>
        Saltar a los asientos
      </a>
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

        <section id="asientos" className={styles.reserva} aria-labelledby="reserva-titulo">
          <div className={styles.cabeceraSeccion}>
            <div>
              <p className={styles.antetitulo}>01 / PLANO DE LA SALA</p>
              <h2 id="reserva-titulo">Selecciona tus asientos.</h2>
            </div>
            <p>Hasta seis por reserva. Se liberan solos a los cinco minutos.</p>
          </div>
          {/* La sala depende de la sesión (cookies): se lee en cada petición y llega por streaming. */}
          <Suspense fallback={<CargandoSala />}>
            <SalaServidor />
          </Suspense>
        </section>
      </main>
    </>
  );
}
