import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AHORA_SERVIDOR, reservaDe } from "@/test/sala-ejemplo";
import { TusReservas } from "./TusReservas";

const AHORA = new Date(AHORA_SERVIDOR);

describe("TusReservas", () => {
  it("sin reservas muestra el estado vacío y las diez disponibles", () => {
    render(<TusReservas reservas={[]} ahora={AHORA} restantes={10} />);
    const bloque = screen.getByRole("region", { name: "Tus reservas" });
    expect(bloque).toHaveTextContent("Todavía no has reservado.");
    expect(bloque).toHaveTextContent("0 vigentes · Te quedan 10 de 10 reservas manuales");
  });

  it("enseña cada reserva con sus asientos, su estado y la cuenta atrás", () => {
    const vigente = reservaDe([11, 12], 125, "TU");
    const caducada = reservaDe([60], -10, "TU");
    render(<TusReservas reservas={[vigente, caducada]} ahora={AHORA} restantes={8} />);

    const primera = screen.getByRole("article", { name: "Reserva de B1 · B2, vigente" });
    expect(within(primera).getByText("Vigente")).toBeInTheDocument();
    expect(primera).toHaveTextContent("2:05");
    expect(primera).toHaveTextContent(`Ref. ${vigente.id.slice(0, 8)}`);

    const segunda = screen.getByRole("article", { name: "Reserva de F10, caducada" });
    expect(within(segunda).getByText("Caducada")).toBeInTheDocument();
    expect(segunda).toHaveTextContent("Asientos liberados");

    expect(screen.getByRole("region", { name: "Tus reservas" })).toHaveTextContent(
      "1 vigente · Te quedan 8 de 10 reservas manuales",
    );
  });

  it("una reserva pasa a caducada justo en su hora de caducar", () => {
    const reserva = reservaDe([5], 0, "TU");
    render(<TusReservas reservas={[reserva]} ahora={AHORA} restantes={9} />);
    expect(screen.getByRole("article", { name: /caducada/ })).toBeInTheDocument();
  });
});
