import { describe, expect, it } from "vitest";
import {
  applyDiscount,
  discountEndDate,
  discountStatus,
  formatDiscountEnd,
  parsePercent,
  validateDiscountInput,
} from "./discounts";
import { mapVariant, type ProductVariantRow } from "./mapRow";

const base: ProductVariantRow = {
  id: "v1",
  sku: "SKU-1",
  label: "Único",
  price: "200.00",
  compare_at_price: null,
  stock: 5,
  position: 0,
};

describe("mapVariant con descuento por categoría", () => {
  it("sin descuento deja el precio de tienda", () => {
    const v = mapVariant({ ...base, precio_vigente: "200.00", descuento_pct: "0", descuento_hasta: null });
    expect(v.price).toBe(200);
    expect(v.compareAtPrice).toBeUndefined();
    expect(v.discountPercent).toBeUndefined();
  });

  it("con descuento cobra el precio rebajado y tacha el de tienda", () => {
    const v = mapVariant({
      ...base,
      precio_vigente: "170.00",
      descuento_pct: "15.00",
      descuento_hasta: "2026-12-16T06:00:00+00:00",
    });
    expect(v.price).toBe(170);
    expect(v.compareAtPrice).toBe(200);
    expect(v.discountPercent).toBe(15);
    expect(v.discountEndsAt).toBe("2026-12-16T06:00:00+00:00");
  });

  it("si ya había un precio de comparación mayor, se conserva ese", () => {
    const v = mapVariant({ ...base, compare_at_price: "250", precio_vigente: "170", descuento_pct: "15" });
    expect(v.compareAtPrice).toBe(250);
  });

  it("sin las columnas calculadas se comporta como antes", () => {
    const v = mapVariant({ ...base, compare_at_price: "240" });
    expect(v.price).toBe(200);
    expect(v.compareAtPrice).toBe(240);
  });
});

describe("fechas de fin del descuento", () => {
  it("un fin a medianoche cuenta como el día anterior (hora de la tienda)", () => {
    // 16 dic 00:00 en CDMX = 06:00 UTC
    expect(discountEndDate("2026-12-16T06:00:00Z")).toBe("2026-12-15");
    expect(formatDiscountEnd("2026-12-16T06:00:00Z")).toBe("15 de diciembre");
  });

  it("fechas inválidas regresan null", () => {
    expect(discountEndDate("no-es-fecha")).toBeNull();
    expect(formatDiscountEnd("")).toBeNull();
  });
});

describe("estado y validación en el panel", () => {
  const now = new Date("2026-12-10T18:00:00Z");

  it("calcula el estado según el momento", () => {
    const w = { startsAt: "2026-12-10T06:00:00Z", endsAt: "2026-12-16T06:00:00Z", canceladoAt: null };
    expect(discountStatus(w, now)).toBe("vigente");
    expect(discountStatus(w, new Date("2026-12-09T00:00:00Z"))).toBe("programado");
    expect(discountStatus(w, new Date("2026-12-16T06:00:00Z"))).toBe("terminado");
    expect(discountStatus({ ...w, canceladoAt: "2026-12-11T00:00:00Z" }, now)).toBe("cancelado");
  });

  it("aplica el porcentaje y redondea a centavos", () => {
    expect(applyDiscount(200, 15)).toBe(170);
    expect(applyDiscount(99.9, 15)).toBe(84.92);
  });

  it("lee porcentajes válidos", () => {
    expect(parsePercent("15")).toBe(15);
    expect(parsePercent("12.5%")).toBe(12.5);
    expect(parsePercent("12,5")).toBe(12.5);
    expect(parsePercent("0")).toBeNull();
    expect(parsePercent("95")).toBeNull();
    expect(parsePercent("abc")).toBeNull();
  });

  it("valida fechas y campos", () => {
    const ok = validateDiscountInput(
      { categoryId: "c1", percent: "15", nombre: " Buen Fin ", startsAt: "2026-12-10T06:00:00Z", endsAt: "2026-12-16T06:00:00Z" },
      now
    );
    expect(ok).toEqual({
      ok: true,
      value: { categoryId: "c1", porcentaje: 15, nombre: "Buen Fin", startsAt: "2026-12-10T06:00:00.000Z", endsAt: "2026-12-16T06:00:00.000Z" },
    });
    const base = { categoryId: "c1", percent: "15", nombre: "", startsAt: "2026-12-10T06:00:00Z", endsAt: "2026-12-16T06:00:00Z" };
    expect(validateDiscountInput({ ...base, categoryId: "" }, now).ok).toBe(false);
    expect(validateDiscountInput({ ...base, endsAt: "2026-12-09T06:00:00Z" }, now).ok).toBe(false);
    expect(validateDiscountInput({ ...base, startsAt: "2026-12-01T00:00:00Z", endsAt: "2026-12-05T00:00:00Z" }, now).ok).toBe(false);
    expect(validateDiscountInput({ ...base, startsAt: "2026-12-01T00:00:00Z", endsAt: "2026-12-05T00:00:00Z" }, now, false).ok).toBe(true);
  });
});
