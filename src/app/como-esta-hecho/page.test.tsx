import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Historial } from "@/lib/proceso/archivos";
import { URL_REPOSITORIO } from "@/lib/repositorio";

const leerHistorial = vi.hoisted(() => vi.fn<() => Historial | null>());
vi.mock("@/lib/proceso/archivos", () => ({ leerHistorialDelRepositorio: leerHistorial }));

import ComoEstaHecho, { metadata } from "./page";

const HISTORIAL: Historial = {
  tareas: [
    {
      id: "t01",
      titulo: "Base del proyecto",
      hecha: true,
      rondas: 2,
      informes: [
        { tarea: "t01", ronda: 1, archivo: "t01-ronda1.md", veredicto: "FALLOS", fallos: 1 },
        { tarea: "t01", ronda: 2, archivo: "t01-ronda2.md", veredicto: "APROBADO", fallos: 0 },
      ],
    },
  ],
  resumen: { tareas: 1, aprobadas: 1, rondas: 2, aLaPrimera: 0, informes: 2, fallosDevueltos: 1 },
  directrices: [
    { titulo: "Compilación y pruebas", ids: ["D01", "D02", "D03", "D04", "D05"] },
    { titulo: "Interfaz", ids: ["D17", "D18"] },
  ],
};

beforeEach(() => {
  leerHistorial.mockReset();
  leerHistorial.mockReturnValue(HISTORIAL);
});

describe("Cómo está hecho", () => {
  it("tiene título y descripción propios en español", () => {
    expect(metadata.title).toBe("Cómo está hecho");
    expect(metadata.description).toMatch(/orquestador, develop y testing/);
  });

  it("marca la página en la navegación y lleva el enlace de salto al contenido", () => {
    render(<ComoEstaHecho />);
    expect(screen.getByRole("link", { name: "Cómo está hecho" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Saltar al contenido" })).toHaveAttribute(
      "href",
      "#contenido",
    );
    expect(screen.getByRole("main")).toHaveAttribute("id", "contenido");
  });

  it("explica la decisión en tres pasos: bloquear, releer con now() y decidir", () => {
    render(<ComoEstaHecho />);
    const seccion = screen.getByRole("region", { name: /no es conseguirlo/ });
    const pasos = within(seccion).getAllByRole("heading", { level: 3 });
    expect(pasos.map((paso) => paso.textContent)).toEqual([
      "Bloquear",
      "Volver a leer con now()",
      "Decidir en una transacción",
    ]);
    expect(seccion).toHaveTextContent("pg_advisory_xact_lock");
    expect(seccion).toHaveTextContent("Alguno de los asientos ya está ocupado.");
  });

  it("enseña el extracto de reservar() con su archivo y lo omitido marcado", () => {
    render(<ComoEstaHecho />);
    const codigo = screen.getByRole("region", { name: "Extracto de la función reservar" });
    expect(codigo).toHaveAttribute("tabindex", "0");
    expect(codigo).toHaveTextContent("pg_advisory_xact_lock");
    expect(codigo).toHaveTextContent("…");
    const figura = codigo.closest("figure");
    expect(figura).not.toBeNull();
    expect(figura).toHaveTextContent("supabase/migrations/0001_aforo.sql · reservar()");
    expect(figura).toHaveTextContent("«…» MARCA LO OMITIDO");
  });

  it("el fallo de t04 dice adónde va el foco en cada caso", () => {
    render(<ComoEstaHecho />);
    const fallo = screen.getByText(/el foco caía en el body/);
    expect(fallo).toHaveTextContent("el foco se queda en el botón");
    expect(fallo).toHaveTextContent("el foco pasa al siguiente de la lista");
    expect(fallo).toHaveTextContent("a ese asiento en el plano");
    expect(fallo).toHaveTextContent("el foco pasa al aviso");
  });

  it("explica los tres agentes y enlaza su archivo de instrucciones", () => {
    render(<ComoEstaHecho />);
    const seccion = screen.getByRole("region", { name: /Tres agentes/ });
    for (const [agente, archivo] of [
      ["Orquestador", "CLAUDE.md"],
      ["develop", ".claude/agents/develop.md"],
      ["testing", ".claude/agents/testing.md"],
    ]) {
      expect(within(seccion).getByRole("heading", { name: agente })).toBeInTheDocument();
      expect(within(seccion).getByRole("link", { name: archivo })).toHaveAttribute(
        "href",
        `${URL_REPOSITORIO}/blob/HEAD/${archivo}`,
      );
    }
  });

  it("dibuja el bucle con sus pasos y las dos salidas", () => {
    render(<ComoEstaHecho />);
    const bucle = screen.getByRole("figure", { name: "El bucle de cada tarea" });
    expect(within(bucle).getAllByRole("listitem")).toHaveLength(4);
    expect(bucle).toHaveTextContent("FALLOS");
    expect(bucle).toHaveTextContent("cinco rondas");
    expect(bucle).toHaveTextContent("APROBADO");
  });

  it("cuenta las directrices leídas de DIRECTRICES.md", () => {
    render(<ComoEstaHecho />);
    expect(screen.getByText(/DIRECTRICES\.md reúne 7 reglas/)).toBeInTheDocument();
    expect(screen.getByText("D01–D05")).toBeInTheDocument();
  });

  it("enseña el historial y, si no se pudo leer, lo avisa", () => {
    const { unmount } = render(<ComoEstaHecho />);
    expect(screen.getByRole("link", { name: "Ronda 1: 1 fallo" })).toBeInTheDocument();
    unmount();

    leerHistorial.mockReturnValue(null);
    render(<ComoEstaHecho />);
    const historial = screen.getByRole("region", { name: /Tarea a tarea/ });
    expect(within(historial).getByRole("note")).toHaveTextContent(
      "No se ha podido leer el historial",
    );
    expect(screen.getByText(/DIRECTRICES\.md reúne las reglas/)).toBeInTheDocument();
  });

  it("todos los enlaces a documentos salen de la URL única del repositorio", () => {
    render(<ComoEstaHecho />);
    const externos = screen
      .getAllByRole("link")
      .map((enlace) => enlace.getAttribute("href") ?? "")
      .filter((href) => href.startsWith("http"));
    expect(externos.length).toBeGreaterThan(10);
    for (const href of externos) {
      expect(href.startsWith(`${URL_REPOSITORIO}/`)).toBe(true);
    }
    const documentos = screen.getByRole("region", { name: /en el repositorio/ });
    expect(within(documentos).getByRole("link", { name: "PLAN.md" })).toHaveAttribute(
      "href",
      `${URL_REPOSITORIO}/blob/HEAD/PLAN.md`,
    );
    expect(within(documentos).getByRole("link", { name: "docs/informes-testing" })).toHaveAttribute(
      "href",
      `${URL_REPOSITORIO}/tree/HEAD/docs/informes-testing`,
    );
  });

  it("vuelve a la sala y no conserva textos de la plantilla", () => {
    const { container } = render(<ComoEstaHecho />);
    expect(screen.getByRole("link", { name: "Volver a la sala" })).toHaveAttribute(
      "href",
      "/#asientos",
    );
    expect(container.textContent).not.toMatch(/get started|Deploy Now|Documentation|Templates/i);
  });
});
