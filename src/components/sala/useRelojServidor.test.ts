import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useRelojServidor } from "./useRelojServidor";

// El reloj del navegador va una hora adelantado respecto al servidor a propósito.
const LOCAL = new Date("2026-11-26T11:00:00.000Z");
const SERVIDOR = "2026-11-26T10:00:00.000+00:00";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(LOCAL);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useRelojServidor", () => {
  it("empieza en la hora del servidor, no en la del navegador", () => {
    const { result } = renderHook(() => useRelojServidor(SERVIDOR));
    expect(result.current.ahora.toISOString()).toBe("2026-11-26T10:00:00.000Z");
  });

  it("avanza un segundo cada segundo manteniendo la hora del servidor", () => {
    const { result } = renderHook(() => useRelojServidor(SERVIDOR));
    act(() => vi.advanceTimersByTime(3000));
    expect(result.current.ahora.toISOString()).toBe("2026-11-26T10:00:03.000Z");
  });

  it("al sincronizar con una sala nueva toma su hora", () => {
    const { result } = renderHook(() => useRelojServidor(SERVIDOR));
    act(() => vi.advanceTimersByTime(2000));
    act(() => result.current.sincronizar("2026-11-26T10:00:10.000+00:00"));
    expect(result.current.ahora.toISOString()).toBe("2026-11-26T10:00:10.000Z");
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current.ahora.toISOString()).toBe("2026-11-26T10:00:11.000Z");
  });

  it("leerAhora da la hora del servidor al milisegundo, entre dos segundos del reloj", () => {
    const { result } = renderHook(() => useRelojServidor(SERVIDOR));
    act(() => vi.advanceTimersByTime(1400));
    expect(result.current.ahora.toISOString()).toBe("2026-11-26T10:00:01.000Z");
    expect(result.current.leerAhora().toISOString()).toBe("2026-11-26T10:00:01.400Z");
  });

  it("sin sala inicial espera a la primera sincronización", () => {
    const { result } = renderHook(() => useRelojServidor(null));
    act(() => vi.advanceTimersByTime(2000));
    expect(result.current.ahora.getTime()).toBe(0);
    act(() => result.current.sincronizar(SERVIDOR));
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current.ahora.toISOString()).toBe("2026-11-26T10:00:01.000Z");
  });
});
