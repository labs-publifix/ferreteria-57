import type { Metadata } from "next";
import Link from "next/link";
import { Pagination } from "@/components/admin/Pagination";
import { TicketAcciones } from "@/components/admin/tienda/TicketAcciones";
import { createClient } from "@/lib/supabase/server";
import { formatoDia } from "@/lib/club57/tienda/normalize";

export const metadata: Metadata = { title: "Tickets — Compras en tienda" };

const POR_PAGINA = 40;
const pesos = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const fechaHora = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Mexico_City" });

const ESTADOS = [
  { value: "en_revision", label: "En revisión" },
  { value: "aprobado", label: "Aprobados" },
  { value: "rechazado", label: "Rechazados" },
  { value: "todos", label: "Todos" },
] as const;

const ESTADO_LABEL: Record<string, { texto: string; clase: string }> = {
  en_revision: { texto: "En revisión", clase: "bg-amber-50 text-amber-900" },
  aprobado: { texto: "Aprobado", clase: "bg-green-50 text-green-800" },
  rechazado: { texto: "Rechazado", clase: "bg-red-50 text-red-700" },
};

export default async function TicketsTiendaPage({ searchParams }: { searchParams: Record<string, string | undefined> }) {
  const supabase = await createClient();
  const estado = ESTADOS.some((opcion) => opcion.value === searchParams.estado) ? searchParams.estado! : "en_revision";
  const paginaPedida = Number.parseInt(searchParams.page ?? "1", 10);
  const page = Number.isFinite(paginaPedida) && paginaPedida > 0 ? paginaPedida : 1;

  let query = supabase
    .from("club57_sicar_tickets")
    .select("id, member_id, folio, fecha, total, estado, motivo, puntos, created_at, resuelto_at, club57_members(full_name, email)", {
      count: "exact",
    });
  if (estado !== "todos") query = query.eq("estado", estado);
  const { data, count } = await query.order("created_at", { ascending: false }).range((page - 1) * POR_PAGINA, page * POR_PAGINA - 1);
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / POR_PAGINA));
  const buildHref = (pagina: number) =>
    `/admin/lealtad/tienda/tickets?estado=${estado}${pagina > 1 ? `&page=${pagina}` : ""}`;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/admin/lealtad/tienda" className="font-sans text-sm text-brand-slate underline underline-offset-2 hover:text-brand-black">
          ← Compras en tienda
        </Link>
        <h1 className="mt-2 font-display text-xl uppercase text-brand-slate sm:text-2xl">Tickets registrados</h1>
        <p className="mt-1 max-w-prose font-sans text-sm text-brand-slate/70">
          Los miembros registran el folio, la fecha y el total de su ticket. Si la semana ya está cargada y la venta cuadra,
          se aprueban solos; si no, esperan aquí hasta la carga de su semana. Solo los casos raros necesitan revisión manual.
        </p>
      </div>

      <nav aria-label="Filtrar por estado" className="flex flex-wrap gap-2">
        {ESTADOS.map((opcion) => (
          <Link
            key={opcion.value}
            href={`/admin/lealtad/tienda/tickets?estado=${opcion.value}`}
            aria-current={estado === opcion.value ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-full px-4 font-sans text-sm ${
              estado === opcion.value ? "bg-brand-slate text-white" : "bg-white text-brand-slate shadow-sm hover:bg-brand-gray"
            }`}
          >
            {opcion.label}
          </Link>
        ))}
      </nav>

      <div className="min-w-0 overflow-x-auto rounded-lg bg-white shadow-sm">
        <table className="w-full min-w-[760px] text-left font-sans text-sm">
          <thead>
            <tr className="border-b border-brand-slate/10 text-xs font-semibold uppercase tracking-wide text-brand-slate/70">
              <th className="px-4 py-3">Miembro</th>
              <th className="px-4 py-3">Ticket</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3">Acción</th>
            </tr>
          </thead>
          <tbody>
            {(data ?? []).length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-brand-slate/70">
                  {estado === "en_revision" ? "No hay tickets en revisión." : "No hay tickets en esta vista."}
                </td>
              </tr>
            )}
            {(data ?? []).map((row) => {
              const miembro = Array.isArray(row.club57_members) ? row.club57_members[0] : row.club57_members;
              const etiqueta = ESTADO_LABEL[row.estado as string];
              return (
                <tr key={row.id as string} className="border-b border-brand-slate/10 align-top last:border-0">
                  <td className="px-4 py-3">
                    <Link href={`/admin/lealtad/clientes/${row.member_id}`} className="text-brand-slate underline underline-offset-2 hover:text-brand-black">
                      {(miembro?.full_name as string | undefined) ?? "—"}
                    </Link>
                    <span className="block text-xs text-brand-slate/60">Registrado {fechaHora.format(new Date(row.created_at as string))}</span>
                  </td>
                  <td className="px-4 py-3">
                    Folio <strong className="tabular-nums">{row.folio as number}</strong>
                    <span className="block text-xs text-brand-slate">
                      {formatoDia(row.fecha as string)} · {pesos.format(Number(row.total))}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${etiqueta?.clase ?? ""}`}>{etiqueta?.texto ?? row.estado}</span>
                    {row.puntos ? <span className="block text-xs text-brand-black">{row.puntos as number} pts</span> : null}
                    {row.motivo ? <span className="mt-1 block max-w-xs text-xs text-brand-slate">{row.motivo as string}</span> : null}
                  </td>
                  <td className="px-4 py-3">{row.estado === "en_revision" ? <TicketAcciones ticketId={row.id as string} /> : <span className="text-brand-slate/50">—</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Pagination page={page} totalPages={totalPages} buildHref={buildHref} label="Paginación de tickets" />
    </div>
  );
}
