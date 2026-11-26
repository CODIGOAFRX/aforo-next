// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Cliente de servidor simulado: se guarda lo que recibe createServerClient para poder llamar a sus
// cookies como lo haría Supabase al abrir la sesión.
const simulado = vi.hoisted(() => ({
  opciones: null as null | {
    cookies: {
      getAll: () => { name: string; value: string }[];
      setAll: (
        cookies: { name: string; value: string; options: { path?: string } }[],
        cabeceras: Record<string, string>,
      ) => void;
    };
  },
  conSesion: false,
  signInAnonymously: vi.fn(),
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn((_url: string, _clave: string, opciones: typeof simulado.opciones) => {
    simulado.opciones = opciones;
    return {
      auth: {
        getClaims: async () =>
          simulado.conSesion
            ? { data: { claims: { sub: "usuario-existente" } }, error: null }
            : { data: null, error: null },
        signInAnonymously: simulado.signInAnonymously,
      },
    };
  }),
}));

import { createServerClient } from "@supabase/ssr";
import { actualizarSesion } from "./proxy";

describe("actualizarSesion", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://supabase.prueba");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "clave-de-prueba");
    simulado.conSesion = false;
    simulado.opciones = null;
    simulado.signInAnonymously.mockReset();
    simulado.signInAnonymously.mockImplementation(async () => {
      simulado.opciones?.cookies.setAll(
        [{ name: "sb-prueba-auth-token", value: "token-nuevo", options: { path: "/" } }],
        { "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0" },
      );
      return { data: { user: { id: "usuario-nuevo" } }, error: null };
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.mocked(createServerClient).mockClear();
  });

  it("sin sesión abre una anónima y devuelve su cookie sin caché compartida", async () => {
    const respuesta = await actualizarSesion(new NextRequest("http://localhost:3000/"));
    expect(simulado.signInAnonymously).toHaveBeenCalledOnce();
    expect(respuesta.cookies.get("sb-prueba-auth-token")?.value).toBe("token-nuevo");
    expect(respuesta.headers.get("Cache-Control")).toContain("no-store");
  });

  it("lee las cookies de la petición", async () => {
    simulado.conSesion = true;
    const peticion = new NextRequest("http://localhost:3000/", {
      headers: { cookie: "sb-prueba-auth-token=token-viejo" },
    });
    await actualizarSesion(peticion);
    expect(simulado.opciones?.cookies.getAll()).toEqual([
      { name: "sb-prueba-auth-token", value: "token-viejo" },
    ]);
  });

  it("con sesión no crea otra ni toca las cookies", async () => {
    simulado.conSesion = true;
    const respuesta = await actualizarSesion(new NextRequest("http://localhost:3000/"));
    expect(simulado.signInAnonymously).not.toHaveBeenCalled();
    expect(respuesta.cookies.getAll()).toEqual([]);
  });

  it("si faltan las variables de entorno deja pasar la petición sin llamar a Supabase", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const respuesta = await actualizarSesion(new NextRequest("http://localhost:3000/"));
    expect(respuesta.status).toBe(200);
    expect(createServerClient).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});
