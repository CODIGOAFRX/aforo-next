import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ErrorDePagina from "./error";
import NoEncontrada, { metadata } from "./not-found";

describe("Página no encontrada", () => {
  it("lo explica en español, sin códigos, y lleva a la sala", () => {
    const { container } = render(<NoEncontrada />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Esta filano existe.");
    expect(container.textContent).not.toMatch(/404|not found/i);
    expect(screen.getByRole("link", { name: "Ir a la sala" })).toHaveAttribute("href", "/");
    expect(metadata.title).toBe("Página no encontrada");
  });
});

describe("Página de error", () => {
  it("no enseña el error y permite volver a intentarlo", () => {
    const retry = vi.fn();
    const { container } = render(
      <ErrorDePagina error={new Error("PGRST301 detalle técnico")} retry={retry} />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Vuelve a intentarlo");
    expect(container.textContent).not.toContain("PGRST301");
    fireEvent.click(screen.getByRole("button", { name: "Volver a intentar" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
