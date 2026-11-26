import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Inicio from "./page";

describe("Página de inicio provisional", () => {
  it("muestra la cabecera con la marca AFORO", () => {
    render(<Inicio />);
    const cabecera = screen.getByRole("banner");
    expect(within(cabecera).getByText(/^AFORO/)).toBeInTheDocument();
  });

  it("muestra el nombre del concierto ficticio como titular principal", () => {
    render(<Inicio />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Nocturna" }),
    ).toBeInTheDocument();
  });

  it("avisa de que el concierto y la compra son de demostración", () => {
    render(<Inicio />);
    expect(screen.getByRole("note")).toHaveTextContent(
      "Concierto y compra de demostración",
    );
  });

  it("no conserva textos de la plantilla de Next.js", () => {
    const { container } = render(<Inicio />);
    expect(container.textContent).not.toMatch(
      /get started|page\.tsx|Deploy Now|Documentation|Templates|Next\.js/i,
    );
  });
});
