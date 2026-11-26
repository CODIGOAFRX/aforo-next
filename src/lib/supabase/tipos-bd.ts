import type { Intento, Prueba, Reserva } from "@/lib/dominio";

// Tipos de la base de datos en el formato que espera `SupabaseClient<Database>`. Están escritos a
// mano a partir de supabase/migrations/0001_aforo.sql; si cambia el esquema, cambian aquí.

export type Json = string | number | boolean | null | { [clave: string]: Json | undefined } | Json[];

// Los tipos mapeados convierten las interfaces del dominio en tipos de objeto que Supabase acepta
// como filas. Insert y Update quedan vacíos: la escritura directa está cerrada por RLS.
type Fila<T> = { [K in keyof T]: T[K] };
type SinEscritura = Record<string, never>;

export type Database = {
  public: {
    Tables: {
      reservas: { Row: Fila<Reserva>; Insert: SinEscritura; Update: SinEscritura; Relationships: [] };
      pruebas: { Row: Fila<Prueba>; Insert: SinEscritura; Update: SinEscritura; Relationships: [] };
      intentos: {
        Row: Fila<Intento>;
        Insert: SinEscritura;
        Update: SinEscritura;
        Relationships: [
          {
            foreignKeyName: "intentos_prueba_id_fkey";
            columns: ["prueba_id"];
            isOneToOne: false;
            referencedRelation: "pruebas";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      estado_sala: { Args: never; Returns: Json };
      reservar: { Args: { asientos: number[] }; Returns: Json };
      iniciar_prueba: {
        Args: { compradores: number; intervalo_s: number; asientos_por_comprador: number };
        Returns: Json;
      };
      avanzar_prueba: { Args: { prueba_id: string }; Returns: Json };
      detener_prueba: { Args: { prueba_id: string }; Returns: Json };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
