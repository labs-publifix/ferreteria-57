import type { Metadata } from "next";
import Link from "next/link";
import { Pagination } from "@/components/admin/Pagination";
import { AnularVentaButton } from "@/components/admin/tienda/AnularVentaButton";
import { createClient } from "@/lib/supabase/server";
import { MOTIVO_EXCLUSION_LABEL, type MotivoExclusion } from "@/lib/club57/tienda/carga";
import { nombreSinNivel } from "@/lib/club57/tienda/normalize";

export const metadata: Metadata = { title: "Ventas cargadas — Compras en tienda" };

const POR_PAGINA = 50;
const pesos = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const fechaHora = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Mexico_City" });

const RESULTADOS = [
  { value: "", label: "Todos" },
  { value: "asignada", label: "Con puntos" },
  { value: "sin_cuenta", label: "Sin cuenta" },
  { value: "excluida", label: "Excluidas" },
  { value: "cancelada", label: "Canceladas" },
  { value: "revertida", label: "Revertidas" },
] as const;

const RESULTADO_LABEL: Record<string, string> = {
  asignada: "Con puntos",
  sin_cuenta: "Sin cuenta",
  excluida: "Excluida",
  cancelada: "Cancelada en SICAR",
  revertida: "Puntos revertidos",
};

const ORIGEN_LABEL: Record<string, string> = {
  carga: "carga semanal",
  retroactivo: "al vincular",
  ticket: "ticket",
};

export default async function VentasTiendaPage({ searchParams }: { searchParams: Record<string, string | undefined> }) {
  const supabase = await createClient();
  const q = (searchParams.q ?? "").trim().slice(0, 80);
  const resultado = RESULTADOS.some((opcion) => opcion.value === searchParams.resultado) ? searchParams.resultado! : "";
  const paginaPedida = Number.parseInt(searchParams.page ?? "1", 10);
  const page = Number.isFinite(paginaPedida) && paginaPedida > 0 ? paginaPedida : 1;

  let query = supabase
    .from("club57_sicar_ventas")
    .select(
      "id, tipo_doc, folio, fecha, estado, nombre, clave, total, doc_origen_folio, resultado, motivo_exclusion, member_id, puntos, origen_asignacion, club57_members(full_name)",
      { count: "exact" }
    );
  if (q) {
    const folio = q.replace(/\D/g, "");
    if (/^\d+$/.test(q)) query = query.or(`folio.eq.${folio},clave.eq.${folio}`);
    else {
      const seguro = q.replace(/[%_,()]/g, " ").trim();
      query = query.or(`nombre.ilike.%${seguro}%,clave.ilike.${seguro}%`);
    }
  }
  if (resultado) query = query.eq("resultado", resultado);
  const { data, count } = await query
    .order("fecha", { ascending: false })
    .order("folio", { ascending: false })
    .range((page - 1) * POR_PAGINA, page * POR_PAGINA - 1);
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / POR_PAGINA));
  const buildHref = (pagina: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (resultado) params.set("resultado", resultado);
    if (pagina > 1) params.set("page", String(pagina));
    const texto = params.toString();
    return `/admin/lealtad/tienda/ventas${texto ? `?${texto}` : ""}`;
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/admin/lealtad/tienda" className="font-sans text-sm text-brand-slate underline underline-offset-2 hover:text-brand-black">
          ← Compras en tienda
        </Link>
        <h1 className="mt-2 font-display text-xl uppercase text-brand-slate sm:text-2xl">Ventas cargadas</h1>
        <p className="mt-1 max-w-prose font-sans text-sm text-brand-slate/70">
          Todos los documentos de SICAR que se han cargado: a quién se asignaron, por qué se excluyeron y qué se canceló.
        </p>
      </div>

      <form method="get" className="flex flex-col gap-3 rounded-lg bg-white p-4 shadow-sm sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="q" className="mb-1.5 block font-sans text-sm font-medium text-brand-black">
            Buscar
          </label>
          <input
            id="q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Folio, clave o nombre del cliente"
            className="min-h-11 w-full rounded-md border border-brand-slate/30 bg-white px-3 py-2.5 font-sans text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-slate"
          />
        </div>
        <div>
          <label htmlFor="resultado" className="mb-1.5 block font-sans text-sm font-medium text-brand-black">
            Resultado
          </label>
          <select
            id="resultado"
            name="resultado"
            defaultValue={resultado}
            className="min-h-11 w-full rounded-md border border-brand-slate/30 bg-white px-3 py-2.5 font-sans text-sm sm:w-48"
          >
            {RESULTADOS.map((opcion) => (
              <option key={opcion.value} value={opcion.value}>
                {opcion.label}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="min-h-11 rounded-md bg-brand-slate px-4 font-sans text-sm font-semibold text-white hover:bg-brand-black">
          Filtrar
        </button>
      </form>

      <p className="font-sans text-sm text-brand-slate">
        {count ?? 0} {count === 1 ? "documento" : "documentos"}
      </p>

      <div className="min-w-0 overflow-x-auto rounded-lg bg-white shadow-sm">
        <table className="w-full min-w-[820px] text-left font-sans text-sm">
          <thead>
            <tr className="border-b border-brand-slate/10 text-xs font-semibold uppercase tracking-wide text-brand-slate/70">
              <th className="px-4 py-3">Folio</th>
              <th className="px-4 py-3">Cliente SICAR</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3">Resultado</th>
              <th className="px-4 py-3">Acción</th>
            </tr>
          </thead>
          <tbody>
            {(data ?? []).length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-brand-slate/70">
                  No hay ventas con esos filtros.
                </td>
              </tr>
            )}
            {(data ?? []).map((row) => {
              const miembro = Array.isArray(row.club57_members) ? row.club57_members[0] : row.club57_members;
              const esDevolucion = row.tipo_doc === "devolucion";
              return (
                <tr key={row.id as string} className="border-b border-brand-slate/10 align-top last:border-0">
                  <td className="px-4 py-3">
                    <span className="tabular-nums">{row.folio as number}</span>
                    {esDevolucion && (
                      <span className="block text-xs text-brand-slate">Devolución de la venta {row.doc_origen_folio as number}</span>
                    )}
                    <span className="block text-xs text-brand-slate/60">{fechaHora.format(new Date(row.fecha as string))}</span>
                  </td>
                  <td className="px-4 py-3">
                    {nombreSinNivel(row.nombre as string)}
                    {row.clave ? <span className="block text-xs text-brand-slate/60">Clave {row.clave as string}</span> : null}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {esDevolucion ? "−" : ""}
                    {pesos.format(Number(row.total))}
                    {row.estado === "por_pagar" && <span className="block text-xs text-brand-slate/60">A crédito</span>}
                  </td>
                  <td className="px-4 py-3">
                    {esDevolucion ? "Devolución" : (RESULTADO_LABEL[row.resultado as string] ?? row.resultado)}
                    {row.resultado === "excluida" && row.motivo_exclusion && !esDevolucion ? (
                      <span className="block text-xs text-brand-slate">{MOTIVO_EXCLUSION_LABEL[row.motivo_exclusion as MotivoExclusion]}</span>
                    ) : null}
                    {row.member_id ? (
                      <Link
                        href={`/admin/lealtad/clientes/${row.member_id}`}
                        className="block text-xs text-brand-slate underline underline-offset-2 hover:text-brand-black"
                      >
                        {(miembro?.full_name as string | undefined) ?? "Miembro"}
                        {row.puntos ? ` · ${row.puntos} pts` : ""}
                        {row.origen_asignacion ? ` (${ORIGEN_LABEL[row.origen_asignacion as string] ?? row.origen_asignacion})` : ""}
                      </Link>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    {row.resultado === "asignada" && !esDevolucion ? (
                      <AnularVentaButton ventaId={row.id as string} folio={row.folio as number} />
                    ) : (
                      <span className="text-brand-slate/50">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Pagination page={page} totalPages={totalPages} buildHref={buildHref} label="Paginación de ventas" />
    </div>
  );
}
