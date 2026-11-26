import { describe, expect, it } from "vitest";
import { textoPruebaLanzada } from "./compradores";
import {
  cambioConocido,
  cambioDePrueba,
  textoAsientosPerdidos,
  textoPruebaDetenida,
} from "./sincronizacion";
import type { Intento, Origen, Prueba, Reserva, Sala } from "./tipos";

const INICIO = "2026-11-26T10:00:00.000Z";
const en = (segundos: number) => new Date(Date.parse(INICIO) + segundos * 1000);

function reserva(id: string, asientos: number[], origen: Origen, caducaEn = 300): Reserva {
  return {
    id,
    user_id: "u-1",
    asientos,
    origen,
    creada_en: INICIO,
    expira_en: en(caducaEn).toISOString(),
  };
}

function prueba(cambios: Partial<Prueba> = {}): Prueba {
  return {
    id: "p-1",
    user_id: "u-1",
    compradores: 30,
    intervalo_s: 1,
    asientos_por_comprador: 2,
    completados: 0,
    estado: "EN_CURSO",
    iniciada_en: INICIO,
    siguiente_en: INICIO,
    ...cambios,
  };
}

function intento(id: string, asientos: number[]): Intento {
  return {
    id,
    prueba_id: "p-1",
    user_id: "u-1",
    comprador: 1,
    resultado: asientos.length > 0 ? "RESERVADO" : "SIN_DISPONIBILIDAD",
    asientos,
    creado_en: INICIO,
  };
}

function sala(cambios: Partial<Sala> = {}): Sala {
  return {
    ahora: INICIO,
    reservas: [],
    prueba: null,
    intentos: [],
    pruebas_restantes: 5,
    pruebas_disponibles_en: null,
    ...cambios,
  };
}

describe("cambioConocido", () => {
  const vista = sala({ reservas: [reserva("r-1", [4], "TU")], intentos: [intento("i-1", [])] });

  it("reconoce una reserva o un intento que ya están en la sala", () => {
    expect(cambioConocido(vista, { tabla: "reservas", id: "r-1" })).toBe(true);
    expect(cambioConocido(vista, { tabla: "intentos", id: "i-1" })).toBe(true);
  });

  it("no confunde las tablas: un id de reserva no cuenta como intento", () => {
    expect(cambioConocido(vista, { tabla: "intentos", id: "r-1" })).toBe(false);
  });

  it("una fila nueva, un aviso sin id o una sala sin cargar obligan a leer", () => {
    expect(cambioConocido(vista, { tabla: "reservas", id: "r-2" })).toBe(false);
    expect(cambioConocido(vista, { tabla: "reservas", id: null })).toBe(false);
    expect(cambioConocido(null, { tabla: "reservas", id: "r-1" })).toBe(false);
  });
});

describe("textoAsientosPerdidos", () => {
  it("si los ha reservado la misma sesión, dice que ha sido desde otra pestaña", () => {
    expect(textoAsientosPerdidos([14], [reserva("r-1", [14], "TU")], en(1))).toBe(
      "B4 ya está en «Tus reservas»: lo has reservado desde otra pestaña y sale de tu selección.",
    );
    expect(textoAsientosPerdidos([14, 15], [reserva("r-1", [14, 15], "TU")], en(1))).toBe(
      "B4 y B5 ya están en «Tus reservas»: los has reservado desde otra pestaña y salen de tu selección.",
    );
  });

  it("si se los ha llevado un comprador, lo dice", () => {
    expect(textoAsientosPerdidos([14], [reserva("r-1", [14, 15], "AUTOMATICO")], en(1))).toBe(
      "Un comprador se ha adelantado: B4 ya no está libre y sale de tu selección.",
    );
  });

  it("con orígenes mezclados no culpa a nadie en concreto", () => {
    const reservas = [reserva("r-1", [14], "TU"), reserva("r-2", [15], "AUTOMATICO")];
    expect(textoAsientosPerdidos([14, 15], reservas, en(1))).toBe(
      "Alguien se ha adelantado: B4 y B5 ya no están libres y salen de tu selección.",
    );
  });

  it("no cuenta una reserva «TU» caducada sobre el mismo asiento", () => {
    const reservas = [reserva("vieja", [14], "TU", -10), reserva("r-2", [14], "AUTOMATICO")];
    expect(textoAsientosPerdidos([14], reservas, en(1))).toMatch(/^Un comprador/);
  });
});

describe("textoPruebaLanzada", () => {
  it("distingue la prueba lanzada aquí de la lanzada en otra pestaña", () => {
    const configuracion = { compradores: 30, intervalo_s: 1, asientos_por_comprador: 2 } as const;
    expect(textoPruebaLanzada(configuracion)).toBe(
      "Prueba lanzada: 30 compradores, uno cada segundo.",
    );
    expect(textoPruebaLanzada(configuracion, { desdeOtraPestana: true })).toBe(
      "Prueba lanzada desde otra pestaña: 30 compradores, uno cada segundo.",
    );
  });
});

describe("textoPruebaDetenida", () => {
  it("a los 5 minutos justos se ha detenido sola", () => {
    expect(textoPruebaDetenida(prueba({ estado: "DETENIDA" }), en(300))).toBe(
      "La prueba se ha detenido sola al cumplir cinco minutos.",
    );
  });

  it("antes de los 5 minutos la ha detenido otra pestaña", () => {
    expect(textoPruebaDetenida(prueba({ estado: "DETENIDA" }), en(299))).toMatch(
      /^La prueba se ha detenido desde otra pestaña\./,
    );
  });
});

describe("cambioDePrueba", () => {
  it("resume la prueba que pasa de en curso a terminada", () => {
    const aviso = cambioDePrueba(
      prueba(),
      sala({ prueba: prueba({ estado: "COMPLETADA" }), intentos: [intento("i-1", [])] }),
    );
    expect(aviso).toEqual({
      tipo: "exito",
      texto:
        "Prueba terminada: 0 compradores reservaron y 1 se quedó sin disponibilidad. Asientos ocupados: 0 de 60.",
    });
  });

  it("explica por qué se ha detenido según la hora del servidor", () => {
    const detenida = prueba({ estado: "DETENIDA" });
    expect(cambioDePrueba(prueba(), sala({ prueba: detenida, ahora: en(30).toISOString() }))).toEqual({
      tipo: "aviso",
      texto: textoPruebaDetenida(detenida, en(30)),
    });
    expect(
      cambioDePrueba(prueba(), sala({ prueba: detenida, ahora: en(300).toISOString() }))?.texto,
    ).toBe("La prueba se ha detenido sola al cumplir cinco minutos.");
  });

  it("anuncia una prueba nueva en curso que ha lanzado otra pestaña", () => {
    expect(cambioDePrueba(null, sala({ prueba: prueba() }))).toEqual({
      tipo: "exito",
      texto: "Prueba lanzada desde otra pestaña: 30 compradores, uno cada segundo.",
    });
    expect(
      cambioDePrueba(prueba({ id: "vieja", estado: "COMPLETADA" }), sala({ prueba: prueba() }))
        ?.texto,
    ).toMatch(/^Prueba lanzada desde otra pestaña/);
  });

  it("no dice nada si la prueba sigue igual, ya había terminado o no hay prueba", () => {
    expect(cambioDePrueba(prueba(), sala({ prueba: prueba({ completados: 3 }) }))).toBeNull();
    const terminada = prueba({ estado: "COMPLETADA" });
    expect(cambioDePrueba(terminada, sala({ prueba: terminada }))).toBeNull();
    expect(cambioDePrueba(null, sala())).toBeNull();
    // Una prueba que llega ya terminada no se anuncia como lanzada.
    expect(cambioDePrueba(null, sala({ prueba: terminada }))).toBeNull();
    // Ni una «en curso» que ya ha pasado de sus 5 minutos.
    expect(cambioDePrueba(null, sala({ prueba: prueba(), ahora: en(300).toISOString() }))).toBeNull();
  });
});
