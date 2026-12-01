"use client";

import { useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { Button, RatingStars } from "@/components/ui";
import { ClubPriceTag } from "@/components/club57/ClubPriceTag";
import { StockLimitNotice } from "@/components/product/StockLimitNotice";
import type { Product } from "@/types/catalog";
import { formatDiscountEnd } from "@/lib/catalog/discounts";

export function ProductPurchasePanel({ product }: { product: Product }) {
  const { addItem } = useCart();
  const [selectedVariantId, setSelectedVariantId] = useState(
    product.variants[0]?.id
  );
  const [quantity, setQuantity] = useState(1);

  const variant =
    product.variants.find((item) => item.id === selectedVariantId) ??
    product.variants[0];
  const stock = variant?.stock ?? 0;
  const inStock = stock > 0;
  const hasMultipleVariants = product.variants.length > 1;

  // Cambiar de variante puede bajar el tope de stock por debajo de la
  // cantidad ya elegida (p. ej. de "2 baterías" con 4 en existencia a "1
  // batería 4Ah" agotada) — reencuadrar la cantidad para que nunca quede
  // pidiendo más de lo disponible de la variante actual.
  useEffect(() => {
    setQuantity((qty) => Math.max(1, Math.min(qty, stock || 1)));
  }, [stock]);

  function handleQuantityChange(delta: number) {
    setQuantity((qty) => Math.max(1, Math.min(qty + delta, stock)));
  }

  function handleAddToCart() {
    if (!variant || !inStock) return;
    addItem(product, variant.id, quantity);
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        {/* Marca, código y clave en el mismo renglón, mismo formato que
            ProductCard — el código es el de la variante SELECCIONADA
            (`variant`, ya reactivo a selectedVariantId más abajo), así que
            cambia solo al elegir otra presentación, igual que precio y
            stock. La clave es a nivel producto, no cambia con la variante.
            flex-wrap por la misma razón que en ProductCard: en pantallas
            angostas, código y clave pueden bajar a un segundo renglón en
            vez de desbordar. */}
        <p className="flex flex-wrap items-baseline gap-x-1 gap-y-0.5 font-sans text-sm uppercase tracking-wide text-brand-slate/70">
          <span className="truncate">{product.brand}</span>
          {variant?.sku && (
            <span className="shrink-0 whitespace-nowrap normal-case tracking-normal text-brand-slate/60">
              · Cód. {variant.sku}
            </span>
          )}
          {product.clave && (
            <span className="shrink-0 whitespace-nowrap normal-case tracking-normal text-brand-slate/60">
              · Clave {product.clave}
            </span>
          )}
        </p>
        {/* Sin line-clamp: a diferencia de ProductCard (tarjeta compacta),
            esta es la página dedicada del producto — el nombre completo
            siempre se muestra, aunque ocupe varias líneas. */}
        <h1 className="mt-1 font-display text-xl uppercase text-brand-black sm:text-2xl">
          {product.name}
        </h1>
      </div>

      {typeof product.rating === "number" && (
        <div className="flex items-center gap-2">
          <RatingStars value={product.rating} />
          {typeof product.reviewCount === "number" && (
            <span className="font-sans text-sm text-brand-slate">
              ({product.reviewCount}{" "}
              {product.reviewCount === 1 ? "reseña" : "reseñas"})
            </span>
          )}
        </div>
      )}

      <ClubPriceTag variantId={variant?.id} price={variant?.price ?? 0} previousPrice={variant?.compareAtPrice} />
      {variant?.discountEndsAt && formatDiscountEnd(variant.discountEndsAt) && (
        <p className="-mt-2 font-sans text-sm text-brand-slate">
          Precio de promoción válido hasta el {formatDiscountEnd(variant.discountEndsAt)}.
        </p>
      )}

      {hasMultipleVariants && (
        <div>
          <p className="mb-2 font-sans text-sm font-semibold text-brand-black">
            Presentación
          </p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Presentación">
            {product.variants.map((item) => {
              const isSelected = item.id === selectedVariantId;
              const variantInStock = item.stock > 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setSelectedVariantId(item.id)}
                  className={`flex min-h-11 items-center rounded-md border-2 px-4 font-sans text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-slate focus-visible:ring-offset-2 ${
                    isSelected
                      ? "border-brand-orange bg-brand-orange/10 text-brand-black"
                      : "border-brand-slate/30 text-brand-black hover:border-brand-slate"
                  } ${!variantInStock ? "opacity-50" : ""}`}
                >
                  {item.label}
                  {!variantInStock && " (agotado)"}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <p className="flex items-center gap-2 font-sans text-sm font-semibold">
        <span
          className={`size-2 rounded-full ${inStock ? "bg-green-700" : "bg-red-600"}`}
          aria-hidden="true"
        />
        <span className={inStock ? "text-green-700" : "text-red-600"}>
          {inStock ? "En stock" : "Agotado"}
        </span>
      </p>

      {inStock && (
        <div className="flex items-center gap-3">
          <span className="font-sans text-sm text-brand-black">Cantidad:</span>
          <div className="flex items-center rounded-md border border-brand-slate/30">
            <button
              type="button"
              onClick={() => handleQuantityChange(-1)}
              disabled={quantity <= 1}
              aria-label="Disminuir cantidad"
              className="flex size-11 items-center justify-center text-brand-slate hover:bg-brand-gray focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-slate disabled:pointer-events-none disabled:opacity-40"
            >
              <Minus className="size-4" aria-hidden="true" strokeWidth={1.75} />
            </button>
            <span
              className="flex min-w-11 items-center justify-center font-sans text-sm font-semibold text-brand-black"
              aria-live="polite"
            >
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => handleQuantityChange(1)}
              disabled={quantity >= stock}
              aria-label="Aumentar cantidad"
              className="flex size-11 items-center justify-center text-brand-slate hover:bg-brand-gray focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-slate disabled:pointer-events-none disabled:opacity-40"
            >
              <Plus className="size-4" aria-hidden="true" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      )}

      {/* Mismo aviso para dos casos distintos: tope de stock alcanzado
          (available = stock, quantity ya topado) y agotado del todo
          (available = null, no hay stepper que mostrar arriba). */}
      {inStock && quantity >= stock && (
        <StockLimitNotice
          productName={product.name}
          sku={variant?.sku}
          clave={product.clave}
          available={stock}
          desiredQuantity={quantity + 1}
        />
      )}
      {!inStock && (
        <StockLimitNotice
          productName={product.name}
          sku={variant?.sku}
          clave={product.clave}
          available={null}
          desiredQuantity={1}
        />
      )}

      <Button
        type="button"
        variant="primary"
        className="w-full sm:w-auto"
        disabled={!inStock}
        onClick={handleAddToCart}
      >
        {inStock ? "Agregar al carrito" : "Agotado"}
      </Button>
    </div>
  );
}
