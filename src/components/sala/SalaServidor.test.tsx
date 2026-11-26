import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MENSAJES } from "@/lib/dominio";
import { salaCon } from "@/test/sala-ejemplo";

const simulado = vi.hoisted(() => ({
  consultarSala: vi.fn(),
  reservarAsientos: vi.fn(),
}));
vi.mock("@/app/acciones", () => simulado);
// Fuera de Next no hay petición a la que esperar.
vi.mock("next/server", () => ({ connection: async () => {} }));

import { CargandoSala, SalaServidor } from "./SalaServidor";

describe("SalaServidor", () => {
  it("lee la sala en el servidor y pinta el plano", async () => {
    simulado.consultarSala.mockResolvedValue({ ok: true, valor: salaCon() });
    render(await SalaServidor());
    expect(simulado.consultarSala).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Fila A, asiento 1, libre" })).toBeInTheDocument();
  });

  it("si no puede leerla enseña el error con la opción de reintentar", async () => {
    simulado.consultarSala.mockResolvedValue({ ok: false, error: MENSAJES.sinSesion });
    render(await SalaServidor());
    expect(screen.getByRole("alert")).toHaveTextContent(MENSAJES.sinSesion);
    expect(screen.getByRole("button", { name: "Volver a intentar" })).toBeInTheDocument();
  });
});

describe("CargandoSala", () => {
  it("anuncia que se está preparando la sesión", () => {
    render(<CargandoSala />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Preparando tu sesión y consultando los asientos…",
    );
  });
});
