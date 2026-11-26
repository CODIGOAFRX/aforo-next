import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { calcularPlano } from "@/lib/dominio";
import { AHORA_SERVIDOR, reservaDe } from "@/test/sala-ejemplo";
import { PlanoAsientos } from "./PlanoAsientos";

const AHORA = new Date(AHORA_SERVIDOR);

function montar(seleccion: number[] = [], reservas = [reservaDe([2], 300, "AUTOMATICO")]) {
  const onAlternar = vi.fn();
  render(
    <PlanoAsientos
      plano={calcularPlano(reservas, AHORA)}
      seleccion={seleccion}
      onAlternar={onAlternar}
    />,
  );
  return { onAlternar };
}

const asiento = (nombre: string) => screen.getByRole("button", { name: nombre });

describe("PlanoAsientos", () => {
  it("agrupa los asientos por filas de la A a la F, con el escenario delante", () => {
    montar();
    const plano = screen.getByRole("group", { name: /escenario está delante de la fila A/ });
    const filas = within(plano).getAllByRole("group");
    expect(filas.map((fila) => fila.getAttribute("aria-label"))).toEqual([
      "Fila A",
      "Fila B",
      "Fila C",
      "Fila D",
      "Fila E",
      "Fila F",
    ]);
    expect(within(filas[1]).getAllByRole("button")).toHaveLength(10);
  });

  it("deja una sola parada de tabulación en el plano", () => {
    montar();
    const enTabulacion = screen
      .getAllByRole("button")
      .filter((boton) => boton.getAttribute("tabindex") === "0");
    expect(enTabulacion).toEqual([asiento("Fila A, asiento 1, libre")]);
  });

  it("con las flechas mueve el foco por el plano", () => {
    montar();
    const a1 = asiento("Fila A, asiento 1, libre");
    a1.focus();
    fireEvent.keyDown(a1, { key: "ArrowRight" });
    expect(asiento("Fila A, asiento 2, ocupado")).toHaveFocus();
    fireEvent.keyDown(document.activeElement as Element, { key: "ArrowDown" });
    const b2 = asiento("Fila B, asiento 2, libre");
    expect(b2).toHaveFocus();
    expect(b2).toHaveAttribute("tabindex", "0");
    expect(a1).toHaveAttribute("tabindex", "-1");
    fireEvent.keyDown(b2, { key: "End" });
    expect(asiento("Fila B, asiento 10, libre")).toHaveFocus();
  });

  it("los asientos ocupados se pueden enfocar pero se anuncian como no disponibles", () => {
    montar();
    const ocupado = asiento("Fila A, asiento 2, ocupado");
    expect(ocupado).not.toBeDisabled();
    expect(ocupado).toHaveAttribute("aria-disabled", "true");
    expect(ocupado).not.toHaveAttribute("aria-pressed");
  });

  it("al pulsar un asiento avisa con sus datos", () => {
    const { onAlternar } = montar();
    fireEvent.click(asiento("Fila C, asiento 5, libre"));
    expect(onAlternar).toHaveBeenCalledWith({ id: 25, fila: "C", numero: 5, estado: "LIBRE" });
  });

  it("los elegidos se marcan como pulsados", () => {
    montar([14]);
    expect(asiento("Fila B, asiento 4, seleccionado")).toHaveAttribute("aria-pressed", "true");
    expect(asiento("Fila B, asiento 5, libre")).toHaveAttribute("aria-pressed", "false");
  });

  it("tiene leyenda con todos los estados", () => {
    montar();
    const leyenda = screen.getByRole("list", { name: "Leyenda del plano" });
    expect(leyenda).toHaveTextContent("Libre");
    expect(leyenda).toHaveTextContent("Tu selección");
    expect(leyenda).toHaveTextContent("Reservado por ti");
    expect(leyenda).toHaveTextContent("Ocupado");
  });
});
