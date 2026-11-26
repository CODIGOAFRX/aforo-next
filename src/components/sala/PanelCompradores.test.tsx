import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MENSAJES, type ConfiguracionPrueba, type Sala } from "@/lib/dominio";
import {
  AHORA_SERVIDOR,
  intentoDe,
  reservaDe,
  salaCon,
  salaConPrueba,
} from "@/test/sala-ejemplo";
import { PanelCompradores, type MensajePrueba } from "./PanelCompradores";

const AHORA = new Date(AHORA_SERVIDOR);

function montar(
  sala: Sala = salaCon(),
  opciones: { enviando?: boolean; mensaje?: MensajePrueba | null; ahora?: Date } = {},
) {
  const onLanzar = vi.fn<(configuracion: ConfiguracionPrueba) => void>();
  const onDetener = vi.fn<() => void>();
  render(
    <PanelCompradores
      sala={sala}
      ahora={opciones.ahora ?? AHORA}
      enviando={opciones.enviando ?? false}
      mensaje={opciones.mensaje ?? null}
      onLanzar={onLanzar}
      onDetener={onDetener}
    />,
  );
  return { onLanzar, onDetener };
}

const campoCompradores = () => screen.getByRole("spinbutton", { name: "Compradores" });
const ritmo = () => screen.getByRole("combobox", { name: "Ritmo" });
const grupo = () => screen.getByRole("combobox", { name: "Asientos por comprador" });
const lanzar = () => screen.getByRole("button", { name: /Lanzar/ });
const detener = () => screen.getByRole("button", { name: /Detener|Deteniendo/ });

describe("PanelCompradores · configuración", () => {
  it("parte de 30 compradores, uno cada 2 segundos y grupos aleatorios, como la original", () => {
    montar();
    expect(campoCompradores()).toHaveValue(30);
    expect(ritmo()).toHaveDisplayValue("Uno cada 2 segundos");
    expect(grupo()).toHaveDisplayValue("Aleatorio: de 1 a 3 juntos");
    expect(lanzar()).toHaveAccessibleName("Lanzar 30 compradores");
    expect(screen.getByText("Lista para empezar")).toBeInTheDocument();
  });

  it("ofrece los intervalos 1, 2 y 5 s y los grupos aleatorio, 1 y 2", () => {
    montar();
    expect(within(ritmo()).getAllByRole("option").map((opcion) => opcion.textContent)).toEqual([
      "Uno cada segundo",
      "Uno cada 2 segundos",
      "Uno cada 5 segundos",
    ]);
    expect(within(grupo()).getAllByRole("option").map((opcion) => opcion.textContent)).toEqual([
      "Aleatorio: de 1 a 3 juntos",
      "Un asiento",
      "Dos juntos",
    ]);
  });

  it("lanza con la configuración elegida", () => {
    const { onLanzar } = montar();
    fireEvent.change(campoCompradores(), { target: { value: "12" } });
    fireEvent.change(ritmo(), { target: { value: "1" } });
    fireEvent.change(grupo(), { target: { value: "2" } });
    expect(lanzar()).toHaveAccessibleName("Lanzar 12 compradores");
    fireEvent.click(lanzar());
    expect(onLanzar).toHaveBeenCalledWith({
      compradores: 12,
      intervalo_s: 1,
      asientos_por_comprador: 2,
    });
  });

  it("usa el singular con un comprador", () => {
    montar();
    fireEvent.change(campoCompradores(), { target: { value: "1" } });
    expect(lanzar()).toHaveAccessibleName("Lanzar 1 comprador");
  });

  it.each(["0", "31", "", "2.5"])("con %j compradores avisa y no lanza", (valor) => {
    const { onLanzar } = montar();
    fireEvent.change(campoCompradores(), { target: { value: valor } });
    fireEvent.click(lanzar());
    expect(onLanzar).not.toHaveBeenCalled();
    expect(campoCompradores()).toHaveAttribute("aria-invalid", "true");
    expect(campoCompradores()).toHaveAccessibleDescription(MENSAJES.compradoresInvalidos);
  });

  it("Detener no hace nada sin una prueba en curso", () => {
    const { onDetener } = montar();
    expect(detener()).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(detener());
    expect(onDetener).not.toHaveBeenCalled();
  });
});

describe("PanelCompradores · prueba en curso", () => {
  it("enseña la configuración de la prueba y bloquea los controles sin quitarles el foco", () => {
    const { onLanzar } = montar(salaConPrueba({ compradores: 8, intervalo_s: 5 }));
    expect(screen.getByText("En curso")).toBeInTheDocument();
    expect(campoCompradores()).toHaveValue(8);
    expect(campoCompradores()).toHaveAttribute("readonly");
    expect(ritmo()).toHaveDisplayValue("Uno cada 5 segundos");
    expect(ritmo()).toHaveAttribute("aria-disabled", "true");
    expect(ritmo()).not.toBeDisabled();

    fireEvent.change(ritmo(), { target: { value: "1" } });
    expect(ritmo()).toHaveDisplayValue("Uno cada 5 segundos");

    expect(lanzar()).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(lanzar());
    expect(onLanzar).not.toHaveBeenCalled();
  });

  it("Detener llama a onDetener", () => {
    const { onDetener } = montar(salaConPrueba());
    expect(detener()).not.toHaveAttribute("aria-disabled");
    fireEvent.click(detener());
    expect(onDetener).toHaveBeenCalledTimes(1);
  });

  it("mientras se envía no repite la orden", () => {
    const { onDetener } = montar(salaConPrueba(), { enviando: true });
    expect(detener()).toHaveTextContent("Deteniendo…");
    fireEvent.click(detener());
    expect(onDetener).not.toHaveBeenCalled();
  });

  it("una prueba en curso que pasó de 5 minutos se ve detenida y deja lanzar otra", () => {
    const { onLanzar } = montar(salaConPrueba(), {
      ahora: new Date(Date.parse(AHORA_SERVIDOR) + 5 * 60_000),
    });
    expect(screen.getByText("Detenida")).toBeInTheDocument();
    fireEvent.click(lanzar());
    expect(onLanzar).toHaveBeenCalledTimes(1);
  });

  it("tras recargar con una prueba terminada, los controles parten de su configuración", () => {
    montar(
      salaConPrueba({
        estado: "COMPLETADA",
        compradores: 12,
        intervalo_s: 5,
        asientos_por_comprador: 1,
      }),
    );
    expect(campoCompradores()).toHaveValue(12);
    expect(campoCompradores()).not.toHaveAttribute("readonly");
    expect(ritmo()).toHaveDisplayValue("Uno cada 5 segundos");
    expect(grupo()).toHaveDisplayValue("Un asiento");
    expect(lanzar()).toHaveAccessibleName("Lanzar 12 compradores");
  });

  it("enseña terminada o detenida según lo que diga el servidor", () => {
    montar(salaConPrueba({ estado: "COMPLETADA" }));
    expect(screen.getByText("Terminada")).toBeInTheDocument();
  });
});

describe("PanelCompradores · contadores y actividad", () => {
  it("cuenta asientos ocupados, reservas totales, tuyas, automáticas y pruebas restantes", () => {
    const sala = {
      ...salaConPrueba({}, [intentoDe(2, [1, 2, 3]), intentoDe(1, [14, 15])], [
        reservaDe([30], 300, "TU"),
        reservaDe([40], -10, "TU"),
      ]),
      pruebas_restantes: 3,
    };
    montar(sala);
    const lista = screen.getByLabelText("Contadores de la sala");
    const valor = (nombre: string) =>
      within(lista).getByText(nombre).parentElement?.querySelector("dd")?.textContent;
    expect(valor("Asientos ocupados")).toBe("6 / 60");
    expect(valor("Reservas totales")).toBe("3");
    expect(valor("Tuyas")).toBe("1");
    expect(valor("Automáticas")).toBe("2");
    expect(valor("Pruebas restantes")).toBe("3 / 5");
  });

  it("sin pruebas restantes desactiva Lanzar y dice cuándo se libera la siguiente", () => {
    const { onLanzar } = montar({
      ...salaCon(),
      pruebas_restantes: 0,
      pruebas_disponibles_en: "2026-11-26T14:30:00.000Z",
    });
    expect(lanzar()).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(lanzar());
    expect(onLanzar).not.toHaveBeenCalled();
    expect(
      screen.getByText(/Has usado las cinco pruebas.*a partir de las 15:30\./),
    ).toBeInTheDocument();
  });

  it("sin pruebas todavía, explica qué hacer", () => {
    montar();
    expect(screen.getByText(/Todavía no has lanzado compradores/)).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Actividad de compradores" }),
    ).not.toBeInTheDocument();
  });

  it("con la prueba recién lanzada, espera al primer comprador", () => {
    montar(salaConPrueba({}, []));
    expect(screen.getByText("Esperando al primer comprador…")).toBeInTheDocument();
    expect(screen.getByText("0 / 30 compradores atendidos")).toBeInTheDocument();
  });

  it("lista cada comprador, del último al primero, con lo que consiguió", () => {
    montar(
      salaConPrueba({}, [intentoDe(1, [14, 15]), intentoDe(2, [58, 59, 60]), intentoDe(3, [])]),
    );
    const actividad = screen.getByRole("region", { name: "Actividad de compradores" });
    const filas = within(actividad).getAllByRole("listitem");
    expect(filas.map((fila) => fila.textContent)).toEqual([
      expect.stringContaining("Comprador 3— Sin disponibilidad"),
      expect.stringContaining("Comprador 2✓ Reservó F8, F9 y F10"),
      expect.stringContaining("Comprador 1✓ Reservó B4 y B5"),
    ]);
    expect(within(filas[0]).getByText("11:00:00")).toHaveAttribute(
      "datetime",
      "2026-11-26T10:00:00.000+00:00",
    );
    expect(screen.getByText("3 / 30 compradores atendidos")).toBeInTheDocument();
    expect(screen.getByText("2 reservas · 1 sin disponibilidad")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Compradores atendidos" })).toHaveAttribute(
      "value",
      "3",
    );
  });

  it("enseña el mensaje que le pasa la sala en su región de avisos", () => {
    montar(salaCon(), { mensaje: { tipo: "error", texto: MENSAJES.reintentandoCompradores } });
    expect(screen.getByRole("status", { name: "Avisos de los compradores" })).toHaveTextContent(
      MENSAJES.reintentandoCompradores,
    );
  });
});
