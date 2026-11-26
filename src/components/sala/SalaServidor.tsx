import { connection } from "next/server";
import {
  avanzarCompradores,
  consultarSala,
  detenerCompradores,
  lanzarCompradores,
  reservarAsientos,
} from "@/app/acciones";
import { ID_PLANO } from "./destino";
import { SalaReservas } from "./SalaReservas";
import styles from "./sala.module.css";

/**
 * Lee la sala en el servidor (con las cookies de la sesión) y se la pasa al plano interactivo junto
 * con las server actions. Va dentro de un <Suspense>: mientras tanto se ve el estado de carga.
 */
export async function SalaServidor() {
  // Fuera del try/catch de la acción: así el prerenderizado se detiene aquí y deja el estado de
  // carga en el HTML estático, en vez de intentar leer cookies que todavía no existen.
  await connection();
  const inicial = await consultarSala();
  return (
    <SalaReservas
      inicial={inicial}
      consultar={consultarSala}
      reservar={reservarAsientos}
      lanzar={lanzarCompradores}
      avanzar={avanzarCompradores}
      detener={detenerCompradores}
    />
  );
}

export function CargandoSala() {
  return (
    <p id={ID_PLANO} role="status" className={styles.cargando}>
      Preparando tu sesión y consultando los asientos…
    </p>
  );
}
