// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ARCHIVO_EXTRACTO,
  EXTRACTO_SQL,
  esCopiaLiteral,
  trozosDelExtracto,
} from "./extracto";

const MIGRACION = readFileSync(path.join(process.cwd(), ARCHIVO_EXTRACTO), "utf8");

describe("extracto de reservar()", () => {
  it("copia la migración tal cual, con «…» en lo que omite", () => {
    expect(esCopiaLiteral(EXTRACTO_SQL, MIGRACION)).toBe(true);
  });

  it("enseña el bloqueo, la nueva lectura con now() y la escritura", () => {
    expect(EXTRACTO_SQL).toContain("pg_advisory_xact_lock");
    expect(EXTRACTO_SQL).toContain("r.expira_en > now()");
    expect(EXTRACTO_SQL).toContain("insert into public.reservas");
    expect(EXTRACTO_SQL).toContain("order by a.id");
  });

  it("parte el extracto por las líneas de omisión", () => {
    expect(trozosDelExtracto("a\n…\n\n  b\nc\n  …\nd\n…")).toEqual(["a", "  b\nc", "d"]);
  });

  it("detecta una línea retocada, un trozo omitido sin «…» y el orden cambiado", () => {
    const original = "uno\ndos\ntres\ncuatro";
    expect(esCopiaLiteral("uno\n…\ntres", original)).toBe(true);
    expect(esCopiaLiteral("uno\ntres", original)).toBe(false);
    expect(esCopiaLiteral("uno\n…\nTRES", original)).toBe(false);
    expect(esCopiaLiteral("tres\n…\nuno", original)).toBe(false);
  });

  it("acepta el original con saltos de línea de Windows", () => {
    expect(esCopiaLiteral("uno\ndos", "uno\r\ndos\r\n")).toBe(true);
  });
});
