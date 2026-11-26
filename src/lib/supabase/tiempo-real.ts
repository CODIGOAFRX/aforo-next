import type { CambioSala, TablaEnVivo } from "@/lib/dominio";
import type { ClienteAforo } from "./cliente";
import { crearClienteNavegador } from "./navegador";

// Tiempo real de la sala. El canal sólo sirve de aviso («hay una fila nueva»): la sala se vuelve a
// leer con `estado_sala()`, así que lo que se pinta lo sigue decidiendo Postgres. Realtime aplica la
// RLS de lectura, de modo que cada sesión sólo recibe sus propias filas; el filtro por `user_id`
// evita además que el servidor tenga que comprobar las de los demás.

export type EstadoEnVivo = "conectando" | "conectado" | "desconectado";

export interface OyentesSala {
  alCambiar: (cambio: CambioSala) => void;
  alEstado: (estado: EstadoEnVivo) => void;
}

/** Abre el canal de la sala y devuelve la función que lo cierra. */
export type ConectarSala = (oyentes: OyentesSala) => () => void;

// Las reservas y los intentos sólo se insertan (las caducadas no se borran ni se tocan), así que basta
// con escuchar INSERT, que trae la fila completa sin necesidad de `replica identity full`.
const TABLAS: readonly TablaEnVivo[] = ["reservas", "intentos"];

// Cada suscripción usa un canal con nombre propio: si React monta, desmonta y vuelve a montar (modo
// estricto), el canal nuevo no se confunde con el que aún se está cerrando.
let canalesAbiertos = 0;

export function suscribirSala(
  cliente: ClienteAforo,
  usuario: string,
  oyentes: OyentesSala,
): () => void {
  canalesAbiertos += 1;
  let cerrado = false;
  const canal = cliente.channel(`sala:${usuario}:${canalesAbiertos}`);

  for (const tabla of TABLAS) {
    canal.on<{ id?: unknown }>(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: tabla, filter: `user_id=eq.${usuario}` },
      (aviso) => {
        if (cerrado) return;
        const id = aviso.new.id;
        oyentes.alCambiar({ tabla, id: typeof id === "string" ? id : null });
      },
    );
  }

  // Si se cae la conexión, Realtime reintenta solo y vuelve a avisar con SUBSCRIBED al recuperarla.
  canal.subscribe((estado) => {
    if (cerrado) return;
    oyentes.alEstado(estado === "SUBSCRIBED" ? "conectado" : "desconectado");
  });

  return () => {
    // Al cerrarlo, Realtime avisa con CLOSED: no es una desconexión y no debe encender el sondeo.
    cerrado = true;
    void cliente.removeChannel(canal);
  };
}

/**
 * Conecta la pestaña al tiempo real de su sesión anónima (la de las cookies, la misma que usa el
 * servidor). Si no puede (sin configuración, sin sesión), avisa de que está desconectada para que la
 * pestaña pase a consultar la sala cada pocos segundos.
 */
export function conectarSala(
  oyentes: OyentesSala,
  crearCliente: () => ClienteAforo = crearClienteNavegador,
): () => void {
  let cancelado = false;
  let cerrar: (() => void) | null = null;

  void (async () => {
    try {
      const cliente = crearCliente();
      const { data } = await cliente.auth.getSession();
      if (cancelado) return;
      const usuario = data.session?.user.id;
      if (!usuario) {
        oyentes.alEstado("desconectado");
        return;
      }
      cerrar = suscribirSala(cliente, usuario, oyentes);
    } catch {
      if (!cancelado) oyentes.alEstado("desconectado");
    }
  })();

  return () => {
    cancelado = true;
    cerrar?.();
  };
}
