import type { Product, ProductVariant, TechnicalSpec } from "@/types/catalog";

// Select reutilizado por lib/catalog/queries.ts (Server Components, vía
// el cliente de servidor) y ProductCatalogProvider (cliente, vía el
// cliente de navegador) — misma forma de fila en ambos lados, así
// mapRowToProduct sirve para los dos sin duplicar el shape.
//
// reviews(rating) no necesita un .eq("reviews.status", "approved") a
// mano: la política RLS de reviews ("select using status = 'approved' or
// is_admin()") ya se aplica sola a esta relación embebida — quien consulta
// sin ser admin solo puede ver aquí las reseñas aprobadas, sin importar
// cuántas pendientes/rechazadas existan de verdad.
//
// precio_vigente, descuento_pct y descuento_hasta son columnas calculadas de
// PostgREST (funciones de Postgres sobre product_variants, ver
// supabase/migrations/20261203010000_descuentos_categoria.sql): el precio de
// tienda con el descuento por categoría vigente, calculado en la base con la
// misma regla con la que se cobra (precio_para).
export const PRODUCT_SELECT =
  "*, categories(slug), product_variants(*, precio_vigente, descuento_pct, descuento_hasta), reviews(rating)";

export interface ProductVariantRow {
  id: string;
  sku: string;
  label: string;
  price: number | string;
  compare_at_price: number | string | null;
  stock: number;
  position: number;
  precio_vigente?: number | string | null;
  descuento_pct?: number | string | null;
  descuento_hasta?: string | null;
}

interface ProductRow {
  id: string;
  slug: string;
  name: string;
  brand: string;
  clave: string | null;
  short_description: string | null;
  technical_specs: TechnicalSpec[] | null;
  images: string[] | null;
  spec_sheet_url: string | null;
  categories: { slug: string } | null;
  product_variants: ProductVariantRow[] | null;
  reviews: { rating: number }[] | null;
  created_at: string;
}

// numeric de Postgres llega serializado como string vía PostgREST (evita
// perder precisión) — Number() lo vuelve a lo que espera ProductVariant.
//
// Con descuento por categoría vigente, `price` es el precio con descuento y el
// tachado es el precio de tienda (o el de comparación capturado, si es mayor):
// ProductCard y PriceTag ya muestran «Ahorra X%» con esos dos datos.
export function mapVariant(row: ProductVariantRow): ProductVariant {
  const storePrice = Number(row.price);
  const compareAtPrice = row.compare_at_price != null ? Number(row.compare_at_price) : undefined;
  const discounted = row.precio_vigente != null ? Number(row.precio_vigente) : storePrice;
  const discountPercent = row.descuento_pct != null ? Number(row.descuento_pct) : 0;

  if (Number.isFinite(discounted) && discounted < storePrice && discountPercent > 0) {
    return {
      id: row.id,
      sku: row.sku,
      label: row.label,
      price: discounted,
      compareAtPrice: Math.max(storePrice, compareAtPrice ?? 0),
      stock: row.stock,
      discountPercent,
      discountEndsAt: row.descuento_hasta ?? undefined,
    };
  }

  return {
    id: row.id,
    sku: row.sku,
    label: row.label,
    price: storePrice,
    compareAtPrice,
    stock: row.stock,
  };
}

// undefined (no 0) cuando no hay reseñas aprobadas: ProductCard y
// ProductPurchasePanel ya ocultan la sección de estrellas con
// `typeof product.rating === "number"` — un producto sin reseñas nunca
// debe verse como si tuviera una calificación de 0.
function computeRating(reviews: { rating: number }[]): { rating?: number; reviewCount?: number } {
  if (reviews.length === 0) return {};
  const sum = reviews.reduce((total, review) => total + review.rating, 0);
  return { rating: sum / reviews.length, reviewCount: reviews.length };
}

export function mapRowToProduct(row: ProductRow): Product {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    brand: row.brand,
    clave: row.clave ?? undefined,
    // Slug de la categoría, no su uuid — ver el comentario en
    // types/catalog.ts sobre por qué Product.categoryId sigue siendo el
    // slug (así /categoria/[slug] y el breadcrumb de /producto/[slug]
    // resuelven la categoría exactamente igual que con el mock anterior).
    categoryId: row.categories?.slug ?? "",
    shortDescription: row.short_description ?? "",
    technicalSpecs: row.technical_specs ?? [],
    images: row.images ?? [],
    specSheetUrl: row.spec_sheet_url ?? undefined,
    variants: (row.product_variants ?? [])
      .slice()
      .sort((a, b) => a.position - b.position)
      .map(mapVariant),
    ...computeRating(row.reviews ?? []),
    createdAt: row.created_at,
  };
}
