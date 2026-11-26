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
    expect(metadata.title).toEqual({
      default: "AFORO — Reservas y compradores automáticos",
      template: "%s · AFORO",
    });
    expect(metadata.description).toMatch(/concierto ficticio/);
    expect(metadata.openGraph).toMatchObject({ locale: "es_ES", siteName: "AFORO" });
  });
});
