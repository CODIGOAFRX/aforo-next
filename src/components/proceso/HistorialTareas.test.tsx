import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Historial } from "@/lib/proceso/archivos";
import { resumirHistorial, type TareaConInformes } from "@/lib/proceso/historial";
import { URL_REPOSITORIO } from "@/lib/repositorio";
import { HistorialTareas } from "./HistorialTareas";

const TAREAS: TareaConInformes[] = [
  {
    id: "t04",
    titulo: "Plano y reservas",
    hecha: true,
    rondas: 2,
    informes: [
      { tarea: "t04", ronda: 1, archivo: "t04-ronda1.md", veredicto: "FALLOS", fallos: 2 },
      { tarea: "t04", ronda: 2, archivo: "t04-ronda2.md", veredicto: "APROBADO", fallos: 0 },
    ],
  },
  {
    id: "t06",
    titulo: "Tiempo real",
    hecha: true,
    rondas: 1,
    informes: [
      { tarea: "t06", ronda: 1, archivo: "t06-ronda1.md", veredicto: "APROBADO", fallos: 0 },
    ],
  },
  { id: "t08", titulo: "Publicación", hecha: false, rondas: null, informes: [] },
];

function historial(tareas: TareaConInformes[]): Historial {
  return { tareas, resumen: resumirHistorial(tareas), directrices: [] };
}

describe("HistorialTareas", () => {
  it("resume las cifras del historial", () => {
    render(<HistorialTareas historial={historial(TAREAS)} />);
    const cifra = (texto: string) => screen.getByText(texto).nextElementSibling?.textContent;
    expect(cifra("tareas aprobadas")).toBe("2/3");
    expect(cifra("rondas de revisión hasta aprobarlas")).toBe("3");
    expect(cifra("aprobadas a la primera")).toBe("1");
    expect(cifra("fallos devueltos por testing")).toBe("2");
  });

  it("enseña cada tarea con su estado en texto y enlaza sus informes", () => {
    render(<HistorialTareas historial={historial(TAREAS)} />);
    const filas = within(screen.getByRole("list", { name: "Tareas de PLAN.md" })).getAllByRole(
      "listitem",
    );
    expect(filas).toHaveLength(3);
    expect(filas[0]).toHaveTextContent("Aprobada en 2 rondas");
    expect(filas[1]).toHaveTextContent("Aprobada en 1 ronda");
    expect(filas[2]).toHaveTextContent("Pendiente");
    expect(filas[2]).toHaveTextContent("Sin informes todavía");
    expect(within(filas[0]).getByRole("link", { name: "Ronda 1: 2 fallos" })).toHaveAttribute(
      "href",
      `${URL_REPOSITORIO}/blob/HEAD/docs/informes-testing/t04-ronda1.md`,
    );
    expect(within(filas[0]).getByRole("link", { name: "Ronda 2: aprobado" })).toBeInTheDocument();
  });

  it("una tarea con informes pero sin aprobar sale «En revisión»", () => {
    const enCurso: TareaConInformes = {
      id: "t07",
      titulo: "Pulido",
      hecha: false,
      rondas: null,
      informes: [
        { tarea: "t07", ronda: 1, archivo: "t07-ronda1.md", veredicto: "FALLOS", fallos: 1 },
      ],
    };
    render(<HistorialTareas historial={historial([enCurso])} />);
    expect(screen.getByRole("listitem")).toHaveTextContent("En revisión");
    expect(screen.getByRole("link", { name: "Ronda 1: 1 fallo" })).toBeInTheDocument();
  });

  it("sin tareas, lo dice en vez de pintar una lista vacía", () => {
    render(<HistorialTareas historial={historial([])} />);
    expect(screen.getByRole("note")).toHaveTextContent("PLAN.md todavía no tiene tareas.");
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("si no se pudo leer, lo explica y enlaza las fuentes", () => {
    render(<HistorialTareas historial={null} />);
    expect(screen.getByRole("note")).toHaveTextContent("No se ha podido leer el historial");
    expect(screen.getByRole("link", { name: "PLAN.md" })).toHaveAttribute(
      "href",
      `${URL_REPOSITORIO}/blob/HEAD/PLAN.md`,
    );
    expect(screen.getByRole("link", { name: "docs/informes-testing" })).toHaveAttribute(
      "href",
      `${URL_REPOSITORIO}/tree/HEAD/docs/informes-testing`,
    );
  });
});
