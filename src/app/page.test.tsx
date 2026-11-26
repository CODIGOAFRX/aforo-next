import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

// La sala real es un componente de servidor asíncrono que lee Supabase; aquí basta con su hueco.
vi.mock("@/components/sala/SalaServidor", () => ({
  SalaServidor: () => <div data-testid="sala">Sala</div>,
  CargandoSala: () => <p role="status">Cargando</p>,
}));

import { ID_PLANO } from "@/components/sala/destino";
import Inicio from "./page";

describe("Página de inicio", () => {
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

  it("tiene la sección del plano con su titular y un enlace que salta al plano", () => {
    render(<Inicio />);
    const seccion = screen.getByRole("region", { name: "Selecciona tus asientos." });
    expect(within(seccion).getByTestId("sala")).toBeInTheDocument();
    // Al plano, no a la sección: el panel de compradores va antes y el Tab no debe pasar por él.
    expect(screen.getByRole("link", { name: "Saltar a los asientos" })).toHaveAttribute(
      "href",
      `#${ID_PLANO}`,
    );
  });
});
