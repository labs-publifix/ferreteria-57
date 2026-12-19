"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { buttonClassName, ConfirmDialog, ProductImagePlaceholder, Select, SimplePagination, TabPanel, Tabs } from "@/components/ui";
import { requestClub57Redemption } from "@/app/(site)/cuenta/actions";
import { CLUB57_REDEMPTION_ESTADO_LABEL, CLUB57_TIPO_LABEL } from "@/lib/club57/labels";
import { club57AnotarCorrecciones, club57MotivoTexto } from "@/lib/club57/correcciones";
import { club57MotivoCortesiaCliente, esMovimientoCortesia } from "@/lib/club57/cortesias";
import { ORDER_STATUS_BADGE_CLASS, orderStatusLabel, type FulfillmentType, type MetodoPago, type OrderStatus } from "@/lib/orders/status";
import { Club57ItemQuickView } from "@/components/account/Club57ItemQuickView";
import { Club57OrderDetailModal, type Club57OrderItemRow } from "@/components/account/Club57OrderDetailModal";
import { MisGuias } from "./MisGuias";
import { TicketsTienda, type MiTicketTienda } from "./TicketsTienda";
import { EmpresarialPanel, type MiCreditoEmpresa, type MiDescuento, type MiVinculoEmpresa } from "./EmpresarialPanel";
import { Club57PartnersDirectory } from "./Club57PartnersDirectory";
import type { SociosCuenta } from "@/lib/club57/socios/member";
import type { MiGuia } from "@/lib/blog/mis-guias";
import { Club57PromoCards } from "@/components/account/Club57PromoCards";
import type { MemberPromoCard } from "@/lib/club57/promociones/vigencia";

export interface Club57LedgerRow {
  id: string;
  cantidad: number;
  tipo: string;
  estado: "pendiente" | "disponible";
  fecha_disponible?: string | null;
  created_at: string;
  referencia: string | null;
  producto_nombre?: string | null;
  anula_a?: string | null;
  corrige_a?: string | null;
  motivo?: string | null;
  motivo_nota?: string | null;
}

export interface Club57CatalogItem {
  id: string;
  nombre: string;
  descripcion: string;
  costo_puntos: number;
  stock: number;
  image_url: string | null;
  clave: string | null;
  codigo: string | null;
}

export interface Club57RedemptionRow {
  id: string;
  puntos_usados: number;
  estado: "pendiente" | "entregado" | "cancelado";
  created_at: string;
  itemNombre: string;
}

export interface Club57OrderRow {
  id: string;
  order_number: string;
  created_at: string;
  total: number;
  status: OrderStatus;
  fulfillment_type: FulfillmentType;
  colonia: string | null;
  shipping_address: Record<string, string> | null;
  subtotal: number;
  shipping_cost: number;
  items: Club57OrderItemRow[];
  /** Club 57 Empresarial: "empresa" = con cargo a la empresa del empleado. */
  metodo_pago?: MetodoPago;
  autorizacion_vence_at?: string | null;
  empresa_resolucion?: string | null;
  empresa_motivo?: string | null;
}

const dateFormatter = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium" });
const pesosFormatter = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  maximumFractionDigits: 0,
});
const totalFormatter = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

const REDEMPTION_ESTADO_STYLE: Record<string, string> = {
  pendiente: "bg-amber-100 text-amber-800",
  entregado: "bg-green-100 text-green-800",
  cancelado: "bg-red-100 text-red-700",
};

// El historial va primero: es lo que más consulta el cliente después de
// una compra en tienda (qué se le registró y cuántos puntos le dio).
const TABS = [
  { id: "puntos", label: "Historial de compras y puntos" },
  { id: "pedidos", label: "Mis pedidos" },
  { id: "tienda", label: "Compras en tienda" },
  { id: "catalogo", label: "Catálogo de canje" },
  { id: "socios", label: "Socios Comerciales" },
  { id: "empresarial", label: "Empresarial" },
];

// Filtros del catálogo que viven en la URL (ver syncCatalogFiltersToUrl):
// si alguno viene, la persona estaba en el catálogo (p. ej. recargó la
// página), así que se abre esa pestaña en vez del historial.
const CATALOG_URL_PARAMS = ["cq", "cmin", "cmax", "csolo", "corden"];

const CATALOGO_PAGE_SIZE = 9;
const PEDIDOS_PAGE_SIZE = 10;

export function Club57MemberPanel({
  referralCode,
  saldoDisponible,
  puntosPendientes,
  proximaFechaDisponible,
  montoPorPunto,
  bonoReferidoPendientePts,
  historial,
  catalogo,
  misCanjes,
  pedidos,
  promociones,
  hoy,
  guias,
  socios,
  empresarial = [],
  creditoEmpresa = null,
  descuentosEmpresa = [],
  ticketsTienda = [],
}: {
  referralCode: string | null;
  saldoDisponible: number;
  puntosPendientes: number;
  proximaFechaDisponible: string | null;
  montoPorPunto: number;
  bonoReferidoPendientePts?: number | null;
  historial: Club57LedgerRow[];
  catalogo: Club57CatalogItem[];
  misCanjes: Club57RedemptionRow[];
  pedidos: Club57OrderRow[];
  promociones: MemberPromoCard[];
  /** Hoy en America/Mexico_City ("YYYY-MM-DD"), resuelto en el servidor. */
  hoy: string;
  /** Guías PDF de los artículos publicados del blog («Mis guías»). */
  guias: MiGuia[];
  /** Directorio de socios comerciales: completo solo para miembros activos. */
  socios: SociosCuenta;
  /** Club 57 Empresarial: vínculos del miembro con empresas. */
  empresarial?: MiVinculoEmpresa[];
  /** Club 57 Empresarial: crédito del vínculo activo. */
  creditoEmpresa?: MiCreditoEmpresa | null;
  /** Club 57 Empresarial: calendario e historial de descuentos de nómina. */
  descuentosEmpresa?: MiDescuento[];
  /** Compras en tienda: tickets que registró el miembro. */
  ticketsTienda?: MiTicketTienda[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchInputId = useId();
  // ?tab=socios abre directo «Socios Comerciales» (enlaces desde /directorio).
  const [activeTab, setActiveTab] = useState(() =>
    searchParams.get("tab") === "socios"
      ? "socios"
      : searchParams.get("tab") === "tienda"
        ? "tienda"
      : searchParams.get("tab") === "empresarial"
        ? "empresarial"
        : CATALOG_URL_PARAMS.some((param) => searchParams.has(param))
        ? "catalogo"
        : "puntos"
  );
  const correccionesHistorial = useMemo(() => club57AnotarCorrecciones(historial, hoy), [historial, hoy]);
  const [confirmTarget, setConfirmTarget] = useState<Club57CatalogItem | null>(null);
  const [quickViewItem, setQuickViewItem] = useState<Club57CatalogItem | null>(null);
  const [orderDetail, setOrderDetail] = useState<Club57OrderRow | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // #7 filtros del catálogo de canje — persistidos en la URL (prefijo "c"
  // para no chocar si algún día otra pestaña también guarda su estado ahí)
  // para que se puedan compartir/recargar. Se inicializan leyendo la URL
  // una sola vez al montar; de ahí en adelante el estado de React manda y
  // cada cambio se refleja de vuelta a la URL con router.replace
  // (shallow — sigue siendo filtrado 100% en el cliente sobre `catalogo`,
  // ya cargado completo por /cuenta/page.tsx, no dispara ningún fetch).
  const [catalogSearch, setCatalogSearch] = useState(() => searchParams.get("cq") ?? "");
  const [puntosMin, setPuntosMin] = useState(() => searchParams.get("cmin") ?? "");
  const [puntosMax, setPuntosMax] = useState(() => searchParams.get("cmax") ?? "");
  const [soloCanjeable, setSoloCanjeable] = useState(() => searchParams.get("csolo") === "1");
  const [orden, setOrden] = useState<"puntos_asc" | "puntos_desc" | "nombre">(() => {
    const value = searchParams.get("corden");
    return value === "puntos_desc" || value === "nombre" ? value : "puntos_asc";
  });
  const [catalogPage, setCatalogPage] = useState(1);
  const [pedidosPage, setPedidosPage] = useState(1);

  const syncCatalogFiltersToUrl = useCallback(
    (next: { q: string; min: string; max: string; solo: boolean; orden: string }) => {
      const params = new URLSearchParams(searchParams.toString());
      if (next.q) params.set("cq", next.q);
      else params.delete("cq");
      if (next.min) params.set("cmin", next.min);
      else params.delete("cmin");
      if (next.max) params.set("cmax", next.max);
      else params.delete("cmax");
      if (next.solo) params.set("csolo", "1");
      else params.delete("csolo");
      if (next.orden !== "puntos_asc") params.set("corden", next.orden);
      else params.delete("corden");
      const query = params.toString();
      router.replace(query ? `?${query}` : "?", { scroll: false });
    },
    [router, searchParams]
  );

  const normalizedSearch = catalogSearch.trim().toLowerCase();
  const puntosMinNumber = puntosMin ? Number.parseInt(puntosMin, 10) : null;
  const puntosMaxNumber = puntosMax ? Number.parseInt(puntosMax, 10) : null;
  const hasCatalogFilters =
    normalizedSearch.length > 0 || puntosMin !== "" || puntosMax !== "" || soloCanjeable || orden !== "puntos_asc";

  const catalogFiltered = useMemo(() => {
    let result = catalogo;
    if (normalizedSearch) {
      result = result.filter(
        (item) =>
          item.nombre.toLowerCase().includes(normalizedSearch) ||
          (item.clave ?? "").toLowerCase().includes(normalizedSearch) ||
          (item.codigo ?? "").toLowerCase().includes(normalizedSearch)
      );
    }
    if (puntosMinNumber !== null && !Number.isNaN(puntosMinNumber)) {
      result = result.filter((item) => item.costo_puntos >= puntosMinNumber);
    }
    if (puntosMaxNumber !== null && !Number.isNaN(puntosMaxNumber)) {
      result = result.filter((item) => item.costo_puntos <= puntosMaxNumber);
    }
    if (soloCanjeable) {
      // Saldo DISPONIBLE, nunca el pendiente — un artículo no se puede
      // canjear todavía con puntos que aún no maduraron.
      result = result.filter((item) => saldoDisponible >= item.costo_puntos && item.stock > 0);
    }
    result = [...result].sort((a, b) => {
      if (orden === "nombre") return a.nombre.localeCompare(b.nombre, "es");
      if (orden === "puntos_desc") return b.costo_puntos - a.costo_puntos;
      return a.costo_puntos - b.costo_puntos;
    });
    return result;
  }, [catalogo, normalizedSearch, puntosMinNumber, puntosMaxNumber, soloCanjeable, orden, saldoDisponible]);

  // Con cualquier filtro activo se ignora la paginación normal y se
  // muestran TODOS los que hagan match — mismo criterio que ya existía
  // solo para la búsqueda de texto, ahora extendido a los filtros nuevos.
  useEffect(() => {
    setCatalogPage(1);
  }, [catalogSearch, puntosMin, puntosMax, soloCanjeable, orden]);

  const catalogTotalPages = Math.max(1, Math.ceil(catalogFiltered.length / CATALOGO_PAGE_SIZE));
  const catalogVisible = hasCatalogFilters
    ? catalogFiltered
    : catalogFiltered.slice((catalogPage - 1) * CATALOGO_PAGE_SIZE, catalogPage * CATALOGO_PAGE_SIZE);

  function handleClearCatalogFilters() {
    setCatalogSearch("");
    setPuntosMin("");
    setPuntosMax("");
    setSoloCanjeable(false);
    setOrden("puntos_asc");
    syncCatalogFiltersToUrl({ q: "", min: "", max: "", solo: false, orden: "puntos_asc" });
  }

  function handleCatalogSearchChange(value: string) {
    setCatalogSearch(value);
    syncCatalogFiltersToUrl({ q: value, min: puntosMin, max: puntosMax, solo: soloCanjeable, orden });
  }

  function handlePuntosMinChange(value: string) {
    setPuntosMin(value);
    syncCatalogFiltersToUrl({ q: catalogSearch, min: value, max: puntosMax, solo: soloCanjeable, orden });
  }

  function handlePuntosMaxChange(value: string) {
    setPuntosMax(value);
    syncCatalogFiltersToUrl({ q: catalogSearch, min: puntosMin, max: value, solo: soloCanjeable, orden });
  }

  function handleSoloCanjeableChange(value: boolean) {
    setSoloCanjeable(value);
    syncCatalogFiltersToUrl({ q: catalogSearch, min: puntosMin, max: puntosMax, solo: value, orden });
  }

  function handleOrdenChange(value: "puntos_asc" | "puntos_desc" | "nombre") {
    setOrden(value);
    syncCatalogFiltersToUrl({ q: catalogSearch, min: puntosMin, max: puntosMax, solo: soloCanjeable, orden: value });
  }

  const pedidosTotalPages = Math.max(1, Math.ceil(pedidos.length / PEDIDOS_PAGE_SIZE));
  const pedidosVisible = pedidos.slice((pedidosPage - 1) * PEDIDOS_PAGE_SIZE, pedidosPage * PEDIDOS_PAGE_SIZE);

  async function handleConfirmRedeem() {
    if (!confirmTarget) return;
    setIsSubmitting(true);
    setError(null);
    setSuccess(null);
    const result = await requestClub57Redemption(confirmTarget.id);
    setIsSubmitting(false);
    setConfirmTarget(null);

    if (result.error) {
      setError(result.error);
      return;
    }
    setSuccess(`Canje solicitado: "${confirmTarget.nombre}". Recógelo en tienda.`);
    router.refresh();
  }

  return (
    <div className="flex w-full max-w-4xl flex-col gap-4">
      {/* Franja de saldo — vive fuera de las pestañas a propósito: se
          queda igual sin importar cuál esté activa (nunca es contenido de
          pestaña). Incluye el código de referido de forma compacta, en
          vez de la tarjeta grande aparte que tenía antes. */}
      <div className="rounded-lg bg-white p-5 shadow-sm">
        <p className="font-display text-xs uppercase tracking-wide text-brand-slate/60 sm:text-left">Club 57</p>
        <div className="mt-1 flex flex-col items-center gap-1 text-center sm:flex-row sm:items-end sm:justify-between sm:text-left">
          <div>
            <p className={`font-display text-4xl ${saldoDisponible < 0 ? "text-red-700" : "text-brand-black"}`}>
              {saldoDisponible} pts
            </p>
            <p className="font-sans text-sm text-brand-slate/70">Disponibles para canje</p>
            {saldoDisponible < 0 && (
              <p className="mt-1 max-w-sm font-sans text-sm text-brand-slate">
                Tu saldo es negativo porque se canceló o corrigió una compra, o se anuló una cortesía, cuyos puntos ya
                tenías. Se compensa con los puntos de tus próximas compras.{" "}
                <Link href="/terminos" className="underline underline-offset-2 hover:text-brand-black">
                  Ver términos
                </Link>
              </p>
            )}
            {puntosPendientes > 0 && (
              <p className="mt-1 font-sans text-sm text-brand-slate">
                +{puntosPendientes} pts pendientes
                {proximaFechaDisponible && (
                  <> · disponibles el {dateFormatter.format(new Date(`${proximaFechaDisponible}T00:00:00`))}</>
                )}
              </p>
            )}
          </div>
          {/* Pastilla con borde en vez de texto suelto: el código es algo
              que el cliente comparte con otros, así que necesita más peso
              visual que una etiqueta secundaria cualquiera. */}
          {referralCode && (
            <div className="mt-3 inline-flex items-center gap-2 self-center rounded-lg border border-brand-orange/40 bg-brand-orange/5 px-3 py-2 sm:mt-0 sm:self-auto">
              <span className="font-sans text-xs text-brand-slate/70">Tu código de referido</span>
              <span className="font-display text-base tracking-wide text-brand-black">{referralCode}</span>
            </div>
          )}
        </div>

        {!!bonoReferidoPendientePts && (
          <p className="mt-3 rounded-md bg-brand-gray px-3 py-2 text-center font-sans text-sm text-brand-black sm:text-left">
            🎁 Te uniste con un código de referido — gana <strong>{bonoReferidoPendientePts} pts extra</strong> en
            tu primera compra.
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="rounded-md bg-red-50 px-4 py-2.5 text-center font-sans text-sm text-red-700">
          {error}
        </p>
      )}
      {success && (
        <p role="status" className="rounded-md bg-green-50 px-4 py-2.5 text-center font-sans text-sm text-green-800">
          {success}
        </p>
      )}

      {/* Promociones descargables: fuera de las pestañas (como la franja de
          saldo) para no empujar el contenido de ninguna pestaña. */}
      <Club57PromoCards cards={promociones} hoy={hoy} />

      <MisGuias guias={guias} />

      <Tabs idPrefix="cuenta" tabs={TABS} activeId={activeTab} onChange={setActiveTab} />

      <TabPanel id="catalogo" idPrefix="cuenta" activeId={activeTab}>
        <div className="flex flex-col gap-4">
          <div className="rounded-lg bg-white p-5 text-left shadow-sm">
            {catalogo.length === 0 ? (
              <p className="font-sans text-sm text-brand-slate/70">Todavía no hay artículos disponibles para canje.</p>
            ) : (
              <>
                <div className="mb-4 flex flex-col gap-3">
                  <div>
                    <label htmlFor={searchInputId} className="sr-only">
                      Buscar en el catálogo de canje
                    </label>
                    <input
                      id={searchInputId}
                      type="search"
                      placeholder="Buscar por nombre o código del artículo..."
                      value={catalogSearch}
                      onChange={(event) => handleCatalogSearchChange(event.target.value)}
                      className="w-full rounded-md border border-brand-slate/30 px-4 py-2.5 font-sans text-sm text-brand-black placeholder:text-brand-slate/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-slate"
                    />
                  </div>

                  <div className="flex flex-wrap items-end gap-3">
                    <div>
                      <label className="mb-1 block font-sans text-xs font-medium text-brand-black">
                        Puntos desde
                      </label>
                      <input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        value={puntosMin}
                        onChange={(event) => handlePuntosMinChange(event.target.value)}
                        className="w-24 rounded-md border border-brand-slate/30 px-3 py-2 font-sans text-sm text-brand-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-slate"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-sans text-xs font-medium text-brand-black">
                        Puntos hasta
                      </label>
                      <input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        value={puntosMax}
                        onChange={(event) => handlePuntosMaxChange(event.target.value)}
                        className="w-24 rounded-md border border-brand-slate/30 px-3 py-2 font-sans text-sm text-brand-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-slate"
                      />
                    </div>
                    <div>
                      <span className="mb-1 block font-sans text-xs font-medium text-brand-black">Ordenar por</span>
                      <Select
                        value={orden}
                        onChange={(value) => handleOrdenChange(value as typeof orden)}
                        label="Ordenar por"
                        className="min-w-[210px]"
                        options={[
                          { value: "puntos_asc", label: "Puntos: menor a mayor" },
                          { value: "puntos_desc", label: "Puntos: mayor a menor" },
                          { value: "nombre", label: "Nombre" },
                        ]}
                      />
                    </div>
                    <label className="flex min-h-9 items-center gap-2 font-sans text-sm text-brand-black">
                      <input
                        type="checkbox"
                        checked={soloCanjeable}
                        onChange={(event) => handleSoloCanjeableChange(event.target.checked)}
                        className="size-5 rounded border-brand-slate/40 accent-brand-orange"
                      />
                      Solo lo que puedo canjear
                    </label>
                    {hasCatalogFilters && (
                      <button
                        type="button"
                        onClick={handleClearCatalogFilters}
                        className="font-sans text-sm text-brand-slate underline underline-offset-2 hover:text-brand-black"
                      >
                        Limpiar filtros
                      </button>
                    )}
                  </div>

                  <p className="font-sans text-xs text-brand-slate/60">
                    {catalogFiltered.length} {catalogFiltered.length === 1 ? "artículo" : "artículos"} · Los artículos
                    canjeados no tienen devolución ni cambio (
                    <Link href="/terminos" className="underline underline-offset-2 hover:text-brand-black">
                      ver términos
                    </Link>
                    ).
                  </p>
                </div>

                {catalogVisible.length === 0 ? (
                  <p className="font-sans text-sm text-brand-slate/70">
                    {hasCatalogFilters
                      ? "Ningún artículo coincide con esos filtros — prueba con otro nombre, código o rango de puntos."
                      : "Todavía no hay artículos disponibles para canje."}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {catalogVisible.map((item) => {
                      const canRedeem = saldoDisponible >= item.costo_puntos && item.stock > 0;
                      const faltante = Math.max(0, item.costo_puntos - saldoDisponible);
                      const progresoPct = Math.max(0, Math.min(100, Math.round((saldoDisponible / item.costo_puntos) * 100)));
                      return (
                        <div key={item.id} className="flex flex-col gap-3 rounded-lg border border-brand-slate/10 p-4">
                          <button
                            type="button"
                            onClick={() => setQuickViewItem(item)}
                            className="flex flex-col gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-slate"
                          >
                            {item.image_url ? (
                              <Image
                                src={item.image_url}
                                alt=""
                                width={200}
                                height={200}
                                className="aspect-square w-full rounded-md object-cover"
                              />
                            ) : (
                              <ProductImagePlaceholder className="aspect-square w-full" />
                            )}
                            <div className="min-w-0">
                              <p className="truncate font-sans text-sm font-medium text-brand-black">{item.nombre}</p>
                              <p className="font-display text-lg text-brand-orange">{item.costo_puntos} pts</p>
                            </div>
                          </button>

                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-brand-gray">
                            <div
                              className="h-full rounded-full bg-brand-orange transition-all"
                              style={{ width: `${progresoPct}%` }}
                            />
                          </div>

                          {!canRedeem && (
                            <p className="font-sans text-xs text-brand-slate/60">
                              {item.stock <= 0 ? (
                                "Sin stock por ahora"
                              ) : (
                                <>
                                  Te faltan {faltante} pts
                                  <span className="block">
                                    aprox. {pesosFormatter.format(faltante * montoPorPunto)} en compras
                                  </span>
                                </>
                              )}
                            </p>
                          )}

                          <button
                            type="button"
                            disabled={!canRedeem}
                            onClick={() => setConfirmTarget(item)}
                            className={buttonClassName("primary", "w-full")}
                          >
                            {canRedeem ? "Canjear" : "Puntos insuficientes"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {!hasCatalogFilters && (
                  <div className="mt-4">
                    <SimplePagination
                      page={catalogPage}
                      totalPages={catalogTotalPages}
                      onPageChange={setCatalogPage}
                      label="Paginación del catálogo de canje"
                    />
                  </div>
                )}
              </>
            )}
          </div>

          {misCanjes.length > 0 && (
            <div className="rounded-lg bg-white p-5 text-left shadow-sm">
              <h2 className="mb-3 font-display text-base uppercase text-brand-slate">Mis canjes</h2>
              <div className="min-w-0 overflow-x-auto">
                <table className="w-full min-w-[460px] text-left font-sans text-sm">
                  <thead>
                    <tr className="border-b border-brand-slate/10 text-xs font-semibold uppercase tracking-wide text-brand-slate/70">
                      <th className="py-2">Fecha</th>
                      <th className="py-2">Artículo</th>
                      <th className="py-2">Puntos</th>
                      <th className="py-2">Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {misCanjes.map((row) => (
                      <tr key={row.id} className="border-b border-brand-slate/10 last:border-0">
                        <td className="py-2 text-brand-slate">{dateFormatter.format(new Date(row.created_at))}</td>
                        <td className="max-w-[200px] py-2 text-brand-black">{row.itemNombre}</td>
                        <td className="py-2 text-brand-black">-{row.puntos_usados}</td>
                        <td className="py-2">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${REDEMPTION_ESTADO_STYLE[row.estado]}`}
                          >
                            {CLUB57_REDEMPTION_ESTADO_LABEL[row.estado]}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </TabPanel>

      <TabPanel id="pedidos" idPrefix="cuenta" activeId={activeTab}>
        <div className="rounded-lg bg-white p-5 text-left shadow-sm">
          {pedidos.length === 0 ? (
            <p className="font-sans text-sm text-brand-slate/70">Aún no tienes pedidos.</p>
          ) : (
            <>
              <div className="min-w-0 overflow-x-auto">
                <table className="w-full min-w-[460px] text-left font-sans text-sm">
                  <thead>
                    <tr className="border-b border-brand-slate/10 text-xs font-semibold uppercase tracking-wide text-brand-slate/70">
                      <th className="py-2">Fecha</th>
                      <th className="py-2">Folio</th>
                      <th className="py-2">Total</th>
                      <th className="py-2">Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pedidosVisible.map((pedido) => (
                      <tr
                        key={pedido.id}
                        onClick={() => setOrderDetail(pedido)}
                        className="cursor-pointer border-b border-brand-slate/10 last:border-0 hover:bg-brand-gray/40"
                      >
                        <td className="py-2 text-brand-slate">{dateFormatter.format(new Date(pedido.created_at))}</td>
                        <td className="py-2 text-brand-black underline underline-offset-2">{pedido.order_number}</td>
                        <td className="py-2 text-brand-black">{totalFormatter.format(pedido.total)}</td>
                        <td className="py-2">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${ORDER_STATUS_BADGE_CLASS[pedido.status]}`}
                          >
                            {orderStatusLabel(pedido.status, pedido.metodo_pago)}
                          </span>
                          {pedido.metodo_pago === "empresa" && (
                            <span className="ml-2 whitespace-nowrap text-xs text-brand-slate">Cargo a empresa</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-4">
                <SimplePagination
                  page={pedidosPage}
                  totalPages={pedidosTotalPages}
                  onPageChange={setPedidosPage}
                  label="Paginación de pedidos"
                />
              </div>
            </>
          )}
        </div>
      </TabPanel>

      <TabPanel id="puntos" idPrefix="cuenta" activeId={activeTab}>
        <div className="rounded-lg bg-white p-5 text-left shadow-sm">
          {historial.length === 0 ? (
            <p className="font-sans text-sm text-brand-slate/70">Sin movimientos todavía.</p>
          ) : (
            <div className="min-w-0 overflow-x-auto">
              <table className="w-full min-w-[460px] text-left font-sans text-sm">
                <thead>
                  <tr className="border-b border-brand-slate/10 text-xs font-semibold uppercase tracking-wide text-brand-slate/70">
                    <th className="py-2">Fecha</th>
                    <th className="py-2">Tipo</th>
                    <th className="py-2">Puntos</th>
                    <th className="py-2">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {historial.map((row) => {
                    const correccion = correccionesHistorial.get(row.id);
                    const cortesia = esMovimientoCortesia(row.tipo);
                    const motivoTexto = cortesia
                      ? club57MotivoCortesiaCliente(row.motivo)
                      : club57MotivoTexto(row.motivo, row.motivo_nota);
                    const anuladaEsCorreccion =
                      correccion?.compraAnulada &&
                      correccionesHistorial.get(correccion.compraAnulada.id)?.estadoCompra === "corregida";
                    const tipoLabel =
                      row.tipo === "cancelacion_compra"
                        ? anuladaEsCorreccion
                          ? "Ajuste por compra corregida"
                          : "Compra cancelada"
                        : CLUB57_TIPO_LABEL[row.tipo] ?? row.tipo;
                    return (
                      <tr key={row.id} className="border-b border-brand-slate/10 align-top last:border-0">
                        <td className="py-2 text-brand-slate">{dateFormatter.format(new Date(row.created_at))}</td>
                        <td className="py-2 pr-3 text-brand-black">
                          {tipoLabel}
                          {row.producto_nombre && (
                            <span className="block text-xs text-brand-slate/70">{row.producto_nombre}</span>
                          )}
                          {row.referencia &&
                            (row.tipo === "compra_tienda" ||
                              (row.tipo === "cancelacion_compra" && correccion?.compraAnulada?.tipo === "compra_tienda")) && (
                              <span className="block text-xs text-brand-slate/70">{row.referencia}</span>
                            )}
                          {correccion?.estadoCompra && (
                            <span className="mt-1 block">
                              <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">
                                {row.tipo === "cortesia"
                                  ? "Anulada"
                                  : correccion.estadoCompra === "cancelada"
                                    ? "Cancelada"
                                    : "Corregida"}
                              </span>
                            </span>
                          )}
                          {correccion?.original && (
                            <span className="block text-xs text-brand-slate/70">
                              Corrección de tu compra del {dateFormatter.format(new Date(correccion.original.created_at))}
                            </span>
                          )}
                          {(row.tipo === "cancelacion_compra" || cortesia) && motivoTexto && (
                            <span className="block text-xs text-brand-slate/70">
                              {row.tipo === "cortesia" ? motivoTexto : `Motivo: ${motivoTexto}`}
                            </span>
                          )}
                        </td>
                        <td className={`py-2 font-medium ${row.cantidad < 0 ? "text-red-700" : "text-brand-black"}`}>
                          {row.cantidad > 0 ? "+" : ""}
                          {row.cantidad} pts
                          <span className="block text-xs font-normal text-brand-slate/60">
                            ~{pesosFormatter.format(Math.abs(row.cantidad) * montoPorPunto)}
                          </span>
                        </td>
                        <td className="py-2">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                              row.estado === "disponible" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {row.estado === "disponible" ? "Disponible" : "Pendiente"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </TabPanel>

      <TabPanel id="tienda" idPrefix="cuenta" activeId={activeTab}>
        <TicketsTienda tickets={ticketsTienda} hoy={hoy} montoPorPunto={montoPorPunto} />
      </TabPanel>

      <TabPanel id="socios" idPrefix="cuenta" activeId={activeTab}>
        <Club57PartnersDirectory data={socios} initialQuery={(searchParams.get("q") ?? "").slice(0, 60)} />
      </TabPanel>

      <TabPanel id="empresarial" idPrefix="cuenta" activeId={activeTab}>
        <EmpresarialPanel
          vinculos={empresarial}
          credito={creditoEmpresa}
          descuentos={descuentosEmpresa}
          pedidos={pedidos.filter((pedido) => pedido.metodo_pago === "empresa")}
        />
      </TabPanel>

      <ConfirmDialog
        open={confirmTarget !== null}
        title="Canjear artículo"
        description={
          confirmTarget
            ? `¿Canjear "${confirmTarget.nombre}" por ${confirmTarget.costo_puntos} puntos? Se descuentan al momento — recoge el artículo en tienda. Los artículos canjeados no tienen devolución ni cambio, y los puntos no se reintegran.`
            : undefined
        }
        confirmLabel={isSubmitting ? "Canjeando…" : "Canjear"}
        onConfirm={handleConfirmRedeem}
        onCancel={() => setConfirmTarget(null)}
      />

      {quickViewItem && (
        <Club57ItemQuickView
          item={quickViewItem}
          montoPorPunto={montoPorPunto}
          saldoDisponible={saldoDisponible}
          onRequestRedeem={() => {
            setConfirmTarget(quickViewItem);
            setQuickViewItem(null);
          }}
          onClose={() => setQuickViewItem(null)}
        />
      )}

      {orderDetail && <Club57OrderDetailModal order={orderDetail} onClose={() => setOrderDetail(null)} />}
    </div>
  );
}
