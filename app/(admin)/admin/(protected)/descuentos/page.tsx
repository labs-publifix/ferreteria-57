import type { Metadata } from "next";
import { CategoryDiscountsManager, type DiscountCategory, type DiscountRow } from "@/components/admin/CategoryDiscountsManager";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Descuentos por categoría — Panel de administración" };

// Siempre al día: el estado (programado, vigente, terminado) depende de la hora.
export const dynamic = "force-dynamic";

async function loadData(): Promise<{ categories: DiscountCategory[]; discounts: DiscountRow[] }> {
  const supabase = await createClient();
  const [
    { data: categories, error: categoriesError },
    { data: products, error: productsError },
    { data: discounts, error: discountsError },
  ] = await Promise.all([
    supabase.from("categories").select("id, name, active").order("position"),
    supabase.from("products").select("category_id").eq("active", true),
    supabase
      .from("category_discounts")
      .select("id, category_id, nombre, porcentaje, starts_at, ends_at, cancelado_at, created_at")
      .order("starts_at", { ascending: false })
      .limit(200),
  ]);
  if (categoriesError) throw new Error(categoriesError.message);
  if (productsError) throw new Error(productsError.message);
  if (discountsError) throw new Error(discountsError.message);

  const counts = new Map<string, number>();
  for (const product of products ?? []) {
    counts.set(product.category_id, (counts.get(product.category_id) ?? 0) + 1);
  }

  return {
    categories: (categories ?? []).map((c) => ({
      id: c.id,
      name: c.name,
      active: c.active,
      productCount: counts.get(c.id) ?? 0,
    })),
    discounts: (discounts ?? []).map((d) => ({
      id: d.id,
      categoryId: d.category_id,
      nombre: d.nombre,
      porcentaje: Number(d.porcentaje),
      startsAt: d.starts_at,
      endsAt: d.ends_at,
      canceladoAt: d.cancelado_at,
    })),
  };
}

export default async function AdminDescuentosPage() {
  let data: Awaited<ReturnType<typeof loadData>> | null = null;
  let loadError: string | null = null;
  try {
    data = await loadData();
  } catch (err) {
    loadError = `No se pudieron cargar los descuentos: ${err instanceof Error ? err.message : "error desconocido"}`;
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-xl uppercase text-brand-slate sm:text-2xl">Descuentos por categoría</h1>
        <p className="mt-2 max-w-prose font-sans text-sm text-brand-slate/70">
          Aplica un porcentaje de descuento a todos los productos de una categoría durante un periodo. El
          descuento empieza y termina solo, a la hora indicada, y se cobra igual en la tienda, el carrito y el
          checkout.
        </p>
      </div>

      {loadError || !data ? (
        <p role="alert" className="rounded-md bg-red-50 px-4 py-2.5 font-sans text-sm text-red-700">
          {loadError}
        </p>
      ) : (
        <CategoryDiscountsManager categories={data.categories} discounts={data.discounts} />
      )}
    </div>
  );
}
