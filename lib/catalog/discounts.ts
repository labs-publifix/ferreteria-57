// Descuentos por categoría: textos y fechas que ve el público. El descuento
// termina en un instante exacto (ends_at, exclusivo); para mostrar «hasta el
// 15 de diciembre» se toma el último minuto en que sigue vigente, en hora de
// la tienda (America/Mexico_City).

const TIME_ZONE = "America/Mexico_City";

function lastValidMoment(endsAtIso: string): Date | null {
  const end = new Date(endsAtIso);
  if (Number.isNaN(end.getTime())) return null;
  return new Date(end.getTime() - 60_000);
}

/** «15 de diciembre» (sin año). Null si la fecha no es válida. */
export function formatDiscountEnd(endsAtIso: string): string | null {
  const moment = lastValidMoment(endsAtIso);
  if (!moment) return null;
  return new Intl.DateTimeFormat("es-MX", { timeZone: TIME_ZONE, day: "numeric", month: "long" }).format(moment);
}

/** Último día de vigencia como "YYYY-MM-DD" en hora de la tienda (para priceValidUntil). */
export function discountEndDate(endsAtIso: string): string | null {
  const moment = lastValidMoment(endsAtIso);
  if (!moment) return null;
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(moment);
}

// ---------------------------------------------------------------------
// Panel: estado de cada descuento y validación de lo capturado.
// ---------------------------------------------------------------------

export type DiscountStatus = "programado" | "vigente" | "terminado" | "cancelado";

export const DISCOUNT_STATUS_LABEL: Record<DiscountStatus, string> = {
  programado: "Programado",
  vigente: "Vigente",
  terminado: "Terminado",
  cancelado: "Cancelado",
};

export const DISCOUNT_MIN_PCT = 1;
export const DISCOUNT_MAX_PCT = 90;

export interface DiscountWindow {
  startsAt: string;
  endsAt: string;
  canceladoAt: string | null;
}

export function discountStatus(d: DiscountWindow, now: Date = new Date()): DiscountStatus {
  if (d.canceladoAt) return "cancelado";
  const t = now.getTime();
  if (t < new Date(d.startsAt).getTime()) return "programado";
  if (t >= new Date(d.endsAt).getTime()) return "terminado";
  return "vigente";
}

/** Precio con descuento, redondeado a centavos (misma regla que precio_vigente en la base). */
export function applyDiscount(price: number, percent: number): number {
  return Math.round(price * (1 - percent / 100) * 100) / 100;
}

/** Lee el porcentaje capturado: "15", "15.5", "15%". Null si no es válido. */
export function parsePercent(value: string): number | null {
  const text = value.trim().replace(/%$/, "").replace(",", ".").trim();
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(text)) return null;
  const n = Number(text);
  return n >= DISCOUNT_MIN_PCT && n <= DISCOUNT_MAX_PCT ? n : null;
}

export interface DiscountInput {
  categoryId: string;
  percent: string;
  nombre: string;
  /** Instantes UTC en ISO. */
  startsAt: string;
  endsAt: string;
}

export type DiscountValidation =
  | { ok: true; value: { categoryId: string; porcentaje: number; nombre: string | null; startsAt: string; endsAt: string } }
  | { ok: false; error: string };

/**
 * Reglas del formulario. `isNew` exige que el fin sea futuro (no tiene caso
 * crear un descuento que ya terminó); al editar uno vigente basta con que el
 * fin sea posterior al inicio.
 */
export function validateDiscountInput(input: DiscountInput, now: Date = new Date(), isNew = true): DiscountValidation {
  if (!input.categoryId) return { ok: false, error: "Elige la categoría." };
  const porcentaje = parsePercent(input.percent);
  if (porcentaje === null) {
    return { ok: false, error: `El descuento debe ser un porcentaje entre ${DISCOUNT_MIN_PCT} y ${DISCOUNT_MAX_PCT}.` };
  }
  const nombre = input.nombre.trim();
  if (nombre.length > 80) return { ok: false, error: "El nombre puede tener hasta 80 caracteres." };
  const start = new Date(input.startsAt).getTime();
  const end = new Date(input.endsAt).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return { ok: false, error: "Revisa las fechas de inicio y fin." };
  if (end <= start) return { ok: false, error: "La fecha de fin debe ser posterior a la de inicio." };
  if (isNew && end <= now.getTime()) return { ok: false, error: "La fecha de fin ya pasó." };
  return {
    ok: true,
    value: {
      categoryId: input.categoryId,
      porcentaje,
      nombre: nombre || null,
      startsAt: new Date(start).toISOString(),
      endsAt: new Date(end).toISOString(),
    },
  };
}
