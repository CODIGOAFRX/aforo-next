import { useEffect, useRef, useState } from "react";
import {
  ESPERA_REINTENTO_MS,
  MENSAJES,
  esperaHastaAvanzar,
  type Prueba,
  type Resultado,
  type Sala,
} from "@/lib/dominio";

interface Opciones {
  /** Última prueba de la sala, tal como la ha devuelto el servidor. */
  prueba: Prueba | null;
  /** Hora del servidor en este instante. */
  leerAhora: () => Date;
  avanzar: (pruebaId: string) => Promise<Resultado<Sala>>;
  alAvanzar: (sala: Sala) => void;
  alFallar: (mensaje: string) => void;
}

/**
 * Marca el ritmo de los compradores automáticos: mientras la prueba está en curso, llama a
 * `avanzar` cuando el servidor dice que toca (`siguiente_en`). El navegador sólo pregunta; si entra
 * un comprador y qué consigue lo decide `avanzar_prueba` con `now()`. Al recargar la página la
 * prueba llega en la sala inicial y el ritmo sigue desde donde iba.
 */
export function useCompradores({ prueba, leerAhora, avanzar, alAvanzar, alFallar }: Opciones) {
  // Tras un fallo no cambia la prueba, así que este contador es lo que vuelve a programar la llamada.
  const [fallos, setFallos] = useState(0);
  const enVuelo = useRef(false);
  const montado = useRef(true);
  const llamadas = useRef({ avanzar, alAvanzar, alFallar });

  useEffect(() => {
    llamadas.current = { avanzar, alAvanzar, alFallar };
  });

  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
    };
  }, []);

  useEffect(() => {
    const espera = esperaHastaAvanzar(prueba, leerAhora());
    if (prueba === null || espera === null) return;
    const id = prueba.id;

    const temporizador = setTimeout(
      async () => {
        // Si aún no ha vuelto la llamada anterior, su respuesta ya programará la siguiente.
        if (enVuelo.current) return;
        enVuelo.current = true;
        try {
          const resultado = await llamadas.current.avanzar(id);
          if (!montado.current) return;
          if (resultado.ok) {
            setFallos(0);
            llamadas.current.alAvanzar(resultado.valor);
          } else {
            setFallos((actual) => actual + 1);
            llamadas.current.alFallar(resultado.error);
          }
        } catch {
          if (!montado.current) return;
          setFallos((actual) => actual + 1);
          llamadas.current.alFallar(MENSAJES.reintentandoCompradores);
        } finally {
          enVuelo.current = false;
        }
      },
      fallos > 0 ? Math.max(espera, ESPERA_REINTENTO_MS) : espera,
    );
    return () => clearTimeout(temporizador);
  }, [prueba, fallos, leerAhora]);
}
