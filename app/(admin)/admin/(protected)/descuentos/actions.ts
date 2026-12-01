"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { validateDiscountInput, type DiscountInput } from "@/lib/catalog/discounts";

export interface DiscountActionResult {
  error?: string;
}

// Mismo criterio que el resto del admin: cada Server Action confirma
// is_admin() por su cuenta (admin u operador, los mismos que editan precios).
async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: isAdmin, error } = await supabase.rpc("is_admin");
  if (error || !isAdmin) return null;

  return { supabase, userId: user.id };
}

function describeError(error: { code?: string; message: string }): string {
  // 23P01: el trigger de la base detectó otro descuento en esas fechas.
  if (error.code === "23P01") return error.message;
  if (error.code === "23514") return "Revisa el porcentaje (1 a 90) y que el fin sea posterior al inicio.";
  return `No se pudo guardar el descuento: ${error.message}`;
}

// El formulario captura al minuto: un inicio «ahora» ya quedó unos segundos
// atrás. Un inicio pasado cuenta desde este momento (no se puede rebajar lo
// que ya se vendió) y así tampoco choca con un descuento que se acaba de
// terminar en el mismo minuto.
function notInThePast(iso: string): string {
  const start = new Date(iso).getTime();
  if (Number.isNaN(start)) return iso;
  return new Date(Math.max(start, Date.now())).toISOString();
}

// La tienda (categoría, ficha, carrito, checkout) calcula el precio al vuelo
// en cada visita. El Home se regenera cada hora; se refresca aquí para que un
// descuento que empieza ya se vea de inmediato en los destacados.
function refresh() {
  revalidatePath("/admin/descuentos");
  revalidatePath("/");
}

export async function createCategoryDiscount(input: DiscountInput): Promise<DiscountActionResult> {
  const admin = await requireAdmin();
  if (!admin) return { error: "No autorizado." };

  const checked = validateDiscountInput({ ...input, startsAt: notInThePast(input.startsAt) });
  if (!checked.ok) return { error: checked.error };

  const { error } = await admin.supabase.from("category_discounts").insert({
    category_id: checked.value.categoryId,
    porcentaje: checked.value.porcentaje,
    nombre: checked.value.nombre,
    starts_at: checked.value.startsAt,
    ends_at: checked.value.endsAt,
    created_by: admin.userId,
  });
  if (error) return { error: describeError(error) };

  refresh();
  return {};
}

export async function updateCategoryDiscount(id: string, input: DiscountInput): Promise<DiscountActionResult> {
  const admin = await requireAdmin();
  if (!admin) return { error: "No autorizado." };

  const { data: current, error: readError } = await admin.supabase
    .from("category_discounts")
    .select("id, starts_at, ends_at, cancelado_at")
    .eq("id", id)
    .maybeSingle();
  if (readError) return { error: describeError(readError) };
  if (!current) return { error: "El descuento ya no existe." };
  if (current.cancelado_at) return { error: "Este descuento está cancelado; crea uno nuevo." };
  if (new Date(current.ends_at).getTime() <= Date.now()) return { error: "Este descuento ya terminó; crea uno nuevo." };

  // Uno que ya empezó conserva su inicio (lo vendido con ese precio ya pasó).
  const started = new Date(current.starts_at).getTime() <= Date.now();
  const checked = validateDiscountInput({
    ...input,
    startsAt: started ? current.starts_at : notInThePast(input.startsAt),
  });
  if (!checked.ok) return { error: checked.error };

  const { error } = await admin.supabase
    .from("category_discounts")
    .update({
      category_id: started ? undefined : checked.value.categoryId,
      porcentaje: checked.value.porcentaje,
      nombre: checked.value.nombre,
      starts_at: checked.value.startsAt,
      ends_at: checked.value.endsAt,
    })
    .eq("id", id);
  if (error) return { error: describeError(error) };

  refresh();
  return {};
}

/** Vigente → termina en este momento. Programado → se cancela. */
export async function stopCategoryDiscount(id: string): Promise<DiscountActionResult> {
  const admin = await requireAdmin();
  if (!admin) return { error: "No autorizado." };

  const { data: current, error: readError } = await admin.supabase
    .from("category_discounts")
    .select("id, starts_at, ends_at, cancelado_at")
    .eq("id", id)
    .maybeSingle();
  if (readError) return { error: describeError(readError) };
  if (!current || current.cancelado_at) return { error: "El descuento ya no está activo." };

  const now = new Date();
  if (new Date(current.ends_at).getTime() <= now.getTime()) return { error: "Este descuento ya terminó." };

  const started = new Date(current.starts_at).getTime() <= now.getTime();
  const { error } = await admin.supabase
    .from("category_discounts")
    .update(started ? { ends_at: now.toISOString() } : { cancelado_at: now.toISOString() })
    .eq("id", id);
  if (error) return { error: describeError(error) };

  refresh();
  return {};
}
