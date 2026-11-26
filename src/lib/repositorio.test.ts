import { describe, expect, it } from "vitest";
import { URL_REPOSITORIO, enlaceArchivo, enlaceCarpeta } from "./repositorio";

describe("enlaces al repositorio", () => {
  it("enlaza un archivo en la rama por defecto", () => {
    expect(enlaceArchivo("PLAN.md")).toBe(`${URL_REPOSITORIO}/blob/HEAD/PLAN.md`);
    expect(enlaceArchivo(".claude/agents/testing.md")).toBe(
      `${URL_REPOSITORIO}/blob/HEAD/.claude/agents/testing.md`,
    );
  });

  it("enlaza una carpeta y no duplica las barras", () => {
    expect(enlaceCarpeta("/docs/informes-testing/")).toBe(
      `${URL_REPOSITORIO}/tree/HEAD/docs/informes-testing`,
    );
  });

  it("sale todo de una única URL base sin barra final", () => {
    expect(URL_REPOSITORIO).toMatch(/^https:\/\/github\.com\/[^/]+\/[^/]+$/);
  });

  it("apunta al repositorio público del proyecto", () => {
    expect(URL_REPOSITORIO).toBe("https://github.com/CODIGOAFRX/aforo-next");
    expect(enlaceArchivo("README.md")).toBe(
      "https://github.com/CODIGOAFRX/aforo-next/blob/HEAD/README.md",
    );
  });
});
