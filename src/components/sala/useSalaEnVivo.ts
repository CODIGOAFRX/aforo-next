import { useEffect, useRef, useState } from "react";
import {
  ESPERA_AGRUPAR_MS,
  INTERVALO_SONDEO_MS,
  type CambioSala,
  type Resultado,
  type Sala,
} from "@/lib/dominio";
import type { ConectarSala, EstadoEnVivo } from "@/lib/supabase/tiempo-real";

interface Opciones {
  conectar: ConectarSala;
  consultar: () => Promise<Resultado<Sala>>;
  /** Si la sala que se ve ya incluye la fila del aviso. */
  conocido: (cambio: CambioSala) => boolean;
  /** Número que cambia cada vez que se pinta una sala nueva. */
  version: () => number;
  /**
   * Si se pueden pintar lecturas de fondo. Mientras esta pestaña espera la respuesta de un botón
   * suyo, no: esa respuesta es la que manda y una lectura a medias haría creer que la reserva la ha
   * hecho otra pestaña.
   */
  activa: boolean;
  alRecibir: (sala: Sala) => void;
}

/**
 * Mantiene la sala al día con lo que pasa en otras pestañas de la misma sesión. Con tiempo real,
 * cada aviso de Realtime que la sala aún no incluye provoca una lectura (agrupando los que llegan
 * juntos). Sin él, se lee cada 5 segundos hasta que vuelve. Devuelve el estado de la conexión.
 */
export function useSalaEnVivo({
  conectar,
  consultar,
  conocido,
  version,
  activa,
  alRecibir,
}: Opciones): EstadoEnVivo {
  const [estado, setEstado] = useState<EstadoEnVivo>("conectando");
  const llamadas = useRef({ consultar, conocido, version, alRecibir });
  const activaActual = useRef(activa);
  // Avisos que aún no se han leído, y si toca leer aunque no haya avisos (al reconectar o al sondear).
  const pendientes = useRef<CambioSala[]>([]);
  const releer = useRef(false);
  const programar = useRef<(espera: number) => void>(() => {});

  useEffect(() => {
    llamadas.current = { consultar, conocido, version, alRecibir };
  });

  useEffect(() => {
    let vivo = true;
    let enVuelo = false;
    let temporizador: ReturnType<typeof setTimeout> | null = null;
    let anterior: EstadoEnVivo = "conectando";

    async function leer() {
      temporizador = null;
      // Al acabar la lectura en vuelo, o al volver a estar activa, se vuelve a programar.
      if (enVuelo || !activaActual.current) return;
      const { consultar, conocido, version } = llamadas.current;
      pendientes.current = pendientes.current.filter((cambio) => !conocido(cambio));
      if (pendientes.current.length === 0 && !releer.current) return;

      const lote = pendientes.current;
      pendientes.current = [];
      releer.current = false;
      enVuelo = true;
      const versionAlPedir = version();
      try {
        const resultado = await consultar();
        if (!vivo || !resultado.ok) return;
        if (activaActual.current && llamadas.current.version() === versionAlPedir) {
          llamadas.current.alRecibir(resultado.valor);
        } else {
          // Mientras tanto se ha pintado otra sala (la respuesta de un botón o de un comprador):
          // esta lectura puede ser más vieja. Se descarta y se revisan los avisos contra la nueva.
          pendientes.current.push(...lote);
        }
      } catch {
        // Sin red: si el canal también se ha caído, el sondeo lo seguirá intentando.
      } finally {
        enVuelo = false;
        if (vivo && (pendientes.current.length > 0 || releer.current)) {
          programar.current(ESPERA_AGRUPAR_MS);
        }
      }
    }

    // Si ya hay una lectura programada, ésa recoge también lo nuevo.
    programar.current = (espera) => {
      if (!vivo || temporizador !== null) return;
      if (espera === 0) void leer();
      else temporizador = setTimeout(() => void leer(), espera);
    };

    const cerrar = conectar({
      alCambiar: (cambio) => {
        pendientes.current.push(cambio);
        programar.current(ESPERA_AGRUPAR_MS);
      },
      alEstado: (nuevo) => {
        if (!vivo || nuevo === anterior) return;
        anterior = nuevo;
        setEstado(nuevo);
        // Lo que haya pasado antes de suscribirse, o mientras no había conexión, no llega por el
        // canal: se lee una vez.
        if (nuevo === "conectado") {
          releer.current = true;
          programar.current(0);
        }
      },
    });

    return () => {
      vivo = false;
      if (temporizador !== null) clearTimeout(temporizador);
      cerrar();
    };
  }, [conectar]);

  useEffect(() => {
    activaActual.current = activa;
    if (activa && (pendientes.current.length > 0 || releer.current)) {
      programar.current(ESPERA_AGRUPAR_MS);
    }
  }, [activa]);

  useEffect(() => {
    if (estado !== "desconectado") return;
    const intervalo = setInterval(() => {
      releer.current = true;
      programar.current(0);
    }, INTERVALO_SONDEO_MS);
    return () => clearInterval(intervalo);
  }, [estado]);

  return estado;
}
