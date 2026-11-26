import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { MENSAJES } from "@/lib/dominio";
import { USUARIO } from "@/test/supabase-simulado";
import type { ClienteAforo } from "./cliente";
import { asegurarSesion } from "./sesion";

type Claims = { data: { claims: { sub: string } } | null; error: Error | null };
type Anonima = { data: { user: { id: string } | null }; error: Error | null };

function clienteAuth(claims: Claims, anonima: Anonima) {
  const getClaims = vi.fn(async () => claims);
  const signInAnonymously = vi.fn(async () => anonima);
  const cliente = { auth: { getClaims, signInAnonymously } } as unknown as ClienteAforo;
  return { cliente, getClaims, signInAnonymously };
}

const NUEVO = "0e9d8c7b-6a5f-4e4d-9c3b-2a1f0e9d8c7b";

describe("asegurarSesion", () => {
  it("si ya hay sesión la usa y no crea otra", async () => {
    const { cliente, signInAnonymously } = clienteAuth(
      { data: { claims: { sub: USUARIO } }, error: null },
      { data: { user: { id: NUEVO } }, error: null },
    );
    expect(await asegurarSesion(cliente)).toEqual({ ok: true, valor: USUARIO });
    expect(signInAnonymously).not.toHaveBeenCalled();
  });

  it("si no hay sesión abre una anónima", async () => {
    const { cliente, signInAnonymously } = clienteAuth(
      { data: null, error: null },
      { data: { user: { id: NUEVO } }, error: null },
    );
    expect(await asegurarSesion(cliente)).toEqual({ ok: true, valor: NUEVO });
    expect(signInAnonymously).toHaveBeenCalledOnce();
  });

  it("si la sesión guardada ya no vale (token revocado) abre una anónima nueva", async () => {
    const { cliente, signInAnonymously } = clienteAuth(
      { data: null, error: new AuthApiError("Invalid Refresh Token", 400, "refresh_token_not_found") },
      { data: { user: { id: NUEVO } }, error: null },
    );
    expect(await asegurarSesion(cliente)).toEqual({ ok: true, valor: NUEVO });
    expect(signInAnonymously).toHaveBeenCalledOnce();
  });

  it("si Auth no responde no sustituye la sesión del visitante", async () => {
    const { cliente, signInAnonymously } = clienteAuth(
      { data: null, error: new AuthRetryableFetchError("fetch failed", 0) },
      { data: { user: { id: NUEVO } }, error: null },
    );
    expect(await asegurarSesion(cliente)).toEqual({
      ok: false,
      error: MENSAJES.sesionNoDisponible,
    });
    expect(signInAnonymously).not.toHaveBeenCalled();
  });

  it("si no se puede abrir la sesión anónima devuelve un mensaje claro", async () => {
    const { cliente } = clienteAuth(
      { data: null, error: null },
      { data: { user: null }, error: new Error("Anonymous sign-ins are disabled") },
    );
    expect(await asegurarSesion(cliente)).toEqual({
      ok: false,
      error: MENSAJES.sesionNoDisponible,
    });
  });
});
