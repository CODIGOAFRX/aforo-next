import { describe, expect, it } from "vitest";
import {
  ESPERA_MINIMA_MS,
  describirIntento,
  esperaHastaAvanzar,
  estadoVisiblePrueba,
  finDePrueba,
  formatearHora,
  formatearHoraCorta,
  leerCompradores,
  pruebaEnCurso,
  resumenIntentos,
  unirEtiquetas,
} from "./compradores";
import type { Intento, Prueba } from "./tipos";

const INICIO = "2026-11-26T10:00:00.000Z";
const en = (segundos: number) => new Date(Date.parse(INICIO) + segundos * 1000);

function prueba(cambios: Partial<Prueba> = {}): Prueba {
  return {
    id: "p-1",
    user_id: "u-1",
    compradores: 30,
    intervalo_s: 2,
    asientos_por_comprador: 2,
    completados: 0,
    estado: "EN_CURSO",
    iniciada_en: INICIO,
    siguiente_en: INICIO,
    ...cambios,
  };
}

function intento(cambios: Partial<Intento> = {}): Intento {
  return {
    id: "i-1",
    prueba_id: "p-1",
    user_id: "u-1",
    comprador: 1,
    resultado: "RESERVADO",
    asientos: [14, 15],
    creado_en: INICIO,
    ...cambios,
  };
}

describe("pruebaEnCurso", () => {
  it("está en curso si la base de datos lo dice y no han pasado 5 minutos", () => {
    expect(pruebaEnCurso(prueba(), en(0))).toBe(true);
    expect(pruebaEnCurso(prueba(), en(299.999))).toBe(true);
  });

  it("deja de estarlo justo a los 5 minutos, como now() >= iniciada_en + 5 min en la SQL", () => {
    expect(finDePrueba(prueba()).toISOString()).toBe("2026-11-26T10:05:00.000Z");
    expect(pruebaEnCurso(prueba(), en(300))).toBe(false);
  });

  it("no lo está si no hay prueba o ya terminó", () => {
    expect(pruebaEnCurso(null, en(0))).toBe(false);
    expect(pruebaEnCurso(prueba({ estado: "COMPLETADA" }), en(1))).toBe(false);
    expect(pruebaEnCurso(prueba({ estado: "DETENIDA" }), en(1))).toBe(false);
  });
});

describe("esperaHastaAvanzar", () => {
  it("espera hasta siguiente_en según la hora del servidor", () => {
    expect(esperaHastaAvanzar(prueba({ siguiente_en: en(2).toISOString() }), en(0.5))).toBe(1500);
  });

  it("si ya toca, espera lo mínimo en vez de llamar en bucle", () => {
    expect(esperaHastaAvanzar(prueba({ siguiente_en: en(0).toISOString() }), en(10))).toBe(
      ESPERA_MINIMA_MS,
    );
  });

  it("no espera más allá del final de la prueba", () => {
    const tarde = prueba({ intervalo_s: 5, siguiente_en: en(303).toISOString() });
    expect(esperaHastaAvanzar(tarde, en(299))).toBe(1000);
  });

  it("devuelve null si no hay nada que avanzar", () => {
    expect(esperaHastaAvanzar(null, en(0))).toBeNull();
    expect(esperaHastaAvanzar(prueba({ estado: "COMPLETADA" }), en(0))).toBeNull();
    expect(esperaHastaAvanzar(prueba(), en(300))).toBeNull();
  });
});

describe("estadoVisiblePrueba", () => {
  it("distingue sin prueba, en curso, terminada y detenida", () => {
    expect(estadoVisiblePrueba(null, en(0))).toBe("SIN_PRUEBA");
    expect(estadoVisiblePrueba(prueba(), en(1))).toBe("EN_CURSO");
    expect(estadoVisiblePrueba(prueba({ estado: "COMPLETADA" }), en(1))).toBe("COMPLETADA");
    expect(estadoVisiblePrueba(prueba({ estado: "DETENIDA" }), en(1))).toBe("DETENIDA");
  });

  it("una prueba en curso que pasó de 5 minutos se ve detenida", () => {
    expect(estadoVisiblePrueba(prueba(), en(300))).toBe("DETENIDA");
  });
});

describe("describirIntento y unirEtiquetas", () => {
  it("une los asientos como en español", () => {
    expect(unirEtiquetas([14])).toBe("B4");
    expect(unirEtiquetas([14, 15])).toBe("B4 y B5");
    expect(unirEtiquetas([58, 59, 60])).toBe("F8, F9 y F10");
    expect(unirEtiquetas([])).toBe("");
  });

  it("cuenta lo que reservó cada comprador o que no encontró sitio", () => {
    expect(describirIntento(intento())).toBe("Reservó B4 y B5");
    expect(describirIntento(intento({ resultado: "SIN_DISPONIBILIDAD", asientos: [] }))).toBe(
      "Sin disponibilidad",
    );
  });
});

describe("resumenIntentos", () => {
  it("separa reservas y «Sin disponibilidad»", () => {
    expect(resumenIntentos([])).toEqual({ reservados: 0, sinDisponibilidad: 0 });
    expect(
      resumenIntentos([
        intento(),
        intento({ comprador: 2, asientos: [1, 2] }),
        intento({ comprador: 3, resultado: "SIN_DISPONIBILIDAD", asientos: [] }),
      ]),
    ).toEqual({ reservados: 2, sinDisponibilidad: 1 });
  });
});

describe("leerCompradores", () => {
  it.each([
    ["1", 1],
    ["30", 30],
    [" 12 ", 12],
  ])("acepta %j", (texto, valor) => {
    expect(leerCompradores(texto)).toBe(valor);
  });

  it.each(["", "0", "31", "2.5", "-1", "1e1", "diez"])("rechaza %j", (texto) => {
    expect(leerCompradores(texto)).toBeNull();
  });
});

describe("formatearHora", () => {
  it("da la hora de Madrid, sea cual sea la zona del equipo", () => {
    // En noviembre Madrid va una hora por delante de UTC.
    expect(formatearHora("2026-11-26T10:00:05.000Z")).toBe("11:00:05");
    expect(formatearHoraCorta("2026-11-26T14:30:59.000Z")).toBe("15:30");
  });
});
