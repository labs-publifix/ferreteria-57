import type { createClient } from "@/lib/supabase/server";
import { nombreSinNivel } from "./normalize";

export interface ClaveVinculada {
  clave: string;
  nombre: string | null;
}

type Db = Awaited<ReturnType<typeof createClient>>;

/** Claves de SICAR ligadas a un miembro, con el nombre del catálogo. */
export async function clavesDelMiembro(db: Db, memberId: string): Promise<ClaveVinculada[]> {
  const { data: vinculos } = await db.from("club57_sicar_vinculos").select("clave").eq("member_id", memberId).order("created_at");
  const claves = (vinculos ?? []).map((row) => row.clave as string);
  if (claves.length === 0) return [];
  const { data: clientes } = await db.from("club57_sicar_clientes").select("clave, nombre").in("clave", claves);
  const nombres = new Map((clientes ?? []).map((row) => [row.clave as string, nombreSinNivel(row.nombre as string)]));
  return claves.map((clave) => ({ clave, nombre: nombres.get(clave) ?? null }));
}
