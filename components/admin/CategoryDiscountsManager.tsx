"use client";

import { useId, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Percent } from "lucide-react";
import { Button, ConfirmDialog, DateTimePicker, Select } from "@/components/ui";
import { formatPrice } from "@/lib/formatPrice";
import { mexicoCityInputValueToUtcIso, utcIsoToMexicoCityInputValue } from "@/lib/popup/timezone";
import {
  applyDiscount,
  DISCOUNT_MAX_PCT,
  DISCOUNT_MIN_PCT,
  DISCOUNT_STATUS_LABEL,
  discountStatus,
  parsePercent,
  type DiscountStatus,
} from "@/lib/catalog/discounts";
import {
  createCategoryDiscount,
  stopCategoryDiscount,
  updateCategoryDiscount,
} from "@/app/(admin)/admin/(protected)/descuentos/actions";
import { describeActionFailure } from "@/lib/admin/describeActionFailure";

export interface DiscountCategory {
  id: string;
  name: string;
  active: boolean;
  /** Productos activos de la categoría. */
  productCount: number;
}

export interface DiscountRow {
  id: string;
  categoryId: string;
  nombre: string | null;
  porcentaje: number;
  startsAt: string;
  endsAt: string;
  canceladoAt: string | null;
}

const inputClass =
  "w-full rounded-md border border-brand-slate/30 px-4 py-2.5 font-sans text-sm text-brand-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-slate";
const labelClass = "mb-1.5 block font-sans text-sm font-medium text-brand-black";

const QUICK_PERCENTS = [10, 15, 20, 25, 30];
/** Precio de ejemplo para la vista previa del descuento. */
const SAMPLE_PRICE = 200;

const STATUS_CLASS: Record<DiscountStatus, string> = {
  vigente: "bg-green-100 text-green-800",
  programado: "bg-brand-slate/10 text-brand-slate",
  terminado: "bg-brand-gray text-brand-slate/70",
  cancelado: "bg-brand-gray text-brand-slate/70",
};

const STATUS_ORDER: Record<DiscountStatus, number> = { vigente: 0, programado: 1, terminado: 2, cancelado: 3 };

interface FormValues {
  categoryId: string;
  percent: string;
  nombre: string;
  startsAtInput: string;
  endsAtInput: string;
}

// Empieza ahora y termina en 7 días a las 23:59 (hora de la tienda): el
// admin ajusta desde ahí en vez de capturar fecha y hora desde cero.
function defaultValues(): FormValues {
  const now = new Date();
  const inAWeek = utcIsoToMexicoCityInputValue(new Date(now.getTime() + 7 * 86_400_000).toISOString());
  return {
    categoryId: "",
    percent: "",
    nombre: "",
    startsAtInput: utcIsoToMexicoCityInputValue(now.toISOString()),
    endsAtInput: `${inAWeek.slice(0, 10)}T23:59`,
  };
}

function formatWhen(iso: string): string {
  return new Intl.DateTimeFormat("es-MX", {
    timeZone: "America/Mexico_City",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

function formatPercent(value: number): string {
  return `${Number.isInteger(value) ? value : value.toFixed(2).replace(/0$/, "")}%`;
}

export function CategoryDiscountsManager({
  categories,
  discounts,
}: {
  categories: DiscountCategory[];
  discounts: DiscountRow[];
}) {
  const router = useRouter();
  const [values, setValues] = useState<FormValues>(defaultValues);
  const [editing, setEditing] = useState<DiscountRow | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [stopTarget, setStopTarget] = useState<DiscountRow | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  // Se recalcula con cada refresco de datos (después de guardar o detener).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const now = useMemo(() => new Date(), [discounts]);

  const percentId = useId();
  const nombreId = useId();
  const startsAtId = useId();
  const endsAtId = useId();
  const categoryLabelId = useId();

  const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const categoryOptions = categories.map((c) => ({
    value: c.id,
    label: `${c.name}${c.active ? "" : " (inactiva)"} · ${c.productCount} ${c.productCount === 1 ? "producto" : "productos"}`,
  }));

  const rows = useMemo(
    () =>
      discounts
        .map((d) => ({ ...d, status: discountStatus(d, now) }))
        .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || b.startsAt.localeCompare(a.startsAt)),
    [discounts, now]
  );

  const editingStarted = editing ? new Date(editing.startsAt).getTime() <= now.getTime() : false;
  const percent = parsePercent(values.percent);
  const selectedCategory = categoryById.get(values.categoryId);

  function resetForm() {
    setEditing(null);
    setValues(defaultValues());
    setFormError(null);
  }

  function startEditing(row: DiscountRow) {
    setEditing(row);
    setFormError(null);
    setValues({
      categoryId: row.categoryId,
      percent: String(row.porcentaje),
      nombre: row.nombre ?? "",
      startsAtInput: utcIsoToMexicoCityInputValue(row.startsAt),
      endsAtInput: utcIsoToMexicoCityInputValue(row.endsAt),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    setNotice(null);
    if (!values.categoryId) return setFormError("Elige la categoría.");
    if (percent === null) {
      return setFormError(`Escribe un porcentaje entre ${DISCOUNT_MIN_PCT} y ${DISCOUNT_MAX_PCT}.`);
    }
    if (!values.startsAtInput || !values.endsAtInput) return setFormError("Elige las fechas de inicio y fin.");

    const input = {
      categoryId: values.categoryId,
      percent: values.percent,
      nombre: values.nombre,
      startsAt: mexicoCityInputValueToUtcIso(values.startsAtInput),
      endsAt: mexicoCityInputValueToUtcIso(values.endsAtInput),
    };

    setIsSubmitting(true);
    try {
      const result = editing ? await updateCategoryDiscount(editing.id, input) : await createCategoryDiscount(input);
      if (result.error) {
        setFormError(result.error);
        return;
      }
      setNotice(editing ? "Descuento actualizado." : "Descuento guardado.");
      resetForm();
      router.refresh();
    } catch (error) {
      setFormError((await describeActionFailure(error, "guardar el descuento")).message);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function confirmStop() {
    const row = stopTarget;
    setStopTarget(null);
    if (!row) return;
    setPendingId(row.id);
    setNotice(null);
    setRowErrors((current) => ({ ...current, [row.id]: "" }));
    try {
      const result = await stopCategoryDiscount(row.id);
      if (result.error) {
        setRowErrors((current) => ({ ...current, [row.id]: result.error ?? "" }));
        return;
      }
      setNotice(discountStatus(row) === "vigente" ? "Descuento terminado." : "Descuento cancelado.");
      if (editing?.id === row.id) resetForm();
      router.refresh();
    } catch (error) {
      const failure = await describeActionFailure(error, "detener el descuento");
      setRowErrors((current) => ({ ...current, [row.id]: failure.message }));
    } finally {
      setPendingId(null);
    }
  }

  const stopIsVigente = stopTarget ? discountStatus(stopTarget) === "vigente" : false;

  return (
    <div className="flex flex-col gap-6">
      {notice && (
        <p role="status" className="rounded-md bg-green-50 px-4 py-2.5 font-sans text-sm text-green-800">
          {notice}
        </p>
      )}
      <form onSubmit={handleSubmit} className="flex flex-col gap-5 rounded-lg bg-white p-4 shadow-sm sm:p-6" noValidate>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base uppercase text-brand-slate">
            {editing ? "Editar descuento" : "Nuevo descuento"}
          </h2>
          {editing && (
            <button
              type="button"
              onClick={resetForm}
              className="min-h-11 font-sans text-sm font-semibold text-brand-slate underline underline-offset-2 hover:text-brand-black"
            >
              Cancelar edición
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <span id={categoryLabelId} className={labelClass}>
              Categoría
            </span>
            <Select
              value={values.categoryId}
              onChange={(categoryId) => setValues((current) => ({ ...current, categoryId }))}
              options={categoryOptions}
              label="Categoría"
              placeholder="Elige una categoría"
              className="w-full"
            />
            {editing && editingStarted && (
              <p className="mt-1 font-sans text-xs text-brand-slate/70">
                Este descuento ya empezó: la categoría y el inicio ya no se cambian.
              </p>
            )}
          </div>

          <div>
            <label htmlFor={percentId} className={labelClass}>
              Descuento
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-28">
                <input
                  id={percentId}
                  inputMode="decimal"
                  autoComplete="off"
                  value={values.percent}
                  onChange={(event) => setValues((current) => ({ ...current, percent: event.target.value }))}
                  className={`${inputClass} pr-8`}
                  placeholder="15"
                  aria-describedby={`${percentId}-hint`}
                />
                <Percent
                  className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-brand-slate/60"
                  aria-hidden="true"
                />
              </div>
              {QUICK_PERCENTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setValues((current) => ({ ...current, percent: String(p) }))}
                  aria-pressed={percent === p}
                  className={`min-h-11 min-w-11 rounded-md border px-3 font-sans text-sm font-medium ${
                    percent === p
                      ? "border-brand-slate bg-brand-slate text-white"
                      : "border-brand-slate/30 text-brand-slate hover:bg-brand-gray"
                  }`}
                >
                  {p}%
                </button>
              ))}
            </div>
            <p id={`${percentId}-hint`} className="mt-1 font-sans text-xs text-brand-slate/70">
              Entre {DISCOUNT_MIN_PCT}% y {DISCOUNT_MAX_PCT}%.
            </p>
          </div>

          <div>
            <label htmlFor={startsAtId} className={labelClass}>
              Inicio (hora de Ciudad de México)
            </label>
            {editing && editingStarted ? (
              <p className="flex min-h-11 items-center rounded-md bg-brand-gray px-4 font-sans text-sm text-brand-slate">
                {formatWhen(editing.startsAt)}
              </p>
            ) : (
              <DateTimePicker
                id={startsAtId}
                label="Inicio (hora de Ciudad de México)"
                value={values.startsAtInput}
                onChange={(startsAtInput) => setValues((current) => ({ ...current, startsAtInput }))}
              />
            )}
          </div>

          <div>
            <label htmlFor={endsAtId} className={labelClass}>
              Fin (hora de Ciudad de México)
            </label>
            <DateTimePicker
              id={endsAtId}
              label="Fin (hora de Ciudad de México)"
              value={values.endsAtInput}
              onChange={(endsAtInput) => setValues((current) => ({ ...current, endsAtInput }))}
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor={nombreId} className={labelClass}>
              Nombre interno <span className="font-normal text-brand-slate/70">(opcional)</span>
            </label>
            <input
              id={nombreId}
              value={values.nombre}
              maxLength={80}
              onChange={(event) => setValues((current) => ({ ...current, nombre: event.target.value }))}
              className={inputClass}
              placeholder="Ej. Buen Fin, Aniversario"
            />
          </div>
        </div>

        {selectedCategory && percent !== null && (
          <div className="rounded-md border-l-4 border-brand-orange bg-brand-gray px-4 py-3 font-sans text-sm text-brand-black">
            <p>
              <strong>{formatPercent(percent)}</strong> de descuento en los{" "}
              <strong>{selectedCategory.productCount}</strong>{" "}
              {selectedCategory.productCount === 1 ? "producto activo" : "productos activos"} de{" "}
              <strong>{selectedCategory.name}</strong>, también en los que se agreguen durante el periodo.
            </p>
            <p className="mt-1 text-brand-slate">
              Ejemplo: un producto de {formatPrice(SAMPLE_PRICE)} queda en{" "}
              <strong className="text-brand-black">{formatPrice(applyDiscount(SAMPLE_PRICE, percent))}</strong>. Un
              cliente de Club 57 con lista de precios paga el menor de los dos precios; no se suman.
            </p>
          </div>
        )}

        {formError && (
          <p role="alert" className="rounded-md bg-red-50 px-4 py-2.5 font-sans text-sm text-red-700">
            {formError}
          </p>
        )}

        <Button type="submit" disabled={isSubmitting} className="sm:self-start">
          {isSubmitting ? "Guardando…" : editing ? "Guardar cambios" : "Programar descuento"}
        </Button>
      </form>

      <section aria-labelledby="descuentos-lista" className="flex flex-col gap-3">
        <h2 id="descuentos-lista" className="font-display text-base uppercase text-brand-slate">
          Descuentos
        </h2>
        {rows.length === 0 ? (
          <p className="rounded-lg bg-white p-6 text-center font-sans text-sm text-brand-slate/70 shadow-sm">
            Todavía no hay descuentos. Programa el primero con el formulario de arriba.
          </p>
        ) : (
          <div className="min-w-0 overflow-x-auto rounded-lg bg-white shadow-sm">
            <table className="w-full min-w-[720px] text-left font-sans text-sm">
              <thead>
                <tr className="border-b border-brand-slate/10 text-xs font-semibold uppercase tracking-wide text-brand-slate/70">
                  <th className="px-4 py-3">Categoría</th>
                  <th className="px-4 py-3">Descuento</th>
                  <th className="px-4 py-3">Vigencia</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3" aria-label="Acciones" />
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const category = categoryById.get(row.categoryId);
                  const canChange = row.status === "vigente" || row.status === "programado";
                  const isPending = pendingId === row.id;
                  return (
                    <tr key={row.id} className="border-b border-brand-slate/10 align-top last:border-0">
                      <td className="px-4 py-3">
                        <span className="font-medium text-brand-black">{category?.name ?? "Categoría eliminada"}</span>
                        {row.nombre && <span className="block text-xs text-brand-slate/70">{row.nombre}</span>}
                        {rowErrors[row.id] && <p className="mt-1 text-xs text-red-700">{rowErrors[row.id]}</p>}
                      </td>
                      <td className="px-4 py-3 font-display text-base text-brand-black">{formatPercent(row.porcentaje)}</td>
                      <td className="px-4 py-3 text-brand-slate">
                        <span className="block whitespace-nowrap">Del {formatWhen(row.startsAt)}</span>
                        <span className="block whitespace-nowrap">
                          al {formatWhen(row.endsAt)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_CLASS[row.status]}`}>
                          {DISCOUNT_STATUS_LABEL[row.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {canChange && (
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => startEditing(row)}
                              disabled={isPending}
                              className="min-h-11 rounded-md border border-brand-slate/30 px-3 font-sans text-sm font-medium text-brand-slate hover:bg-brand-gray hover:text-brand-black disabled:opacity-50"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => setStopTarget(row)}
                              disabled={isPending}
                              className="min-h-11 whitespace-nowrap rounded-md border border-red-600 px-3 font-sans text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                            >
                              {isPending ? "…" : row.status === "vigente" ? "Terminar ahora" : "Cancelar"}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={stopTarget !== null}
        title={stopIsVigente ? "¿Terminar el descuento ahora?" : "¿Cancelar el descuento programado?"}
        description={
          stopTarget
            ? `${categoryById.get(stopTarget.categoryId)?.name ?? "La categoría"} regresa a su precio normal ${
                stopIsVigente ? "desde este momento" : "y el descuento ya no empezará"
              }. Los pedidos ya hechos conservan su precio.`
            : undefined
        }
        confirmLabel={stopIsVigente ? "Terminar ahora" : "Cancelar descuento"}
        cancelLabel="Volver"
        tone="danger"
        onConfirm={confirmStop}
        onCancel={() => setStopTarget(null)}
      />
    </div>
  );
}
