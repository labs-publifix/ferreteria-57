"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { pageWindow } from "@/lib/catalog/pagination";

// Paginación numerada del catálogo (/categoria/[slug] y /buscar). Corre sobre
// el arreglo que ya llegó completo al navegador: cambiar de página no vuelve a
// pedir nada a la base, solo cambia qué tramo se muestra.

const baseButton =
  "flex min-h-11 min-w-11 items-center justify-center rounded-md font-sans text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-slate";

export function CatalogPagination({
  page,
  totalPages,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;

  const isFirst = page <= 1;
  const isLast = page >= totalPages;

  return (
    <nav aria-label="Paginación de productos" className="flex items-center justify-center gap-1 sm:gap-2">
      <button
        type="button"
        disabled={isFirst}
        onClick={() => onPageChange(page - 1)}
        className={`${baseButton} gap-1 border border-brand-slate/30 px-3 text-brand-slate disabled:pointer-events-none disabled:opacity-40 enabled:hover:bg-brand-gray enabled:hover:text-brand-black`}
      >
        <ChevronLeft className="size-4" aria-hidden="true" strokeWidth={2} />
        <span className="hidden sm:inline">Anterior</span>
        <span className="sr-only sm:hidden">Página anterior</span>
      </button>

      {/* En móvil solo «X de Y» para que la barra nunca se desborde. */}
      <p className="px-2 font-sans text-sm text-brand-slate sm:hidden" aria-live="polite">
        {page} de {totalPages}
      </p>
      <ul className="hidden items-center gap-1 sm:flex">
        {pageWindow(page, totalPages).map((p, i) =>
          p === null ? (
            <li key={`gap-${i}`} aria-hidden="true" className="px-1 font-sans text-sm text-brand-slate">
              …
            </li>
          ) : (
            <li key={p}>
              <button
                type="button"
                onClick={() => onPageChange(p)}
                aria-current={p === page ? "page" : undefined}
                aria-label={`Página ${p}`}
                className={`${baseButton} px-2 ${
                  p === page
                    ? "bg-brand-slate text-white"
                    : "text-brand-black hover:bg-brand-gray"
                }`}
              >
                {p}
              </button>
            </li>
          )
        )}
      </ul>

      <button
        type="button"
        disabled={isLast}
        onClick={() => onPageChange(page + 1)}
        className={`${baseButton} gap-1 border border-brand-slate/30 px-3 text-brand-slate disabled:pointer-events-none disabled:opacity-40 enabled:hover:bg-brand-gray enabled:hover:text-brand-black`}
      >
        <span className="hidden sm:inline">Siguiente</span>
        <span className="sr-only sm:hidden">Página siguiente</span>
        <ChevronRight className="size-4" aria-hidden="true" strokeWidth={2} />
      </button>
    </nav>
  );
}
