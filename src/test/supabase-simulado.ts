import { vi } from "vitest";
import type { ClienteAforo } from "@/lib/supabase/cliente";

// Datos y cliente simulado para las pruebas: ninguna prueba llama a Supabase de verdad.

export const USUARIO = "6f1c2d3e-4b5a-4c6d-8e7f-0a1b2c3d4e5f";
export const PRUEBA = "1b4e28ba-2fa1-4d2b-883f-0016d3cca427";

export function salaJson() {
  return {
    ahora: "2026-11-26T10:00:00.123456+00:00",
    reservas: [
      {
        id: "r-1",
        user_id: USUARIO,
        asientos: [14, 15],
        origen: "TU",
        creada_en: "2026-11-26T10:00:00.123456+00:00",
        expira_en: "2026-11-26T10:05:00.123456+00:00",
      },
    ],
    prueba: {
      id: PRUEBA,
      user_id: USUARIO,
      compradores: 30,
      intervalo_s: 1,
      asientos_por_comprador: 2,
      completados: 1,
      estado: "EN_CURSO",
      iniciada_en: "2026-11-26T09:59:00+00:00",
      siguiente_en: "2026-11-26T10:00:01+00:00",
    },
    intentos: [
      {
        id: "i-1",
        prueba_id: PRUEBA,
        user_id: USUARIO,
        comprador: 1,
        resultado: "SIN_DISPONIBILIDAD",
        asientos: [],
        creado_en: "2026-11-26T09:59:00+00:00",
      },
    ],
    pruebas_restantes: 4,
    pruebas_disponibles_en: null,
  };
}

interface RespuestaRpc {
  data: unknown;
  error: { code: string; message: string; details: string; hint: string } | null;
}

export function errorSql(code: string, message: string): RespuestaRpc {
  return { data: null, error: { code, message, details: "", hint: "" } };
}

/** Cliente con `rpc` simulado que responde siempre `respuesta`. */
export function clienteRpc(respuesta: RespuestaRpc) {
  const rpc = vi.fn(async () => respuesta);
  return { cliente: { rpc } as unknown as ClienteAforo, rpc };
}
