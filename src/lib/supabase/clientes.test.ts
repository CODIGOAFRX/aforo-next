import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const simulado = vi.hoisted(() => ({
  almacen: {
    getAll: vi.fn(() => [{ name: "sb-prueba-auth-token", value: "token" }]),
    set: vi.fn(),
  },
}));

vi.mock("@supabase/ssr", () => ({
  createBrowserClient: vi.fn(() => ({ tipo: "navegador" })),
  createServerClient: vi.fn(() => ({ tipo: "servidor" })),
}));
vi.mock("next/headers", () => ({ cookies: async () => simulado.almacen }));

import { createBrowserClient, createServerClient } from "@supabase/ssr";
import { configuracionSupabase, leerConfiguracionSupabase } from "./config";
import { crearClienteNavegador } from "./navegador";
import { crearClienteServidor } from "./servidor";

type OpcionesServidor = {
  cookies: {
    getAll: () => unknown;
    setAll: (cookies: { name: string; value: string; options: object }[]) => void;
  };
};

describe("configuración de Supabase", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("lee la URL y la clave publishable del entorno", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://supabase.prueba");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "clave-de-prueba");
    expect(configuracionSupabase()).toEqual({
      url: "http://supabase.prueba",
      clave: "clave-de-prueba",
    });
  });

  it("si falta alguna variable lo dice en español", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://supabase.prueba");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
    expect(leerConfiguracionSupabase()).toBeNull();
    expect(() => configuracionSupabase()).toThrow(/Faltan NEXT_PUBLIC_SUPABASE_URL/);
  });
});

describe("clientes", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://supabase.prueba");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "clave-de-prueba");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it("el del navegador usa la URL y la clave del entorno", () => {
    crearClienteNavegador();
    expect(createBrowserClient).toHaveBeenCalledWith("http://supabase.prueba", "clave-de-prueba");
  });

  it("el del servidor lee y escribe las cookies de la petición", async () => {
    await crearClienteServidor();
    const [url, clave, opciones] = vi.mocked(createServerClient).mock.calls[0] as unknown as [
      string,
      string,
      OpcionesServidor,
    ];
    expect([url, clave]).toEqual(["http://supabase.prueba", "clave-de-prueba"]);
    expect(opciones.cookies.getAll()).toEqual([{ name: "sb-prueba-auth-token", value: "token" }]);
    opciones.cookies.setAll([{ name: "sb-prueba-auth-token", value: "nuevo", options: {} }]);
    expect(simulado.almacen.set).toHaveBeenCalledWith("sb-prueba-auth-token", "nuevo", {});
  });

  it("en un componente de servidor, donde no se pueden escribir cookies, no rompe el render", async () => {
    simulado.almacen.set.mockImplementationOnce(() => {
      throw new Error("Cookies can only be modified in a Server Action or Route Handler.");
    });
    await crearClienteServidor();
    const opciones = vi.mocked(createServerClient).mock.calls[0][2] as unknown as OpcionesServidor;
    expect(() =>
      opciones.cookies.setAll([{ name: "sb-prueba-auth-token", value: "nuevo", options: {} }]),
    ).not.toThrow();
  });
});
