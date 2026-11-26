// @vitest-environment node
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import RootLayout, { metadata } from "./layout";

describe("Layout raíz", () => {
  it("declara el documento en español", () => {
    const html = renderToStaticMarkup(
      <RootLayout>
        <p>contenido</p>
      </RootLayout>,
    );
    expect(html).toContain('<html lang="es">');
    expect(html).toContain("<p>contenido</p>");
  });

  it("tiene título y descripción en español", () => {
    expect(metadata.title).toBe("AFORO — Reservas y compradores automáticos");
    expect(metadata.description).toMatch(/concierto ficticio/);
  });
});
