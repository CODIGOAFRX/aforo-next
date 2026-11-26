import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./tipos-bd";

/** Cualquiera de los clientes de AFORO (servidor, navegador o proxy). */
export type ClienteAforo = SupabaseClient<Database>;
