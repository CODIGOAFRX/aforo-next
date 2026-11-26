import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MENSAJES, type Resultado, type Sala } from "@/lib/dominio";
import { AHORA_SERVIDOR, reservaDe, salaCon } from "@/test/sala-ejemplo";
import { SalaReservas } from "./SalaReservas";

type Consultar = () => Promise<Resultado<Sala>>;
type Reservar = (asientos: number[]) => Promise<Resultado<Sala>>;

function montar(
  inicial: Resultado<Sala> = { ok: true, valor: salaCon() },
  acciones: { consultar?: Consultar; reservar?: Reservar } = {},
) {
  const consultar = vi.fn<Consultar>(
    acciones.consultar ?? (async () => ({ ok: true, valor: salaCon() })),
  );
  const reservar = vi.fn<Reservar>(acciones.reservar ?? (async () => ({ ok: true, valor: salaCon() })));
  render(<SalaReservas inicial={inicial} consultar={consultar} reservar={reservar} />);
  return { consultar, reservar };
}

const asiento = (nombre: string | RegExp) => screen.getByRole("button", { name: nombre });
const botonReservar = () => screen.getByRole("button", { name: /Reservar 5 minutos/ });
const avisos = () => screen.getByRole("status");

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
