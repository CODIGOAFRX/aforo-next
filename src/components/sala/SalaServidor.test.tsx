import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MENSAJES } from "@/lib/dominio";
import { AHORA_SERVIDOR, salaCon, salaConPrueba } from "@/test/sala-ejemplo";

const simulado = vi.hoisted(() => ({
  consultarSala: vi.fn(),
  reservarAsientos: vi.fn(),
  lanzarCompradores: vi.fn(),
  avanzarCompradores: vi.fn(),
  detenerCompradores: vi.fn(),
}));
vi.mock("@/app/acciones", () => simulado);
// Fuera de Next no hay petición a la que esperar.
vi.mock("next/server", () => ({ connection: async () => {} }));
// Las pruebas no abren canales de Realtime.
vi.mock("@/lib/supabase/tiempo-real", () => ({ conectarSala: () => () => {} }));

import { ID_PLANO } from "./destino";
import { CargandoSala, SalaServidor } from "./SalaServidor";

describe("SalaServidor", () => {
  it("lee la sala en el servidor y pinta el plano", async () => {
    simulado.consultarSala.mockResolvedValue({ ok: true, valor: salaCon() });
    render(await SalaServidor());
    expect(simulado.consultarSala).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Fila A, asiento 1, libre" })).toBeInTheDocument();
  });

  it("con una prueba en curso, al recargar recupera su actividad y sigue llamando a avanzar", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse(AHORA_SERVIDOR));
    try {
      const enCurso = salaConPrueba({ completados: 1, siguiente_en: AHORA_SERVIDOR });
      simulado.consultarSala.mockResolvedValue({ ok: true, valor: enCurso });
      simulado.avanzarCompradores.mockResolvedValue({ ok: true, valor: enCurso });
      render(await SalaServidor());

      const actividad = screen.getByRole("region", { name: "Actividad de compradores" });
      expect(actividad).toHaveTextContent("Comprador 1");
      expect(actividad).toHaveTextContent("Reservó B4 y B5");
      expect(screen.getByText("En curso")).toBeInTheDocument();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(300);
      });
      expect(simulado.avanzarCompradores).toHaveBeenCalledWith(enCurso.prueba?.id);
    } finally {
      vi.useRealTimers();
    }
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
    // Mientras carga, «Saltar a los asientos» también tiene destino.
    expect(screen.getByRole("status")).toHaveAttribute("id", ID_PLANO);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Preparando tu sesión y consultando los asientos…",
    );
  });
});
