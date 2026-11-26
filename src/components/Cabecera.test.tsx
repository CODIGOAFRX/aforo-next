import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Cabecera } from "./Cabecera";

describe("Cabecera", () => {
  it("marca la sección actual con aria-current y no las demás", () => {
    render(<Cabecera actual="como-esta-hecho" saltar={{ href: "#contenido", texto: "Saltar" }} />);
    const menu = screen.getByRole("navigation", { name: "Principal" });
    expect(within(menu).getByRole("link", { name: "Cómo está hecho" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(menu).getByRole("link", { name: "La sala" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("en una página sin sección no marca ninguna", () => {
    render(<Cabecera actual={null} saltar={{ href: "#contenido", texto: "Saltar" }} />);
    for (const enlace of within(screen.getByRole("navigation")).getAllByRole("link")) {
      expect(enlace).not.toHaveAttribute("aria-current");
    }
  });

  it("pone el enlace de salto antes de la cabecera, con su destino", () => {
    render(
      <Cabecera actual="sala" saltar={{ href: "#plano", texto: "Saltar a los asientos" }} />,
    );
    const salto = screen.getByRole("link", { name: "Saltar a los asientos" });
    expect(salto).toHaveAttribute("href", "#plano");
    expect(salto.compareDocumentPosition(screen.getByRole("banner"))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it("la marca lleva a la sala", () => {
    render(<Cabecera actual="sala" saltar={{ href: "#plano", texto: "Saltar" }} />);
    expect(screen.getByRole("link", { name: "AFORO, ir a la sala" })).toHaveAttribute("href", "/");
  });
});
