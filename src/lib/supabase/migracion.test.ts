// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ASIENTOS_POR_COMPRADOR,
  INTERVALOS_S,
  MAX_ASIENTOS_POR_RESERVA,
  MAX_COMPRADORES,
  MAX_RESERVAS_MANUALES,
  MENSAJES,
  MIN_ASIENTOS_POR_RESERVA,
  MIN_COMPRADORES,
  TOTAL_ASIENTOS,
} from "@/lib/dominio";

// No hay base de datos en las pruebas: se comprueba el texto de la migración para que las reglas del
// SQL y las del dominio no se separen sin que nadie se entere.

const sql = readFileSync(join(process.cwd(), "supabase/migrations/0001_aforo.sql"), "utf8");
const concurrencia = readFileSync(join(process.cwd(), "supabase/pruebas/concurrencia.sql"), "utf8");

function funcion(nombre: string): string {
  const inicio = sql.indexOf(`create function public.${nombre}(`);
  expect(inicio, `falta la función ${nombre}`).toBeGreaterThanOrEqual(0);
  const fin = sql.indexOf("\n$$;", inicio);
  return sql.slice(inicio, fin);
}

const TABLAS = ["reservas", "pruebas", "intentos"];
const OPERACIONES = ["reservar", "iniciar_prueba", "avanzar_prueba", "detener_prueba"];

describe("migración 0001_aforo.sql", () => {
  it("crea las tres tablas con RLS y sólo políticas de lectura de las filas propias", () => {
    for (const tabla of TABLAS) {
      expect(sql).toContain(`create table public.${tabla} (`);
      expect(sql).toContain(`alter table public.${tabla} enable row level security;`);
      expect(sql).toMatch(
        new RegExp(
          `on public\\.${tabla}\\s+for select to authenticated using \\(\\(select auth\\.uid\\(\\)\\) = user_id\\);`,
        ),
      );
    }
    expect(sql).not.toMatch(/using\s*\(\s*true\s*\)/i);
    expect(sql).not.toMatch(/create policy[^;]*for (insert|update|delete|all)\b/i);
    expect(sql).toContain(
      "revoke all on table public.reservas, public.pruebas, public.intentos from public, anon, authenticated;",
    );
    expect(sql).toContain(
      "grant select on table public.reservas, public.pruebas, public.intentos to authenticated;",
    );
  });

  it("las cuatro operaciones son security definer, fijan search_path, usan auth.uid() y bloquean al usuario", () => {
    for (const nombre of OPERACIONES) {
      const cuerpo = funcion(nombre);
      expect(cuerpo).toContain("security definer");
      expect(cuerpo).toContain("set search_path = ''");
      expect(cuerpo).toContain("auth.uid()");
      expect(cuerpo).toContain("pg_advisory_xact_lock(hashtextextended('aforo:' || v_usuario::text, 0))");
      expect(sql).toContain(`grant execute on function public.${nombre}(`);
    }
  });

  it("reservar y avanzar_prueba vuelven a leer las reservas vigentes con now() después del bloqueo", () => {
    for (const nombre of ["reservar", "avanzar_prueba"]) {
      const cuerpo = funcion(nombre);
      const bloqueo = cuerpo.indexOf("pg_advisory_xact_lock");
      const lectura = cuerpo.indexOf("r.expira_en > now()");
      expect(lectura).toBeGreaterThan(bloqueo);
    }
  });

  it("el límite de reservas manuales cuenta también las caducadas", () => {
    const cuerpo = funcion("reservar");
    expect(cuerpo).toContain(
      `(select count(*) from public.reservas r where r.user_id = v_usuario and r.origen = 'TU') >= ${MAX_RESERVAS_MANUALES}`,
    );
  });

  it("los check y las validaciones usan los valores de src/lib/dominio/tipos.ts", () => {
    expect(sql).toContain("check (origen in ('TU', 'AUTOMATICO'))");
    expect(sql).toContain("check (estado in ('EN_CURSO', 'COMPLETADA', 'DETENIDA'))");
    expect(sql).toContain("check (resultado in ('RESERVADO', 'SIN_DISPONIBILIDAD'))");
    expect(sql).toContain(`check (intervalo_s in (${INTERVALOS_S.join(", ")}))`);
    expect(sql).toContain(`check (asientos_por_comprador in (${ASIENTOS_POR_COMPRADOR.join(", ")}))`);
    expect(sql).toContain(`check (compradores between ${MIN_COMPRADORES} and ${MAX_COMPRADORES})`);
    expect(sql).toContain(
      `cardinality(asientos) between ${MIN_ASIENTOS_POR_RESERVA} and ${MAX_ASIENTOS_POR_RESERVA}`,
    );
    expect(sql).toContain(`${TOTAL_ASIENTOS} >= all (asientos)`);

    const reservar = funcion("reservar");
    expect(reservar).toContain(
      `cardinality(v_asientos) not between ${MIN_ASIENTOS_POR_RESERVA} and ${MAX_ASIENTOS_POR_RESERVA}`,
    );
    expect(reservar).toContain(`a.id not between 1 and ${TOTAL_ASIENTOS}`);

    const iniciar = funcion("iniciar_prueba");
    expect(iniciar).toContain(`v_compradores not between ${MIN_COMPRADORES} and ${MAX_COMPRADORES}`);
    expect(iniciar).toContain(`v_intervalo not in (${INTERVALOS_S.join(", ")})`);
    expect(iniciar).toContain(`v_grupo not in (${ASIENTOS_POR_COMPRADOR.join(", ")})`);
  });

  it("cada error propio lleva el mismo texto que el dominio", () => {
    const errores: [string, string][] = [
      ["AFO00", MENSAJES.sinSesion],
      ["AFO01", MENSAJES.seleccionInvalida],
      ["AFO02", MENSAJES.limiteReservas],
      ["AFO03", MENSAJES.ocupado],
      ["AFO04", MENSAJES.configuracionInvalida],
      ["AFO05", MENSAJES.pruebaEnCurso],
      ["AFO07", MENSAJES.pruebaNoEncontrada],
    ];
    for (const [codigo, mensaje] of errores) {
      expect(sql).toMatch(
        new RegExp(`errcode = '${codigo}',\\s+message = '${mensaje.replace(/[.()]/g, "\\$&")}'`),
      );
    }
    expect(sql).toContain("message = 'Has usado las cinco pruebas. Podrás volver a probar a partir de las '");
  });

  it("publica reservas e intentos en Realtime", () => {
    expect(sql).toContain("alter publication supabase_realtime add table public.reservas, public.intentos;");
  });

  it("va entera en una transacción para poder pegarla de una vez", () => {
    expect(sql.trimStart().startsWith("--")).toBe(true);
    expect(sql).toMatch(/^begin;$/m);
    expect(sql.trimEnd().endsWith("commit;")).toBe(true);
  });
});

describe("script de concurrencia", () => {
  it("simula un usuario con sesión y llama dos veces a reservar con el mismo asiento", () => {
    expect(concurrencia).toContain("'request.jwt.claims'");
    expect(concurrencia).toContain("set local role authenticated;");
    expect(concurrencia).toContain("public.reservar(array[14, 15])");
    expect(concurrencia).toContain("public.reservar(array[15, 16])");
    expect(concurrencia).toContain("CORRECTO: una reserva y un error de ocupado");
  });
});
