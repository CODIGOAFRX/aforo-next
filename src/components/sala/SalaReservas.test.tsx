import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ESPERA_AGRUPAR_MS,
  INTERVALO_SONDEO_MS,
  MENSAJES,
  type ConfiguracionPrueba,
  type Resultado,
  type Sala,
} from "@/lib/dominio";
import type { OyentesSala } from "@/lib/supabase/tiempo-real";
import { AHORA_SERVIDOR, intentoDe, reservaDe, salaCon, salaConPrueba } from "@/test/sala-ejemplo";

// Realtime simulado: ninguna prueba abre un canal de verdad. Guarda los oyentes de la sala montada
// para disparar avisos y cambios de conexión desde la prueba.
const enVivo = vi.hoisted(() => ({ oyentes: null as OyentesSala | null }));
vi.mock("@/lib/supabase/tiempo-real", () => ({
  conectarSala: (oyentes: OyentesSala) => {
    enVivo.oyentes = oyentes;
    return () => {
      enVivo.oyentes = null;
    };
  },
}));

import { ID_PLANO } from "./destino";
import { SalaReservas } from "./SalaReservas";

type Consultar = () => Promise<Resultado<Sala>>;
type Reservar = (asientos: number[]) => Promise<Resultado<Sala>>;
type Lanzar = (configuracion: ConfiguracionPrueba) => Promise<Resultado<Sala>>;
type ConPrueba = (pruebaId: string) => Promise<Resultado<Sala>>;

const sinCambios = async (): Promise<Resultado<Sala>> => ({ ok: true, valor: salaCon() });

function montar(
  inicial: Resultado<Sala> = { ok: true, valor: salaCon() },
  acciones: {
    consultar?: Consultar;
    reservar?: Reservar;
    lanzar?: Lanzar;
    avanzar?: ConPrueba;
    detener?: ConPrueba;
  } = {},
) {
  const consultar = vi.fn<Consultar>(acciones.consultar ?? sinCambios);
  const reservar = vi.fn<Reservar>(acciones.reservar ?? sinCambios);
  const lanzar = vi.fn<Lanzar>(acciones.lanzar ?? sinCambios);
  const avanzar = vi.fn<ConPrueba>(acciones.avanzar ?? sinCambios);
  const detener = vi.fn<ConPrueba>(acciones.detener ?? sinCambios);
  render(
    <SalaReservas
      inicial={inicial}
      consultar={consultar}
      reservar={reservar}
      lanzar={lanzar}
      avanzar={avanzar}
      detener={detener}
    />,
  );
  return { consultar, reservar, lanzar, avanzar, detener };
}

const asiento = (nombre: string | RegExp) => screen.getByRole("button", { name: nombre });
const botonReservar = () => screen.getByRole("button", { name: /Reservar 5 minutos/ });
const avisos = () => screen.getByRole("status", { name: "Avisos de la reserva" });

async function pulsar(elemento: HTMLElement) {
  await act(async () => {
    fireEvent.click(elemento);
  });
}

afterEach(() => {
  vi.useRealTimers();
});

describe("SalaReservas · plano", () => {
  it("pinta los 60 asientos como botones con fila, número y estado", () => {
    montar();
    const plano = screen.getByRole("group", { name: /Plano de asientos/ });
    expect(within(plano).getAllByRole("button")).toHaveLength(60);
    expect(asiento("Fila A, asiento 1, libre")).toBeInTheDocument();
    expect(asiento("Fila F, asiento 10, libre")).toBeInTheDocument();
  });

  it("marca los asientos ocupados y los tuyos, con símbolo además del color", () => {
    montar({
      ok: true,
      valor: salaCon([reservaDe([14], 300, "AUTOMATICO"), reservaDe([20], 300, "TU")]),
    });
    const ocupado = asiento("Fila B, asiento 4, ocupado");
    expect(ocupado).toHaveAttribute("aria-disabled", "true");
    expect(ocupado).toHaveTextContent("×");
    const tuyo = asiento("Fila B, asiento 10, reservado por ti");
    expect(tuyo).toHaveTextContent("✓");
  });

  it("no cuenta como ocupados los asientos de reservas caducadas", () => {
    montar({ ok: true, valor: salaCon([reservaDe([3], -1, "TU")]) });
    expect(asiento("Fila A, asiento 3, libre")).toBeInTheDocument();
  });
});

describe("SalaReservas · selección", () => {
  it("elige y quita un asiento al pulsarlo", async () => {
    montar();
    await pulsar(asiento("Fila B, asiento 4, libre"));
    const elegido = asiento("Fila B, asiento 4, seleccionado");
    expect(elegido).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("heading", { name: "1 asiento elegido" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Quitar el asiento B4" })).toBeInTheDocument();

    await pulsar(elegido);
    expect(asiento("Fila B, asiento 4, libre")).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("heading", { name: "Sin asientos seleccionados" })).toBeInTheDocument();
  });

  it("quita un asiento desde la lista de elegidos", async () => {
    montar();
    await pulsar(asiento("Fila C, asiento 2, libre"));
    await pulsar(screen.getByRole("button", { name: "Quitar el asiento C2" }));
    expect(asiento("Fila C, asiento 2, libre")).toBeInTheDocument();
  });

  it("el botón Reservar está desactivado sin selección y no hace nada al pulsarlo", async () => {
    const { reservar } = montar();
    expect(botonReservar()).toHaveAttribute("aria-disabled", "true");
    await pulsar(botonReservar());
    expect(reservar).not.toHaveBeenCalled();
  });

  it("deja elegir seis asientos y avisa al intentar el séptimo", async () => {
    montar();
    for (let numero = 1; numero <= 6; numero++) {
      await pulsar(asiento(`Fila A, asiento ${numero}, libre`));
    }
    expect(screen.getByRole("heading", { name: "6 asientos elegidos" })).toBeInTheDocument();

    await pulsar(asiento("Fila A, asiento 7, libre"));
    expect(avisos()).toHaveTextContent(MENSAJES.maximoSeleccion);
    expect(asiento("Fila A, asiento 7, libre")).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("heading", { name: "6 asientos elegidos" })).toBeInTheDocument();
  });

  it("avisa si se pulsa un asiento ocupado o uno que ya es tuyo, sin elegirlo", async () => {
    montar({
      ok: true,
      valor: salaCon([reservaDe([14], 300, "AUTOMATICO"), reservaDe([20], 300, "TU")]),
    });
    await pulsar(asiento("Fila B, asiento 4, ocupado"));
    expect(avisos()).toHaveTextContent(MENSAJES.asientoOcupado);
    await pulsar(asiento("Fila B, asiento 10, reservado por ti"));
    expect(avisos()).toHaveTextContent(MENSAJES.asientoTuyo);
    expect(screen.getByRole("heading", { name: "Sin asientos seleccionados" })).toBeInTheDocument();
  });
});

describe("SalaReservas · reservar", () => {
  it("envía la selección ordenada y pinta la sala que devuelve el servidor", async () => {
    const tras = salaCon([reservaDe([1, 2], 300, "TU")]);
    const { reservar } = montar(undefined, { reservar: async () => ({ ok: true, valor: tras }) });
    await pulsar(asiento("Fila A, asiento 2, libre"));
    await pulsar(asiento("Fila A, asiento 1, libre"));
    await pulsar(botonReservar());

    expect(reservar).toHaveBeenCalledWith([1, 2]);
    expect(avisos()).toHaveTextContent("Reserva confirmada: A1 · A2.");
    expect(asiento("Fila A, asiento 1, reservado por ti")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Sin asientos seleccionados" })).toBeInTheDocument();

    const tusReservas = screen.getByRole("region", { name: "Tus reservas" });
    const billete = within(tusReservas).getByRole("article", { name: /A1 · A2, vigente/ });
    expect(billete).toHaveTextContent("5:00");
    expect(tusReservas).toHaveTextContent("Te quedan 9 de 10 reservas manuales");
  });

  it("si el asiento ya está ocupado, enseña el aviso y recarga el plano", async () => {
    const recargada = salaCon([reservaDe([1], 300, "TU")]);
    const { reservar, consultar } = montar(undefined, {
      reservar: async () => ({ ok: false, error: MENSAJES.ocupado }),
      consultar: async () => ({ ok: true, valor: recargada }),
    });
    await pulsar(asiento("Fila A, asiento 1, libre"));
    await pulsar(botonReservar());

    expect(reservar).toHaveBeenCalledWith([1]);
    expect(consultar).toHaveBeenCalledTimes(1);
    expect(avisos()).toHaveTextContent("Alguno de los asientos ya está ocupado.");
    expect(asiento("Fila A, asiento 1, reservado por ti")).toBeInTheDocument();
    // El asiento que se ha llevado otro sale de la selección.
    expect(screen.getByRole("heading", { name: "Sin asientos seleccionados" })).toBeInTheDocument();
  });

  it("con el límite de diez reservas alcanzado desactiva Reservar y lo explica", async () => {
    // Caducadas: los asientos están libres, pero las diez cuentan para el límite.
    const diez = Array.from({ length: 10 }, (_, indice) => reservaDe([indice + 1], -60, "TU"));
    montar({ ok: true, valor: salaCon(diez) });
    await pulsar(asiento("Fila C, asiento 1, libre"));
    expect(botonReservar()).toHaveAttribute("aria-disabled", "true");
    expect(screen.getAllByText(MENSAJES.limiteReservas).length).toBeGreaterThan(0);
    expect(screen.getByRole("region", { name: "Tus reservas" })).toHaveTextContent(
      "Te quedan 0 de 10 reservas manuales",
    );
  });

  it("muestra el límite cuando lo decide el servidor", async () => {
    montar(undefined, { reservar: async () => ({ ok: false, error: MENSAJES.limiteReservas }) });
    await pulsar(asiento("Fila D, asiento 5, libre"));
    await pulsar(botonReservar());
    expect(avisos()).toHaveTextContent(MENSAJES.limiteReservas);
  });

  it("si falla la red avisa en español y ofrece consultar de nuevo", async () => {
    const { consultar } = montar(undefined, {
      reservar: async () => {
        throw new TypeError("Failed to fetch");
      },
    });
    await pulsar(asiento("Fila A, asiento 1, libre"));
    await pulsar(botonReservar());

    expect(avisos()).toHaveTextContent(MENSAJES.errorRedReserva);
    expect(avisos()).not.toHaveTextContent("Failed to fetch");
    expect(consultar).not.toHaveBeenCalled();

    await pulsar(screen.getByRole("button", { name: "Consultar de nuevo" }));
    expect(consultar).toHaveBeenCalledTimes(1);
    expect(avisos()).toHaveTextContent(MENSAJES.salaActualizada);
  });

  it("si al consultar de nuevo sigue sin red, lo vuelve a decir", async () => {
    montar(undefined, {
      reservar: async () => {
        throw new TypeError("Failed to fetch");
      },
      consultar: async () => {
        throw new TypeError("Failed to fetch");
      },
    });
    await pulsar(asiento("Fila A, asiento 1, libre"));
    await pulsar(botonReservar());
    await pulsar(screen.getByRole("button", { name: "Consultar de nuevo" }));
    expect(avisos()).toHaveTextContent(MENSAJES.errorRed);
  });
});

describe("SalaReservas · carga", () => {
  it("si la sala no se ha podido leer, lo dice y permite volver a intentarlo", async () => {
    const { consultar } = montar({ ok: false, error: MENSAJES.errorInesperado });
    expect(screen.getByRole("alert")).toHaveTextContent(MENSAJES.errorInesperado);
    expect(screen.queryByRole("group", { name: /Plano de asientos/ })).not.toBeInTheDocument();

    await pulsar(screen.getByRole("button", { name: "Volver a intentar" }));
    expect(consultar).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("group", { name: /Plano de asientos/ })).toBeInTheDocument();
  });

  it("si al reintentar no hay red, muestra el error de conexión", async () => {
    montar(
      { ok: false, error: MENSAJES.errorInesperado },
      {
        consultar: async () => {
          throw new TypeError("Failed to fetch");
        },
      },
    );
    await pulsar(screen.getByRole("button", { name: "Volver a intentar" }));
    expect(screen.getByRole("alert")).toHaveTextContent(MENSAJES.errorRed);
  });

  it("sin reservas, «Tus reservas» lo explica", () => {
    montar();
    expect(screen.getByRole("region", { name: "Tus reservas" })).toHaveTextContent(
      "Todavía no has reservado.",
    );
  });
});

describe("SalaReservas · cuenta atrás", () => {
  it("usa la hora del servidor y libera el asiento al caducar", () => {
    vi.useFakeTimers();
    // El reloj del navegador va diez minutos adelantado: si se usara, la reserva ya habría caducado.
    vi.setSystemTime(Date.parse(AHORA_SERVIDOR) + 10 * 60_000);
    montar({ ok: true, valor: salaCon([reservaDe([7], 3, "TU")]) });
    const tusReservas = screen.getByRole("region", { name: "Tus reservas" });

    expect(within(tusReservas).getByRole("article", { name: /vigente/ })).toHaveTextContent("0:03");
    act(() => vi.advanceTimersByTime(1000));
    expect(within(tusReservas).getByRole("article", { name: /vigente/ })).toHaveTextContent("0:02");

    act(() => vi.advanceTimersByTime(2000));
    expect(within(tusReservas).getByRole("article", { name: /caducada/ })).toHaveTextContent(
      "Caducada",
    );
    expect(asiento("Fila A, asiento 7, libre")).toBeInTheDocument();
  });
});

describe("SalaReservas · foco", () => {
  it("al reservar con el teclado el foco se queda en el botón Reservar", async () => {
    const tras = salaCon([reservaDe([14], 300, "TU")]);
    montar(undefined, { reservar: async () => ({ ok: true, valor: tras }) });
    await pulsar(asiento("Fila B, asiento 4, libre"));
    const boton = botonReservar();
    boton.focus();
    await pulsar(boton);
    expect(asiento("Fila B, asiento 4, reservado por ti")).toBeInTheDocument();
    expect(boton).toHaveFocus();
    expect(boton).toHaveAttribute("aria-disabled", "true");
  });

  it("mientras se envía, el botón no se desactiva con disabled y sigue con el foco", async () => {
    let responder: (resultado: Resultado<Sala>) => void = () => {};
    montar(undefined, {
      reservar: () =>
        new Promise((resolver) => {
          responder = resolver;
        }),
    });
    await pulsar(asiento("Fila B, asiento 4, libre"));
    const boton = botonReservar();
    boton.focus();
    await pulsar(boton);
    expect(boton).toHaveTextContent("Reservando…");
    expect(boton).not.toBeDisabled();
    expect(boton).toHaveFocus();
    await act(async () => responder({ ok: false, error: MENSAJES.ocupado }));
    expect(boton).toHaveFocus();
  });

  it("al quitar un asiento de la lista el foco pasa al siguiente y, con el último, al plano", async () => {
    montar();
    await pulsar(asiento("Fila C, asiento 2, libre"));
    await pulsar(asiento("Fila C, asiento 3, libre"));
    const quitarC2 = screen.getByRole("button", { name: "Quitar el asiento C2" });
    quitarC2.focus();
    await pulsar(quitarC2);
    const quitarC3 = screen.getByRole("button", { name: "Quitar el asiento C3" });
    expect(quitarC3).toHaveFocus();

    await pulsar(quitarC3);
    expect(asiento("Fila C, asiento 3, libre")).toHaveFocus();
    expect(document.body).not.toHaveFocus();
  });

  it("al quitar el último de la lista el foco vuelve al anterior", async () => {
    montar();
    await pulsar(asiento("Fila C, asiento 2, libre"));
    await pulsar(asiento("Fila C, asiento 3, libre"));
    const quitarC3 = screen.getByRole("button", { name: "Quitar el asiento C3" });
    quitarC3.focus();
    await pulsar(quitarC3);
    expect(screen.getByRole("button", { name: "Quitar el asiento C2" })).toHaveFocus();
  });

  it("si «Consultar de nuevo» va bien, el foco pasa al aviso que lo confirma", async () => {
    montar(undefined, {
      reservar: async () => {
        throw new TypeError("Failed to fetch");
      },
    });
    await pulsar(asiento("Fila A, asiento 1, libre"));
    await pulsar(botonReservar());
    const consultarDeNuevo = screen.getByRole("button", { name: "Consultar de nuevo" });
    consultarDeNuevo.focus();
    await pulsar(consultarDeNuevo);
    expect(screen.getByText(MENSAJES.salaActualizada).parentElement).toHaveFocus();
  });

  it("si «Volver a intentar» carga la sala, el foco pasa al aviso y no se pierde", async () => {
    montar({ ok: false, error: MENSAJES.errorInesperado });
    const volver = screen.getByRole("button", { name: "Volver a intentar" });
    volver.focus();
    await pulsar(volver);
    expect(screen.getByText(MENSAJES.salaCargada).parentElement).toHaveFocus();
  });
});

describe("SalaReservas · compradores automáticos", () => {
  const lanzarBoton = () => screen.getByRole("button", { name: /Lanzar/ });
  const avisosCompradores = () => screen.getByRole("status", { name: "Avisos de los compradores" });

  async function pasar(ms: number) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  }

  it("lanza la prueba, pinta la sala del servidor y llama a avanzar a su ritmo", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse(AHORA_SERVIDOR));
    const lanzada = salaConPrueba({}, []);
    const primero = salaConPrueba({ siguiente_en: "2026-11-26T10:00:04.000Z" });
    const { lanzar, avanzar } = montar(undefined, {
      lanzar: async () => ({ ok: true, valor: lanzada }),
      avanzar: async () => ({ ok: true, valor: primero }),
    });

    await pulsar(lanzarBoton());
    expect(lanzar).toHaveBeenCalledWith({
      compradores: 30,
      intervalo_s: 2,
      asientos_por_comprador: 0,
    });
    expect(avisosCompradores()).toHaveTextContent(
      "Prueba lanzada: 30 compradores, uno cada 2 segundos.",
    );
    expect(avanzar).not.toHaveBeenCalled();

    // siguiente_en es dentro de 2 s (hora del servidor).
    await pasar(2000);
    expect(avanzar).toHaveBeenCalledWith(lanzada.prueba?.id);
    expect(asiento("Fila B, asiento 4, ocupado")).toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: "Actividad de compradores" })).getByText(
        /Reservó B4 y B5/,
      ),
    ).toBeInTheDocument();
  });

  it("las reservas de los compradores ocupan el plano pero no salen en «Tus reservas»", () => {
    montar({ ok: true, valor: salaConPrueba({ estado: "COMPLETADA" }) });
    expect(asiento("Fila B, asiento 4, ocupado")).toBeInTheDocument();
    expect(asiento("Fila B, asiento 5, ocupado")).toBeInTheDocument();
    const tusReservas = screen.getByRole("region", { name: "Tus reservas" });
    expect(tusReservas).toHaveTextContent("Todavía no has reservado.");
    expect(within(tusReservas).queryAllByRole("article")).toHaveLength(0);
  });

  it("si un comprador se lleva un asiento elegido, lo quita de la selección y el foco no se pierde", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse(AHORA_SERVIDOR));
    const inicial = salaConPrueba({ siguiente_en: AHORA_SERVIDOR }, []);
    montar(
      { ok: true, valor: inicial },
      { avanzar: async () => ({ ok: true, valor: salaConPrueba() }) },
    );
    await pulsar(asiento("Fila B, asiento 4, libre"));
    const quitar = screen.getByRole("button", { name: "Quitar el asiento B4" });
    quitar.focus();

    await pasar(300);
    expect(screen.queryByRole("button", { name: "Quitar el asiento B4" })).not.toBeInTheDocument();
    expect(asiento("Fila B, asiento 4, ocupado")).toHaveFocus();
    expect(avisos()).toHaveTextContent(
      "Un comprador se ha adelantado: B4 ya no está libre y sale de tu selección.",
    );
  });

  it("al terminar la prueba resume lo que ha pasado", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse(AHORA_SERVIDOR));
    const casi = salaConPrueba({ compradores: 2, siguiente_en: AHORA_SERVIDOR });
    const terminada = salaConPrueba({ compradores: 2, estado: "COMPLETADA" }, [
      intentoDe(1, [14, 15]),
      intentoDe(2, []),
    ]);
    const { avanzar } = montar(
      { ok: true, valor: casi },
      { avanzar: async () => ({ ok: true, valor: terminada }) },
    );
    await pasar(300);
    expect(avisosCompradores()).toHaveTextContent(
      "Prueba terminada: 1 comprador reservó y 1 se quedó sin disponibilidad. Asientos ocupados: 2 de 60.",
    );
    expect(screen.getByText("Terminada")).toBeInTheDocument();
    await pasar(10_000);
    expect(avanzar).toHaveBeenCalledTimes(1);
  });

  it("Detener envía el id de la prueba y lo confirma", async () => {
    const enCurso = salaConPrueba();
    const { detener } = montar(
      { ok: true, valor: enCurso },
      { detener: async () => ({ ok: true, valor: salaConPrueba({ estado: "DETENIDA" }) }) },
    );
    const boton = screen.getByRole("button", { name: /Detener/ });
    boton.focus();
    await pulsar(boton);
    expect(detener).toHaveBeenCalledWith(enCurso.prueba?.id);
    expect(avisosCompradores()).toHaveTextContent(MENSAJES.pruebaDetenida);
    expect(screen.getByText("Detenida")).toBeInTheDocument();
    expect(boton).toHaveFocus();
  });

  it("si el servidor no deja lanzar, lo explica y recarga la sala", async () => {
    const { consultar } = montar(undefined, {
      lanzar: async () => ({ ok: false, error: MENSAJES.pruebaEnCurso }),
      consultar: async () => ({ ok: true, valor: salaConPrueba() }),
    });
    await pulsar(lanzarBoton());
    expect(avisosCompradores()).toHaveTextContent(MENSAJES.pruebaEnCurso);
    expect(consultar).toHaveBeenCalledTimes(1);
    expect(screen.getByText("En curso")).toBeInTheDocument();
  });

  it("si falla la red al lanzar, lo dice en español", async () => {
    montar(undefined, {
      lanzar: async () => {
        throw new TypeError("Failed to fetch");
      },
    });
    await pulsar(lanzarBoton());
    expect(avisosCompradores()).toHaveTextContent(MENSAJES.errorRedPrueba);
    expect(avisosCompradores()).not.toHaveTextContent("Failed to fetch");
  });

  it("si se corta la red durante la prueba avisa, reintenta y retira el aviso al volver", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse(AHORA_SERVIDOR));
    let sinRed = true;
    const { avanzar } = montar(
      { ok: true, valor: salaConPrueba({ siguiente_en: AHORA_SERVIDOR }, []) },
      {
        avanzar: async () => {
          if (sinRed) throw new TypeError("Failed to fetch");
          return { ok: true, valor: salaConPrueba({ siguiente_en: "2026-11-26T10:00:09.000Z" }) };
        },
      },
    );
    await pasar(300);
    expect(avisosCompradores()).toHaveTextContent(MENSAJES.reintentandoCompradores);

    sinRed = false;
    await pasar(3000);
    expect(avanzar).toHaveBeenCalledTimes(2);
    expect(avisosCompradores()).toBeEmptyDOMElement();
    expect(asiento("Fila B, asiento 4, ocupado")).toBeInTheDocument();
  });
});

describe("SalaReservas · prueba que termina sin red", () => {
  it("al cumplir los 5 minutos cambia el aviso de reintento por uno que dice cómo ver el resultado", async () => {
    vi.useFakeTimers();
    // La prueba empezó hace 4 min 58 s y no hay red.
    vi.setSystemTime(Date.parse(AHORA_SERVIDOR) + 298_000);
    const { avanzar } = montar(
      {
        ok: true,
        valor: {
          ...salaConPrueba({ siguiente_en: AHORA_SERVIDOR }, []),
          ahora: new Date(Date.parse(AHORA_SERVIDOR) + 298_000).toISOString(),
        },
      },
      {
        avanzar: async () => {
          throw new TypeError("Failed to fetch");
        },
      },
    );
    const avisosCompradores = () =>
      screen.getByRole("status", { name: "Avisos de los compradores" });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(avisosCompradores()).toHaveTextContent(MENSAJES.reintentandoCompradores);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(avisosCompradores()).toHaveTextContent(MENSAJES.pruebaSinConexion);
    expect(avisosCompradores()).not.toHaveTextContent(MENSAJES.reintentandoCompradores);
    expect(screen.getByText("Detenida")).toBeInTheDocument();
    const llamadas = avanzar.mock.calls.length;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });
    expect(avanzar).toHaveBeenCalledTimes(llamadas);
  });
});

describe("SalaReservas · «Saltar a los asientos»", () => {
  const ENFOCABLES = "a[href], button, input, select, textarea, [tabindex]";

  /** Lo que hace el navegador al seguir el enlace: el siguiente Tab sale desde el destino. */
  function siguienteTabDesde(destino: HTMLElement): HTMLElement | undefined {
    return [...document.querySelectorAll<HTMLElement>(ENFOCABLES)]
      .filter((elemento) => elemento.tabIndex >= 0 && !elemento.hasAttribute("disabled"))
      .find(
        (elemento) =>
          destino.contains(elemento) ||
          Boolean(destino.compareDocumentPosition(elemento) & Node.DOCUMENT_POSITION_FOLLOWING),
      );
  }

  it("el destino es el plano y el siguiente Tab llega al asiento activo, no al panel", () => {
    montar({ ok: true, valor: salaConPrueba() });
    const destino = document.getElementById(ID_PLANO);
    expect(destino).not.toBeNull();
    if (!destino) return;
    expect(
      within(destino).getByRole("group", { name: /Plano de asientos/ }),
    ).toBeInTheDocument();

    // El panel de compradores queda antes del destino: el salto se lo salta.
    const panel = screen.getByRole("region", { name: "Llena la sala." });
    expect(panel.compareDocumentPosition(destino) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    expect(siguienteTabDesde(destino)).toBe(asiento("Fila A, asiento 1, libre"));
  });

  it("si la sala no se ha podido leer, el destino es el aviso de error", () => {
    montar({ ok: false, error: MENSAJES.errorInesperado });
    expect(screen.getByRole("alert")).toHaveAttribute("id", ID_PLANO);
  });
});

describe("SalaReservas · tiempo real entre pestañas", () => {
  async function pasar(ms: number) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  }

  function canal(): OyentesSala {
    if (!enVivo.oyentes) throw new Error("La sala no se ha conectado al tiempo real");
    return enVivo.oyentes;
  }

  const avisoConexion = () => screen.getByRole("status", { name: "Conexión en tiempo real" });

  it("cuando otra pestaña reserva, el plano se actualiza y el asiento sale de la selección", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse(AHORA_SERVIDOR));
    const deOtraPestana = reservaDe([14], 300, "TU");
    const { consultar } = montar(undefined, {
      consultar: async () => ({ ok: true, valor: salaCon([deOtraPestana]) }),
    });
    await pulsar(asiento("Fila B, asiento 4, libre"));
    const elegido = asiento("Fila B, asiento 4, seleccionado");
    elegido.focus();

    act(() => canal().alCambiar({ tabla: "reservas", id: deOtraPestana.id }));
    await pasar(ESPERA_AGRUPAR_MS);

    expect(consultar).toHaveBeenCalledTimes(1);
    expect(asiento("Fila B, asiento 4, reservado por ti")).toHaveFocus();
    expect(screen.getByRole("heading", { name: "Sin asientos seleccionados" })).toBeInTheDocument();
    expect(avisos()).toHaveTextContent(
      "B4 ya está en «Tus reservas»: lo has reservado desde otra pestaña y sale de tu selección.",
    );
    expect(
      within(screen.getByRole("region", { name: "Tus reservas" })).getByRole("article", {
        name: /B4, vigente/,
      }),
    ).toBeInTheDocument();
  });

  it("el aviso de la reserva hecha en esta pestaña no provoca otra lectura", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse(AHORA_SERVIDOR));
    const propia = reservaDe([1], 300, "TU");
    const { consultar } = montar(undefined, {
      reservar: async () => ({ ok: true, valor: salaCon([propia]) }),
    });
    await pulsar(asiento("Fila A, asiento 1, libre"));
    await pulsar(botonReservar());
    act(() => canal().alCambiar({ tabla: "reservas", id: propia.id }));
    await pasar(1000);
    expect(consultar).not.toHaveBeenCalled();
    expect(avisos()).toHaveTextContent("Reserva confirmada: A1.");
  });

  it("si el aviso llega mientras se reserva, no lo confunde con otra pestaña", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse(AHORA_SERVIDOR));
    const propia = reservaDe([1], 300, "TU");
    let responder: (resultado: Resultado<Sala>) => void = () => {};
    const { consultar } = montar(undefined, {
      reservar: () => new Promise((resolver) => (responder = resolver)),
      consultar: async () => ({ ok: true, valor: salaCon([propia]) }),
    });
    await pulsar(asiento("Fila A, asiento 1, libre"));
    await pulsar(botonReservar());
    // Realtime avisa antes de que vuelva la respuesta de la server action.
    act(() => canal().alCambiar({ tabla: "reservas", id: propia.id }));
    await pasar(1000);
    expect(consultar).not.toHaveBeenCalled();

    await act(async () => responder({ ok: true, valor: salaCon([propia]) }));
    await pasar(1000);
    expect(consultar).not.toHaveBeenCalled();
    expect(avisos()).toHaveTextContent("Reserva confirmada: A1.");
    expect(avisos()).not.toHaveTextContent("otra pestaña");
  });

  it("si otra pestaña lanza una prueba, el panel la enseña", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse(AHORA_SERVIDOR));
    const lanzada = salaConPrueba({ intervalo_s: 1, siguiente_en: "2026-11-26T10:00:09.000Z" });
    montar(undefined, { consultar: async () => ({ ok: true, valor: lanzada }) });
    act(() => canal().alCambiar({ tabla: "intentos", id: lanzada.intentos[0].id }));
    await pasar(ESPERA_AGRUPAR_MS);
    expect(screen.getByRole("status", { name: "Avisos de los compradores" })).toHaveTextContent(
      "Prueba lanzada desde otra pestaña: 30 compradores, uno cada segundo.",
    );
    expect(screen.getByText("En curso")).toBeInTheDocument();
  });

  it("sin conexión avisa con discreción, sin mover el foco, y lee la sala cada 5 segundos", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse(AHORA_SERVIDOR));
    const { consultar } = montar();
    expect(avisoConexion()).toBeEmptyDOMElement();
    const primero = asiento("Fila A, asiento 1, libre");
    primero.focus();

    act(() => canal().alEstado("desconectado"));
    expect(avisoConexion()).toHaveTextContent(MENSAJES.sinTiempoReal);
    expect(primero).toHaveFocus();
    expect(within(avisoConexion()).queryByRole("button")).not.toBeInTheDocument();

    await pasar(INTERVALO_SONDEO_MS);
    expect(consultar).toHaveBeenCalledTimes(1);
    await pasar(INTERVALO_SONDEO_MS);
    expect(consultar).toHaveBeenCalledTimes(2);

    act(() => canal().alEstado("conectado"));
    await pasar(0);
    expect(avisoConexion()).toBeEmptyDOMElement();
    expect(primero).toHaveFocus();
    const llamadas = consultar.mock.calls.length;
    await pasar(INTERVALO_SONDEO_MS * 2);
    expect(consultar).toHaveBeenCalledTimes(llamadas);
  });

  it("si la prueba la detiene otra pestaña, no dice que se haya detenido sola", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse(AHORA_SERVIDOR));
    montar(
      { ok: true, valor: salaConPrueba({ siguiente_en: AHORA_SERVIDOR }) },
      {
        avanzar: async () => ({
          ok: true,
          valor: { ...salaConPrueba({ estado: "DETENIDA" }), ahora: "2026-11-26T10:00:30.000Z" },
        }),
      },
    );
    await pasar(300);
    const panel = screen.getByRole("status", { name: "Avisos de los compradores" });
    expect(panel).toHaveTextContent("La prueba se ha detenido desde otra pestaña.");
    expect(panel).not.toHaveTextContent("sola");
  });
});
