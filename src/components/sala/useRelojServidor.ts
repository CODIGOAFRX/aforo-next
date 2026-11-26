import { useCallback, useEffect, useRef, useState } from "react";
import { desfaseReloj } from "@/lib/dominio";

/**
 * Hora del servidor que avanza cada segundo en el navegador. Cada vez que llega una sala nueva se
 * llama a `sincronizar` con su `ahora` (la hora de Postgres), y la cuenta atrás sigue desde ahí: si el
 * reloj del visitante va adelantado o atrasado, no cambia cuándo caduca una reserva.
 */
export function useRelojServidor(ahoraInicial: string | null) {
  const desfase = useRef<number | null>(null);
  const [ahoraMs, setAhoraMs] = useState(() => (ahoraInicial ? Date.parse(ahoraInicial) : 0));

  useEffect(() => {
    if (ahoraInicial && desfase.current === null) {
      desfase.current = desfaseReloj(ahoraInicial, Date.now());
    }
    const intervalo = setInterval(() => {
      if (desfase.current !== null) setAhoraMs(Date.now() + desfase.current);
    }, 1000);
    return () => clearInterval(intervalo);
  }, [ahoraInicial]);

  const sincronizar = useCallback((ahoraServidor: string) => {
    desfase.current = desfaseReloj(ahoraServidor, Date.now());
    setAhoraMs(Date.parse(ahoraServidor));
  }, []);

  /**
   * Hora del servidor en este instante, sin esperar al siguiente segundo del reloj. Es estable entre
   * renders para poder usarla en efectos sin reprogramarlos cada segundo.
   */
  const leerAhora = useCallback(() => new Date(Date.now() + (desfase.current ?? 0)), []);

  return { ahora: new Date(ahoraMs), sincronizar, leerAhora };
}
