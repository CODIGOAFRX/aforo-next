import type { Metadata } from "next";
import Link from "next/link";
import { Cabecera } from "@/components/Cabecera";
import { BucleAgentes } from "@/components/proceso/BucleAgentes";
import { HistorialTareas } from "@/components/proceso/HistorialTareas";
import { leerHistorialDelRepositorio } from "@/lib/proceso/archivos";
import { contar, rangoDirectrices } from "@/lib/proceso/historial";
import { enlaceArchivo, enlaceCarpeta } from "@/lib/repositorio";
import styles from "./como-esta-hecho.module.css";

const DESCRIPCION =
  "Cómo decide AFORO qué solicitud se queda un asiento cuando dos lo piden a la vez, y cómo se construyó la app con tres agentes: orquestador, develop y testing.";

export const metadata: Metadata = {
  title: "Cómo está hecho",
  description: DESCRIPCION,
  // openGraph no se hereda campo a campo: se repite entero con el título de esta página.
  openGraph: {
    type: "article",
    locale: "es_ES",
    siteName: "AFORO",
    title: "Cómo está hecho · AFORO",
    description: DESCRIPCION,
  },
};

const EXTRACTO_SQL = `-- Extracto de reservar() en supabase/migrations/0001_aforo.sql
-- 1. Una operación por sala a la vez: la segunda espera aquí.
perform pg_advisory_xact_lock(hashtextextended('aforo:' || v_usuario::text, 0));

-- 2. Nueva lectura, con el bloqueo tomado y la hora de PostgreSQL.
if exists (
  select 1
  from public.reservas r
  where r.user_id = v_usuario
    and r.expira_en > now()
    and r.asientos && v_asientos
) then
  raise exception using errcode = 'AFO03',
    message = 'Alguno de los asientos ya está ocupado.';
end if;

-- 3. Decide y escribe en la misma transacción.
insert into public.reservas (user_id, asientos, origen, creada_en, expira_en)
values (v_usuario, v_asientos, 'TU', now(), now() + interval '5 minutes');`;

const PASOS_DECISION = [
  {
    titulo: "Bloquear",
    texto: (
      <>
        La función toma <code>pg_advisory_xact_lock</code> con una clave hecha del id del usuario. Es
        un bloqueo que dura lo que la transacción: si llega otra operación de la misma sala, espera en
        esa línea hasta que la primera confirme. Lo toman las cuatro funciones que escriben
        (<code>reservar</code>, <code>iniciar_prueba</code>, <code>avanzar_prueba</code> y{" "}
        <code>detener_prueba</code>), así que una reserva tuya y un comprador automático tampoco se
        cruzan.
      </>
    ),
  },
  {
    titulo: "Volver a leer con now()",
    texto: (
      <>
        Con el bloqueo tomado, vuelve a buscar reservas vigentes (<code>expira_en &gt; now()</code>)
        que compartan algún asiento con la solicitud. Cada sentencia de la función toma una foto
        nueva de la base de datos, así que ya ve lo que confirmó la operación anterior. La hora es la
        de PostgreSQL, no la del navegador.
      </>
    ),
  },
  {
    titulo: "Decidir en una transacción",
    texto: (
      <>
        Si algún asiento coincide, lanza el error <code>AFO03</code> y la app enseña «Alguno de los
        asientos ya está ocupado.». Si no, guarda la reserva de cinco minutos. Comprobar y escribir
        van juntos: se guarda la reserva entera o nada, y el bloqueo se suelta al confirmar.
      </>
    ),
  },
];

const CARRERA = [
  { a: "Consulta el plano: B5 está libre.", b: "Consulta el plano: B5 también está libre." },
  { a: "Llama a reservar(B4, B5) y toma el bloqueo.", b: "Llama a reservar(B5, B6) y espera el bloqueo." },
  { a: "Relee: nada coincide. Guarda B4 y B5 y confirma.", b: "Sigue esperando." },
  {
    a: "Reserva confirmada.",
    b: "Toma el bloqueo, relee con now() y encuentra B5 ocupado: «Alguno de los asientos ya está ocupado.».",
  },
];

const RESULTADO_SCRIPT = [
  ["1", "Solicitud 1 consulta el plano: ¿asiento 15 libre?", "sí, libre"],
  ["2", "Solicitud 2 consulta el plano: ¿asiento 15 libre?", "sí, libre"],
  ["3", "Solicitud 1 llama a reservar({14,15})", "RESERVA CREADA · asientos 14, 15"],
  ["4", "Solicitud 2 llama a reservar({15,16})", "ERROR AFO03 · Alguno de los asientos ya está ocupado."],
  ["5", "Reservas vigentes que contienen el asiento 15", "1"],
  ["6–8", "Extras: sin asientos, con siete y con el 61", "ERROR AFO01 · Selecciona entre uno y seis asientos distintos."],
  ["9", "Veredicto", "CORRECTO: una reserva y un error de ocupado"],
];

const DETALLES = [
  {
    titulo: "Antes de la base de datos",
    texto:
      "Las server actions validan la entrada con zod (de uno a seis asientos distintos, del 1 al 60) y la función SQL lo vuelve a comprobar con los mismos límites. Las tablas sólo se leen: RLS limita cada fila a su usuario y la escritura directa está cerrada.",
  },
  {
    titulo: "Los compradores automáticos",
    texto:
      "El navegador sólo marca el ritmo llamando a avanzar_prueba. La función toma el mismo bloqueo, decide si ya le toca al siguiente comprador, relee los asientos ocupados con now() y elige al azar un grupo libre que no cruce de fila. Si no queda ninguno, apunta «Sin disponibilidad».",
  },
  {
    titulo: "El tiempo",
    texto:
      "Las reservas no se borran al caducar: dejan de contar cuando expira_en ya no es posterior a now(). La cuenta atrás de la pantalla parte de la hora que devuelve el servidor, así que un reloj del ordenador desajustado no cambia nada.",
  },
  {
    titulo: "Tu sesión, tu sala",
    texto:
      "Cada visitante recibe una sesión anónima de Supabase, y esa sesión es su sala de 60 asientos. Dos pestañas del mismo navegador comparten sala y se avisan con Supabase Realtime; si la conexión se cae, la app consulta cada cinco segundos y lo indica.",
  },
];

const AGENTES = [
  {
    nombre: "Orquestador",
    archivo: "CLAUDE.md",
    papel: "Reparte y decide",
    texto:
      "Lee la tarea en PLAN.md y se la encarga a develop con sus criterios de aceptación. Después pasa a testing el número de la tarea, los criterios y el resumen de develop. Si testing devuelve fallos, reenvía la lista tal cual al mismo develop. No escribe código de la app: marca PLAN.md con las rondas y hace el commit.",
  },
  {
    nombre: "develop",
    archivo: ".claude/agents/develop.md",
    papel: "Programa",
    texto:
      "Antes de escribir lee DIRECTRICES.md, la tarea y la guía de Next.js que trae el paquete instalado. Las reglas puras van en src/lib/dominio con sus pruebas, y las reservas, en funciones SQL. No entrega si npm run check falla, y a cada fallo responde con el mismo número.",
  },
  {
    nombre: "testing",
    archivo: ".claude/agents/testing.md",
    papel: "Revisa",
    texto:
      "No tiene herramientas de edición, a propósito: sólo lee y ejecuta. Pasa lint, tipos, pruebas y build, recorre DIRECTRICES.md punto por punto y comprueba los criterios con la app en marcha. Deja un informe en docs/informes-testing y responde APROBADO o FALLOS, con la directriz, el archivo y la línea, cómo reproducirlo y qué se espera.",
  },
];

const FALLOS_REALES = [
  {
    cuando: "t01 · ronda 1",
    directriz: "D12",
    informe: "t01-ronda1.md",
    texto:
      "Un comentario de .env.example nombraba la clave secreta de Supabase, y esa clave no puede aparecer en el repositorio. En la ronda 2 el comentario ya no la nombraba.",
  },
  {
    cuando: "t04 · ronda 1",
    directriz: "D19",
    informe: "t04-ronda1.md",
    texto:
      "Al pulsar «Reservar 5 minutos» con el teclado, el botón se desactivaba y el foco caía en el body. En la ronda 2 los botones usan aria-disabled y el foco se queda donde estaba. En esa misma ronda se tradujo un rótulo del escenario que se había quedado en inglés (D17).",
  },
  {
    cuando: "t05 · ronda 1",
    directriz: "D19",
    informe: "t05-ronda1.md",
    texto:
      "Con el panel de compradores delante del plano, «Saltar a los asientos» llevaba al campo «Compradores», y las flechas cambiaban su número en vez de moverse por los asientos. En la ronda 2 el enlace apunta al plano y una prueba lo protege.",
  },
];

const DOCUMENTOS = [
  { ruta: "CLAUDE.md", texto: "El orquestador y el procedimiento de cada tarea." },
  { ruta: ".claude/agents/develop.md", texto: "Cómo programa develop." },
  { ruta: ".claude/agents/testing.md", texto: "Cómo revisa testing." },
  { ruta: "DIRECTRICES.md", texto: "Las reglas que se comprueban en cada ronda." },
  { ruta: "PLAN.md", texto: "Las tareas, sus criterios y las rondas de cada una." },
  { ruta: "docs/informes-testing", texto: "Un informe por ronda de revisión.", carpeta: true },
  { ruta: "supabase/migrations/0001_aforo.sql", texto: "Tablas, RLS y funciones de reserva." },
  { ruta: "supabase/pruebas/concurrencia.sql", texto: "La prueba de las dos solicitudes." },
];

export default function ComoEstaHecho() {
  const historial = leerHistorialDelRepositorio();
  const directrices = historial?.directrices ?? [];
  const totalDirectrices = directrices.reduce((total, grupo) => total + grupo.ids.length, 0);

  return (
    <>
      <Cabecera actual="como-esta-hecho" saltar={{ href: "#contenido", texto: "Saltar al contenido" }} />
      <main id="contenido" className={styles.principal}>
        <section className={styles.portada} aria-labelledby="titulo">
          <p className={styles.antetitulo}>CÓMO ESTÁ HECHO / NOTAS DEL PROYECTO</p>
          <h1 id="titulo" className={styles.titulo}>
            Dos solicitudes.
            <br />
            <em>Un solo asiento.</em>
          </h1>
          <p className={styles.entrada}>
            Dos pestañas pueden ver libre el mismo asiento, pero sólo una puede conseguirlo. Aquí se
            explica dónde se toma esa decisión y cómo se construyó la app con tres agentes que se
            reparten el trabajo y se revisan entre ellos.
          </p>
          <dl className={styles.pila}>
            <div>
              <dt>Interfaz</dt>
              <dd>Next.js · React · TypeScript</dd>
            </div>
            <div>
              <dt>Datos</dt>
              <dd>Supabase · PostgreSQL · Realtime</dd>
            </div>
            <div>
              <dt>Proceso</dt>
              <dd>Orquestador · develop · testing</dd>
            </div>
          </dl>
          <nav className={styles.indice} aria-label="Apartados de esta página">
            <ol>
              <li>
                <a href="#concurrencia">01 · Concurrencia</a>
              </li>
              <li>
                <a href="#prueba">02 · La prueba</a>
              </li>
              <li>
                <a href="#agentes">03 · Los agentes</a>
              </li>
              <li>
                <a href="#historial">04 · Historial</a>
              </li>
              <li>
                <a href="#documentos">05 · Documentos</a>
              </li>
            </ol>
          </nav>
        </section>

        <section id="concurrencia" className={styles.capitulo} aria-labelledby="concurrencia-titulo">
          <div className={styles.texto}>
            <p className={styles.antetitulo}>01 / EL PROBLEMA CENTRAL</p>
            <h2 id="concurrencia-titulo">
              Verlo libre
              <br />
              <em>no es conseguirlo.</em>
            </h2>
            <p>
              El plano que ves es una foto de hace un instante. Otra pestaña, o un comprador
              automático, puede llevarse el asiento entre que lo ves libre y pulsas «Reservar». Por
              eso no decide el navegador ni el servidor de Next: decide una función de PostgreSQL,{" "}
              <code>reservar(asientos)</code>, en una sola transacción.
            </p>
            <ol className={styles.pasos}>
              {PASOS_DECISION.map((paso, indice) => (
                <li key={paso.titulo}>
                  <span className={styles.numeroPaso} aria-hidden="true">
                    0{indice + 1}
                  </span>
                  <h3>{paso.titulo}</h3>
                  <p>{paso.texto}</p>
                </li>
              ))}
            </ol>
            <a className={styles.fuente} href={enlaceArchivo("supabase/migrations/0001_aforo.sql")}>
              Leer la migración completa
            </a>
          </div>

          <div className={styles.panel}>
            <figure className={styles.carrera}>
              <figcaption className={styles.cabeceraPanel}>
                <span>DOS PESTAÑAS PIDEN B5 A LA VEZ</span>
                <span>4 PASOS</span>
              </figcaption>
              <ol>
                {CARRERA.map((paso, indice) => (
                  <li key={paso.a}>
                    <span className={styles.numeroPaso} aria-hidden="true">
                      0{indice + 1}
                    </span>
                    <p>
                      <b>Solicitud A.</b> {paso.a}
                    </p>
                    <p>
                      <b>Solicitud B.</b> {paso.b}
                    </p>
                  </li>
                ))}
              </ol>
            </figure>
            {/* Enfocable para poder desplazar el código con el teclado cuando no cabe a lo ancho. */}
            <div
              className={styles.codigo}
              role="region"
              aria-label="Extracto de la función reservar"
              tabIndex={0}
            >
              <pre>
                <code>{EXTRACTO_SQL}</code>
              </pre>
            </div>
          </div>
        </section>

        <div className={styles.detalles}>
          {DETALLES.map((detalle) => (
            <article key={detalle.titulo}>
              <h3>{detalle.titulo}</h3>
              <p>{detalle.texto}</p>
            </article>
          ))}
        </div>

        <section id="prueba" className={styles.capitulo} aria-labelledby="prueba-titulo">
          <div className={styles.texto}>
            <p className={styles.antetitulo}>02 / LA PRUEBA</p>
            <h2 id="prueba-titulo">
              Un script
              <br />
              <em>que lo demuestra.</em>
            </h2>
            <p>
              <code>supabase/pruebas/concurrencia.sql</code> se ejecuta en el SQL Editor de Supabase y
              no deja nada en la base de datos. Simula un visitante con sesión y hace lo mismo que dos
              pestañas: las dos consultan el plano y ven libre el asiento 15 (B5); la primera pide B4
              y B5, y la segunda, B5 y B6.
            </p>
            <p>
              Lanza las dos llamadas una detrás de otra para que el resultado quepa en una tabla, pero
              recorren el mismo código. En la app, la segunda esperaría en el bloqueo y llegaría al
              mismo punto. En la tarea t03, testing lo ejecutó en el proyecto de Supabase y dio
              CORRECTO.
            </p>
            <a className={styles.fuente} href={enlaceArchivo("supabase/pruebas/concurrencia.sql")}>
              Leer el script
            </a>
          </div>
          <div className={styles.panel}>
            <table className={styles.tabla}>
              <caption>RESULTADO QUE DEVUELVE EL SCRIPT</caption>
              <thead>
                <tr>
                  <th scope="col">Paso</th>
                  <th scope="col">Qué ocurre</th>
                  <th scope="col">Resultado</th>
                </tr>
              </thead>
              <tbody>
                {RESULTADO_SCRIPT.map(([paso, que, resultado]) => (
                  <tr key={paso}>
                    <td>{paso}</td>
                    <td>{que}</td>
                    <td>{resultado}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section id="agentes" className={styles.seccion} aria-labelledby="agentes-titulo">
          <p className={styles.antetitulo}>03 / CÓMO SE HIZO</p>
          <h2 id="agentes-titulo">
            Tres agentes,
            <br />
            <em>un bucle.</em>
          </h2>
          <p className={styles.entradaSeccion}>
            La app la han escrito agentes de IA con papeles separados. Cada uno tiene su archivo de
            instrucciones en el repositorio y ninguno hace el trabajo de otro: quien programa no se
            aprueba a sí mismo, y quien revisa no puede tocar el código.
          </p>
          <div className={styles.agentes}>
            {AGENTES.map((agente) => (
              <article key={agente.nombre}>
                <p className={styles.papel}>{agente.papel}</p>
                <h3>{agente.nombre}</h3>
                <p>{agente.texto}</p>
                <a className={styles.fuente} href={enlaceArchivo(agente.archivo)}>
                  {agente.archivo}
                </a>
              </article>
            ))}
          </div>

          <BucleAgentes />

          <div className={styles.reglas}>
            <div>
              <h3>Las directrices</h3>
              <p>
                DIRECTRICES.md reúne{" "}
                {totalDirectrices > 0 ? contar(totalDirectrices, "regla", "reglas") : "las reglas"}{" "}
                que se pueden comprobar con un comando o leyendo el código: ningún <code>any</code>{" "}
                en src, RLS en todas las tablas, asientos que son botones con nombre accesible, nada
                de desbordamiento a 390 px… Testing las recorre todas en cada ronda e indica las que
                no aplican.
              </p>
              {directrices.length > 0 ? (
                <ul className={styles.grupos}>
                  {directrices.map((grupo) => (
                    <li key={grupo.titulo}>
                      <span>{rangoDirectrices(grupo)}</span>
                      {grupo.titulo}
                    </li>
                  ))}
                </ul>
              ) : null}
              <a className={styles.fuente} href={enlaceArchivo("DIRECTRICES.md")}>
                DIRECTRICES.md
              </a>
            </div>
            <div>
              <h3>Lo que no es código</h3>
              <p>
                Las tareas que necesitan pasos fuera del repositorio, como crear el proyecto de
                Supabase, aplicar la migración o publicar en Vercel, lo indican en PLAN.md. El
                orquestador se detiene hasta que esos pasos están hechos y después sigue con el
                bucle.
              </p>
              <p>
                Una migración que ya se ha dado por aplicada no se edita: cualquier cambio de SQL va
                en una migración nueva.
              </p>
            </div>
          </div>

          <h3 className={styles.subtitulo}>Lo que devolvió testing</h3>
          <ul className={styles.fallos}>
            {FALLOS_REALES.map((fallo) => (
              <li key={fallo.informe}>
                <p className={styles.papel}>
                  {fallo.cuando} · {fallo.directriz}
                </p>
                <p>{fallo.texto}</p>
                <a
                  className={styles.fuente}
                  href={enlaceArchivo(`docs/informes-testing/${fallo.informe}`)}
                >
                  Informe {fallo.informe}
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section id="historial" className={styles.seccion} aria-labelledby="historial-titulo">
          <p className={styles.antetitulo}>04 / HISTORIAL</p>
          <h2 id="historial-titulo">
            Tarea a tarea,
            <br />
            <em>ronda a ronda.</em>
          </h2>
          <HistorialTareas historial={historial} />
        </section>

        <section id="documentos" className={styles.seccion} aria-labelledby="documentos-titulo">
          <p className={styles.antetitulo}>05 / DOCUMENTOS</p>
          <h2 id="documentos-titulo">
            Todo está
            <br />
            <em>en el repositorio.</em>
          </h2>
          <ul className={styles.documentos}>
            {DOCUMENTOS.map((documento) => (
              <li key={documento.ruta}>
                <a
                  href={
                    documento.carpeta ? enlaceCarpeta(documento.ruta) : enlaceArchivo(documento.ruta)
                  }
                >
                  {documento.ruta}
                </a>
                <span>{documento.texto}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className={styles.final}>
          <p>
            La pantalla enseña el estado.
            <br />
            <b>PostgreSQL decide la reserva.</b>
          </p>
          <Link href="/#asientos">Volver a la sala</Link>
        </div>
      </main>
    </>
  );
}
