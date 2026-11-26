import { describe, expect, it } from "vitest";
import { MENSAJES } from "@/lib/dominio";
import { PRUEBA, clienteRpc, errorSql, salaJson } from "@/test/supabase-simulado";
import {
  avanzarPrueba,
  detenerPrueba,
  iniciarPrueba,
  leerSala,
  mensajeDeError,
  reservar,
} from "./operaciones";

describe("mensajeDeError", () => {
  it("traduce cada error propio de las funciones SQL al mensaje del dominio", () => {
    expect(mensajeDeError({ code: "AFO00", message: "x" })).toBe(MENSAJES.sinSesion);
    expect(mensajeDeError({ code: "AFO01", message: "x" })).toBe(MENSAJES.seleccionInvalida);
    expect(mensajeDeError({ code: "AFO02", message: "x" })).toBe(MENSAJES.limiteReservas);
    expect(mensajeDeError({ code: "AFO03", message: "x" })).toBe(MENSAJES.ocupado);
    expect(mensajeDeError({ code: "AFO04", message: "x" })).toBe(MENSAJES.configuracionInvalida);
    expect(mensajeDeError({ code: "AFO05", message: "x" })).toBe(MENSAJES.pruebaEnCurso);
    expect(mensajeDeError({ code: "AFO07", message: "x" })).toBe(MENSAJES.pruebaNoEncontrada);
  });

  it("usa el texto con la hora que compone la función SQL para el límite de pruebas", () => {
    const texto = "Has usado las cinco pruebas. Podrás volver a probar a partir de las 15:30.";
    expect(mensajeDeError({ code: "AFO06", message: texto })).toBe(texto);
    expect(mensajeDeError({ code: "AFO06", message: "otra cosa" })).toBe(MENSAJES.limitePruebas);
  });

  it("nunca enseña un error técnico", () => {
    expect(
      mensajeDeError({ code: "42501", message: "permission denied for table reservas" }),
    ).toBe(MENSAJES.errorInesperado);
    expect(mensajeDeError({ code: "", message: "TypeError: fetch failed" })).toBe(
      MENSAJES.errorInesperado,
    );
  });
});

describe("leerSala", () => {
  it("llama a estado_sala y devuelve la sala validada", async () => {
    const { cliente, rpc } = clienteRpc({ data: salaJson(), error: null });
    const resultado = await leerSala(cliente);
    expect(rpc).toHaveBeenCalledWith("estado_sala");
    expect(resultado).toEqual({ ok: true, valor: salaJson() });
  });

  it("si la respuesta no tiene la forma esperada da un error controlado", async () => {
    const { cliente } = clienteRpc({ data: { ahora: "ayer" }, error: null });
    expect(await leerSala(cliente)).toEqual({ ok: false, error: MENSAJES.errorInesperado });
  });

  it("rechaza estados y orígenes que no existen en el dominio", async () => {
    const sala = salaJson();
    const { cliente } = clienteRpc({
      data: { ...sala, reservas: [{ ...sala.reservas[0], origen: "OTRO" }] },
      error: null,
    });
    expect(await leerSala(cliente)).toEqual({ ok: false, error: MENSAJES.errorInesperado });
  });
});

describe("reservar", () => {
  it("valida con zod antes de llamar a Supabase", async () => {
    for (const entrada of [[], [1, 2, 3, 4, 5, 6, 7], [0], [61], [3, 3], "1", null]) {
      const { cliente, rpc } = clienteRpc({ data: salaJson(), error: null });
      expect(await reservar(cliente, entrada)).toEqual({
        ok: false,
        error: MENSAJES.seleccionInvalida,
      });
      expect(rpc).not.toHaveBeenCalled();
    }
  });

  it("llama a la función reservar con los asientos", async () => {
    const { cliente, rpc } = clienteRpc({ data: salaJson(), error: null });
    const resultado = await reservar(cliente, [15, 14]);
    expect(rpc).toHaveBeenCalledWith("reservar", { asientos: [15, 14] });
    expect(resultado.ok).toBe(true);
  });

  it("muestra «Alguno de los asientos ya está ocupado» cuando la función SQL lo decide", async () => {
    const { cliente } = clienteRpc(errorSql("AFO03", "Alguno de los asientos ya está ocupado."));
    expect(await reservar(cliente, [15])).toEqual({ ok: false, error: MENSAJES.ocupado });
  });

  it("muestra el límite de diez reservas", async () => {
    const { cliente } = clienteRpc(errorSql("AFO02", "límite"));
    expect(await reservar(cliente, [15])).toEqual({ ok: false, error: MENSAJES.limiteReservas });
  });
});

describe("iniciarPrueba", () => {
  it("valida la configuración antes de llamar a Supabase", async () => {
    const { cliente, rpc } = clienteRpc({ data: salaJson(), error: null });
    const resultado = await iniciarPrueba(cliente, {
      compradores: 31,
      intervalo_s: 1,
      asientos_por_comprador: 0,
    });
    expect(resultado).toEqual({ ok: false, error: MENSAJES.configuracionInvalida });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("pasa la configuración a iniciar_prueba", async () => {
    const { cliente, rpc } = clienteRpc({ data: salaJson(), error: null });
    const configuracion = { compradores: 30, intervalo_s: 5, asientos_por_comprador: 2 };
    expect((await iniciarPrueba(cliente, configuracion)).ok).toBe(true);
    expect(rpc).toHaveBeenCalledWith("iniciar_prueba", configuracion);
  });

  it("avisa si ya hay una prueba en curso", async () => {
    const { cliente } = clienteRpc(errorSql("AFO05", "Ya hay una prueba en curso."));
    const resultado = await iniciarPrueba(cliente, {
      compradores: 1,
      intervalo_s: 1,
      asientos_por_comprador: 1,
    });
    expect(resultado).toEqual({ ok: false, error: MENSAJES.pruebaEnCurso });
  });
});

describe("avanzarPrueba y detenerPrueba", () => {
  it("rechazan un id que no es uuid sin llamar a Supabase", async () => {
    const { cliente, rpc } = clienteRpc({ data: salaJson(), error: null });
    expect(await avanzarPrueba(cliente, "1")).toEqual({
      ok: false,
      error: MENSAJES.pruebaNoEncontrada,
    });
    expect(await detenerPrueba(cliente, undefined)).toEqual({
      ok: false,
      error: MENSAJES.pruebaNoEncontrada,
    });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("llaman a su función con el id de la prueba", async () => {
    const { cliente, rpc } = clienteRpc({ data: salaJson(), error: null });
    expect((await avanzarPrueba(cliente, PRUEBA)).ok).toBe(true);
    expect(rpc).toHaveBeenLastCalledWith("avanzar_prueba", { prueba_id: PRUEBA });
    expect((await detenerPrueba(cliente, PRUEBA)).ok).toBe(true);
    expect(rpc).toHaveBeenLastCalledWith("detener_prueba", { prueba_id: PRUEBA });
  });

  it("traducen «prueba no encontrada» de la función SQL", async () => {
    const { cliente } = clienteRpc(errorSql("AFO07", "Prueba no encontrada."));
    expect(await avanzarPrueba(cliente, PRUEBA)).toEqual({
      ok: false,
      error: MENSAJES.pruebaNoEncontrada,
    });
  });
});
