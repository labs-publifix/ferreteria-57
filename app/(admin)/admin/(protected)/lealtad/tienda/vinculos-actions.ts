"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/supabase/requireStaff";
import { mensajeDb } from "@/lib/club57/tienda/server";
import { nombreSinNivel, normalizarNombre } from "@/lib/club57/tienda/normalize";

// Vínculos entre claves de SICAR y cuentas de Club 57. Las usa el panel de
// Compras en tienda, la ficha del cliente (admin y vendedor) y el alta en
// caja. Las reglas (quién puede, clave única, retroactivo de 7 días) viven
// en club57_sicar_vincular().

export interface ClienteSicarBusqueda {
  clave: string;
  nombre: string;
  telefono: string | null;
  correo: string | null;
  vinculado: boolean;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Busca en el catálogo de SICAR por nombre, clave, teléfono o correo. */
export async function buscarClienteSicar(consulta: string): Promise<{ error?: string; clientes?: ClienteSicarBusqueda[] }> {
  const staff = await requireStaff();
  if (!staff) return { error: "No autorizado." };
  const texto = consulta.trim().slice(0, 80);
  if (texto.length < 2) return { clientes: [] };

  const norm = normalizarNombre(texto).replace(/[%_,()]/g, " ").trim();
  const digitos = texto.replace(/\D/g, "");
  const seguro = texto.replace(/[%_,()]/g, " ").trim();
  const filtros = [`clave.ilike.${seguro}%`];
  if (norm) filtros.push(`nombre_norm.ilike.%${norm}%`);
  if (digitos.length >= 4) filtros.push(`telefono.ilike.%${digitos}%`);
  if (seguro.includes("@")) filtros.push(`correo.ilike.%${seguro.toLowerCase()}%`);

  const { data, error } = await staff.supabase
    .from("club57_sicar_clientes")
    .select("clave, nombre, telefono, correo")
    .or(filtros.join(","))
    .order("nombre")
    .limit(15);
  if (error) return { error: "No se pudo buscar en el catálogo de SICAR." };

  const claves = (data ?? []).map((row) => row.clave as string);
  // El vendedor solo ve los vínculos de sus clientes (RLS): para él, una
  // clave de otra cuenta aparece libre y la base rechaza el vínculo.
  const { data: vinculos } = claves.length
    ? await staff.supabase.from("club57_sicar_vinculos").select("clave").in("clave", claves)
    : { data: [] };
  const vinculadas = new Set((vinculos ?? []).map((row) => row.clave as string));

  return {
    clientes: (data ?? []).map((row) => ({
      clave: row.clave as string,
      nombre: nombreSinNivel(row.nombre as string),
      telefono: (row.telefono as string | null) ?? null,
      correo: (row.correo as string | null) ?? null,
      vinculado: vinculadas.has(row.clave as string),
    })),
  };
}

export interface VincularResult {
  error?: string;
  ventas?: number;
  puntos?: number;
  yaVinculada?: boolean;
}

export async function vincularClaveSicar(clave: string, memberId: string): Promise<VincularResult> {
  const staff = await requireStaff();
  if (!staff) return { error: "No autorizado." };
  if (!UUID_RE.test(memberId)) return { error: "Cliente no encontrado." };
  const { data, error } = await staff.supabase.rpc("club57_sicar_vincular", { p_clave: clave, p_member_id: memberId });
  if (error || !data) return { error: mensajeDb(error, "No se pudo vincular la clave.") };
  const resultado = data as { ventas: number; puntos: number; ya_vinculada: boolean };
  revalidatePath(`/admin/lealtad/clientes/${memberId}`);
  revalidatePath(`/admin/vendedor/clientes/${memberId}`);
  revalidatePath("/admin/lealtad/tienda", "layout");
  return { ventas: resultado.ventas, puntos: resultado.puntos, yaVinculada: resultado.ya_vinculada };
}

export async function desvincularClaveSicar(clave: string, memberId: string): Promise<{ error?: string }> {
  const staff = await requireStaff();
  if (!staff || staff.role !== "admin") return { error: "Solo Administrador u Operaciones pueden quitar un vínculo." };
  const { error } = await staff.supabase.rpc("club57_sicar_desvincular", { p_clave: clave });
  if (error) return { error: mensajeDb(error, "No se pudo quitar el vínculo.") };
  revalidatePath(`/admin/lealtad/clientes/${memberId}`);
  revalidatePath(`/admin/vendedor/clientes/${memberId}`);
  revalidatePath("/admin/lealtad/tienda", "layout");
  return {};
}
