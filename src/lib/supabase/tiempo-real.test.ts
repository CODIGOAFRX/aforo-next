import { describe, expect, it, vi } from "vitest";
import type { ClienteAforo } from "./cliente";
import { conectarSala, suscribirSala, type EstadoEnVivo } from "./tiempo-real";
import { USUARIO } from "@/test/supabase-simulado";

// Canal de Realtime simulado: guarda los filtros y deja disparar avisos y estados a mano.

interface Filtro {
  event: string;
  schema: string;
  table: string;
  filter: string;
}

function clienteSimulado(sesion: { user: { id: string } } | null = { user: { id: USUARIO } }) {
  const oyentes: { filtro: Filtro; alAvisar: (aviso: { new: Record<string, unknown> }) => void }[] =
    [];
  let alSuscribir: ((estado: string) => void) | null = null;
  const canal = {
    on: vi.fn((tipo: string, filtro: Filtro, alAvisar: (aviso: { new: Record<string, unknown> }) => void) => {
      expect(tipo).toBe("postgres_changes");
      oyentes.push({ filtro, alAvisar });
      return canal;
    }),
    subscribe: vi.fn((callback: (estado: string) => void) => {
      alSuscribir = callback;
      return canal;
    }),
  };
  const cliente = {
    channel: vi.fn(() => canal),
    removeChannel: vi.fn(async () => {
      alSuscribir?.("CLOSED");
      return "ok";
    }),
    auth: { getSession: vi.fn(async () => ({ data: { session: sesion }, error: null })) },
  };
  return {
    cliente: cliente as unknown as ClienteAforo,
    simulado: cliente,
    canal,
    oyentes,
    estado: (valor: string) => alSuscribir?.(valor),
  };
}

function oyentesDePrueba() {
  return { alCambiar: vi.fn(), alEstado: vi.fn<(estado: EstadoEnVivo) => void>() };
}

describe("suscribirSala", () => {
  it("escucha las filas nuevas de reservas e intentos de este usuario", () => {
    const { cliente, simulado, oyentes } = clienteSimulado();
    suscribirSala(cliente, USUARIO, oyentesDePrueba());
    expect(simulado.channel).toHaveBeenCalledWith(expect.stringContaining(`sala:${USUARIO}`));
    expect(oyentes.map((oyente) => oyente.filtro)).toEqual([
      { event: "INSERT", schema: "public", table: "reservas", filter: `user_id=eq.${USUARIO}` },
      { event: "INSERT", schema: "public", table: "intentos", filter: `user_id=eq.${USUARIO}` },
    ]);
  });

  it("cada aviso dice la tabla y el id de la fila", () => {
    const { cliente, oyentes } = clienteSimulado();
    const oyentesSala = oyentesDePrueba();
    suscribirSala(cliente, USUARIO, oyentesSala);
    oyentes[0].alAvisar({ new: { id: "r-1", asientos: [4] } });
    oyentes[1].alAvisar({ new: {} });
    expect(oyentesSala.alCambiar).toHaveBeenNthCalledWith(1, { tabla: "reservas", id: "r-1" });
    expect(oyentesSala.alCambiar).toHaveBeenNthCalledWith(2, { tabla: "intentos", id: null });
  });

  it("traduce los estados del canal: sólo SUBSCRIBED es estar conectado", () => {
    const { cliente, estado } = clienteSimulado();
    const oyentesSala = oyentesDePrueba();
    suscribirSala(cliente, USUARIO, oyentesSala);
    for (const valor of ["SUBSCRIBED", "CHANNEL_ERROR", "TIMED_OUT", "SUBSCRIBED", "CLOSED"]) {
      estado(valor);
    }
    expect(oyentesSala.alEstado.mock.calls.map(([valor]) => valor)).toEqual([
      "conectado",
      "desconectado",
      "desconectado",
      "conectado",
      "desconectado",
    ]);
  });

  it("al cerrarlo quita el canal y ya no avisa de nada (tampoco del CLOSED)", () => {
    const { cliente, simulado, oyentes, canal } = clienteSimulado();
    const oyentesSala = oyentesDePrueba();
    const cerrar = suscribirSala(cliente, USUARIO, oyentesSala);
    cerrar();
    expect(simulado.removeChannel).toHaveBeenCalledWith(canal);
    oyentes[0].alAvisar({ new: { id: "r-1" } });
    expect(oyentesSala.alCambiar).not.toHaveBeenCalled();
    expect(oyentesSala.alEstado).not.toHaveBeenCalled();
  });

  it("dos suscripciones seguidas usan canales distintos", () => {
    const { cliente, simulado } = clienteSimulado();
    suscribirSala(cliente, USUARIO, oyentesDePrueba())();
    suscribirSala(cliente, USUARIO, oyentesDePrueba());
    const [primero, segundo] = simulado.channel.mock.calls.map((llamada: unknown[]) => llamada[0]);
    expect(primero).not.toBe(segundo);
  });
});

describe("conectarSala", () => {
  it("se suscribe con el usuario de la sesión de las cookies", async () => {
    const { cliente, simulado, estado } = clienteSimulado();
    const oyentesSala = oyentesDePrueba();
    conectarSala(oyentesSala, () => cliente);
    await vi.waitFor(() => expect(simulado.channel).toHaveBeenCalled());
    estado("SUBSCRIBED");
    expect(oyentesSala.alEstado).toHaveBeenCalledWith("conectado");
  });

  it("sin sesión se da por desconectada (y la pestaña sondea)", async () => {
    const { cliente, simulado } = clienteSimulado(null);
    const oyentesSala = oyentesDePrueba();
    conectarSala(oyentesSala, () => cliente);
    await vi.waitFor(() => expect(oyentesSala.alEstado).toHaveBeenCalledWith("desconectado"));
    expect(simulado.channel).not.toHaveBeenCalled();
  });

  it("si no puede crear el cliente (falta configuración) también", async () => {
    const oyentesSala = oyentesDePrueba();
    conectarSala(oyentesSala, () => {
      throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL");
    });
    await vi.waitFor(() => expect(oyentesSala.alEstado).toHaveBeenCalledWith("desconectado"));
  });

  it("si se cierra antes de leer la sesión, no llega a abrir el canal", async () => {
    const { cliente, simulado } = clienteSimulado();
    const oyentesSala = oyentesDePrueba();
    conectarSala(oyentesSala, () => cliente)();
    await vi.waitFor(() => expect(simulado.auth.getSession).toHaveBeenCalled());
    await Promise.resolve();
    expect(simulado.channel).not.toHaveBeenCalled();
    expect(oyentesSala.alEstado).not.toHaveBeenCalled();
  });

  it("al cerrarla después de suscribirse, quita el canal", async () => {
    const { cliente, simulado } = clienteSimulado();
    const cerrar = conectarSala(oyentesDePrueba(), () => cliente);
    await vi.waitFor(() => expect(simulado.channel).toHaveBeenCalled());
    cerrar();
    expect(simulado.removeChannel).toHaveBeenCalled();
  });
});
