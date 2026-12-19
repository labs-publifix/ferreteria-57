import type { Metadata } from "next";
import Link from "next/link";
import { FileSpreadsheet, Mail, QrCode, Ticket, Upload, UserPlus, Users } from "lucide-react";
import { buttonClassName } from "@/components/ui";
import { DeshacerCargaButton } from "@/components/admin/tienda/DeshacerCargaButton";
import { createClient } from "@/lib/supabase/server";
import { todayInStoreTimezone } from "@/lib/marketing/visibility";
import { diasEntre, formatoDia, semanaAnterior } from "@/lib/club57/tienda/normalize";

export const metadata: Metadata = { title: "Compras en tienda — Club 57" };

const pesos = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });
const fechaHora = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Mexico_City" });
const porcentaje = (parte: number, total: number) => (total > 0 ? `${Math.round((parte / total) * 100)} %` : "—");

interface CargaRow {
  id: string;
  periodo_inicio: string;
  periodo_fin: string;
  es_recarga: boolean;
  estado: "confirmada" | "deshecha";
  resumen: Record<string, number>;
  created_at: string;
  created_by: string | null;
  deshecha_at: string | null;
}

interface IndicadorRow {
  periodo_inicio: string;
  periodo_fin: string;
  ventas: number;
  monto: number;
  ventas_miembros: number;
  monto_miembros: number;
  ventas_publico: number;
  altas_sucursal: number;
  altas_caja: number;
  tickets: number;
  tickets_aprobados: number;
  oportunidades_afiliadas: number;
}

// Club 57 › Compras en tienda: punto de partida de la carga semanal de
// SICAR, el catálogo mensual, los tickets y los indicadores de afiliación.
export default async function ComprasEnTiendaPage() {
  const supabase = await createClient();
  const hoy = todayInStoreTimezone();
  const [cargasRes, catalogoRes, ticketsRes, indicadoresRes, personalRes] = await Promise.all([
    supabase
      .from("club57_sicar_cargas")
      .select("id, periodo_inicio, periodo_fin, es_recarga, estado, resumen, created_at, created_by, deshecha_at")
      .eq("tipo", "semanal")
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("club57_sicar_cargas")
      .select("created_at, resumen")
      .eq("tipo", "catalogo")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from("club57_sicar_tickets").select("id", { count: "exact", head: true }).eq("estado", "en_revision"),
    supabase.rpc("club57_sicar_indicadores", { p_limite: 8 }),
    supabase.from("profiles").select("id, full_name").in("role", ["admin", "operador"]),
  ]);

  const cargas = (cargasRes.data ?? []) as CargaRow[];
  const indicadores = (indicadoresRes.data ?? []) as IndicadorRow[];
  const personal = new Map((personalRes.data ?? []).map((row) => [row.id as string, (row.full_name as string | null) ?? "—"]));
  const ultimaSemana = cargas.find((carga) => carga.estado === "confirmada");
  const sugerida = semanaAnterior(hoy);
  const semanaPendiente =
    !ultimaSemana || ultimaSemana.periodo_fin < sugerida.inicio ? sugerida : null;
  const diasCatalogo = catalogoRes.data ? diasEntre((catalogoRes.data.created_at as string).slice(0, 10), hoy) : null;
  const ticketsPendientes = ticketsRes.count ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/admin/lealtad" className="font-sans text-sm text-brand-slate underline underline-offset-2 hover:text-brand-black">
          ← Club 57
        </Link>
        <h1 className="mt-2 font-display text-xl uppercase text-brand-slate sm:text-2xl">Compras en tienda</h1>
        <p className="mt-1 max-w-prose font-sans text-sm text-brand-slate/70">
          Cada lunes se suben los dos reportes de SICAR de la semana anterior (Reporte de Ventas y Ventas por cliente) y los
          miembros vinculados reciben sus puntos. Una vez al mes se actualiza el catálogo de clientes.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Estado
          titulo="Siguiente carga"
          valor={semanaPendiente ? `${formatoDia(semanaPendiente.inicio)} – ${formatoDia(semanaPendiente.fin)}` : "Al día"}
          detalle={
            ultimaSemana
              ? `Última semana cargada: ${formatoDia(ultimaSemana.periodo_inicio)} – ${formatoDia(ultimaSemana.periodo_fin)}`
              : "Todavía no hay cargas"
          }
          alerta={Boolean(semanaPendiente)}
        />
        <Estado
          titulo="Catálogo de clientes"
          valor={diasCatalogo === null ? "Sin cargar" : diasCatalogo === 0 ? "Actualizado hoy" : `Hace ${diasCatalogo} días`}
          detalle={
            catalogoRes.data
              ? `${(catalogoRes.data.resumen as Record<string, number>)?.clientes ?? 0} clientes`
              : "Súbelo antes de la primera carga"
          }
          alerta={diasCatalogo === null || diasCatalogo > 35}
        />
        <Estado
          titulo="Tickets en revisión"
          valor={String(ticketsPendientes)}
          detalle="Se resuelven solos al cargar su semana"
          alerta={false}
        />
        <Estado
          titulo="Ventas a miembros"
          valor={indicadores[0] ? porcentaje(indicadores[0].monto_miembros, indicadores[0].monto) : "—"}
          detalle={indicadores[0] ? `Del monto de la semana del ${formatoDia(indicadores[0].periodo_inicio)}` : "Sin datos todavía"}
          alerta={false}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <Link href="/admin/lealtad/tienda/cargar" className={buttonClassName("primary")}>
          <Upload className="size-4" aria-hidden="true" />
          Nueva carga semanal
        </Link>
        <Link href="/admin/lealtad/tienda/catalogo" className={buttonClassName("secondary")}>
          <FileSpreadsheet className="size-4" aria-hidden="true" />
          Catálogo de clientes
        </Link>
        <Link href="/admin/lealtad/tienda/tickets" className={buttonClassName("secondary")}>
          <Ticket className="size-4" aria-hidden="true" />
          Tickets{ticketsPendientes > 0 ? ` (${ticketsPendientes})` : ""}
        </Link>
        <Link href="/admin/lealtad/tienda/oportunidades" className={buttonClassName("secondary")}>
          <UserPlus className="size-4" aria-hidden="true" />
          Oportunidades
        </Link>
        <Link href="/admin/lealtad/tienda/ventas" className={buttonClassName("secondary")}>
          <Users className="size-4" aria-hidden="true" />
          Ventas cargadas
        </Link>
        <Link href="/admin/lealtad/tienda/qr" className={buttonClassName("secondary")}>
          <QrCode className="size-4" aria-hidden="true" />
          QR de la sucursal
        </Link>
        <Link href="/admin/lealtad/tienda/correos" className={buttonClassName("secondary")}>
          <Mail className="size-4" aria-hidden="true" />
          Correos
        </Link>
      </div>

      <section aria-labelledby="cargas-titulo" className="flex flex-col gap-3">
        <h2 id="cargas-titulo" className="font-display text-lg uppercase text-brand-slate">
          Cargas semanales
        </h2>
        {cargas.length === 0 ? (
          <p className="rounded-lg bg-white p-6 text-center font-sans text-sm text-brand-slate/70 shadow-sm">
            Todavía no hay cargas. Empieza por el catálogo de clientes y después sube la primera semana.
          </p>
        ) : (
          <div className="min-w-0 overflow-x-auto rounded-lg bg-white shadow-sm">
            <table className="w-full min-w-[880px] text-left font-sans text-sm">
              <thead>
                <tr className="border-b border-brand-slate/10 text-xs font-semibold uppercase tracking-wide text-brand-slate/70">
                  <th className="px-4 py-3">Periodo</th>
                  <th className="px-4 py-3">Ventas nuevas</th>
                  <th className="px-4 py-3">Asignadas</th>
                  <th className="px-4 py-3">Puntos</th>
                  <th className="px-4 py-3">Revertidos</th>
                  <th className="px-4 py-3">Subida</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">
                    <span className="sr-only">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {cargas.map((carga) => {
                  const resumen = carga.resumen ?? {};
                  return (
                    <tr key={carga.id} className="border-b border-brand-slate/10 align-top last:border-0">
                      <td className="px-4 py-3 text-brand-black">
                        {formatoDia(carga.periodo_inicio)} – {formatoDia(carga.periodo_fin)}
                        {carga.es_recarga && (
                          <span className="ml-2 rounded-full bg-brand-slate/10 px-2 py-0.5 text-xs font-semibold text-brand-slate">
                            Recarga
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">{resumen.ventas_nuevas ?? 0}</td>
                      <td className="px-4 py-3">
                        {resumen.asignadas ?? 0}
                        <span className="block text-xs text-brand-slate/70">
                          {resumen.miembros ?? 0} {resumen.miembros === 1 ? "miembro" : "miembros"}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium">{resumen.puntos ?? 0} pts</td>
                      <td className="px-4 py-3">
                        {resumen.puntos_revertidos ? `−${resumen.puntos_revertidos} pts` : "—"}
                        {resumen.canceladas ? (
                          <span className="block text-xs text-brand-slate/70">{resumen.canceladas} canceladas</span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-brand-slate">
                        {fechaHora.format(new Date(carga.created_at))}
                        <span className="block text-xs text-brand-slate/70">{personal.get(carga.created_by ?? "") ?? "—"}</span>
                      </td>
                      <td className="px-4 py-3">
                        {carga.estado === "confirmada" ? (
                          <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-800">Confirmada</span>
                        ) : (
                          <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-800">Deshecha</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {carga.estado === "confirmada" && (
                          <DeshacerCargaButton
                            cargaId={carga.id}
                            periodo={`${formatoDia(carga.periodo_inicio)} al ${formatoDia(carga.periodo_fin)}`}
                          />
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

      <section aria-labelledby="indicadores-titulo" className="flex flex-col gap-3">
        <div>
          <h2 id="indicadores-titulo" className="font-display text-lg uppercase text-brand-slate">
            Indicadores de afiliación
          </h2>
          <p className="mt-1 max-w-prose font-sans text-sm text-brand-slate/70">
            Por semana cargada. «Ventas a miembros» no cuenta las cuentas internas. Las altas de la sucursal son las del QR
            de la tienda; las de caja, las que hizo un vendedor.
          </p>
        </div>
        {indicadores.length === 0 ? (
          <p className="rounded-lg bg-white p-6 text-center font-sans text-sm text-brand-slate/70 shadow-sm">
            Aparecen después de la primera carga semanal.
          </p>
        ) : (
          <div className="min-w-0 overflow-x-auto rounded-lg bg-white shadow-sm">
            <table className="w-full min-w-[860px] text-left font-sans text-sm">
              <thead>
                <tr className="border-b border-brand-slate/10 text-xs font-semibold uppercase tracking-wide text-brand-slate/70">
                  <th className="px-4 py-3">Semana</th>
                  <th className="px-4 py-3">Ventas a miembros</th>
                  <th className="px-4 py-3">Monto a miembros</th>
                  <th className="px-4 py-3">Público en General</th>
                  <th className="px-4 py-3">Altas QR / caja</th>
                  <th className="px-4 py-3">Tickets aprobados</th>
                  <th className="px-4 py-3">Oportunidades afiliadas</th>
                </tr>
              </thead>
              <tbody>
                {indicadores.map((fila) => (
                  <tr key={fila.periodo_inicio} className="border-b border-brand-slate/10 last:border-0">
                    <td className="px-4 py-3 text-brand-black">
                      {formatoDia(fila.periodo_inicio)} – {formatoDia(fila.periodo_fin)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-medium">{porcentaje(fila.ventas_miembros, fila.ventas)}</span>
                      <span className="block text-xs text-brand-slate/70">
                        {fila.ventas_miembros} de {fila.ventas}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-medium">{porcentaje(Number(fila.monto_miembros), Number(fila.monto))}</span>
                      <span className="block text-xs text-brand-slate/70">
                        {pesos.format(Number(fila.monto_miembros))} de {pesos.format(Number(fila.monto))}
                      </span>
                    </td>
                    <td className="px-4 py-3">{porcentaje(fila.ventas_publico, fila.ventas)}</td>
                    <td className="px-4 py-3">
                      {fila.altas_sucursal} / {fila.altas_caja}
                    </td>
                    <td className="px-4 py-3">
                      {fila.tickets_aprobados} de {fila.tickets}
                    </td>
                    <td className="px-4 py-3">{fila.oportunidades_afiliadas}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function Estado({ titulo, valor, detalle, alerta }: { titulo: string; valor: string; detalle: string; alerta: boolean }) {
  return (
    <div className={`rounded-lg bg-white p-4 shadow-sm ${alerta ? "border-l-4 border-brand-orange" : ""}`}>
      <p className="font-sans text-xs font-semibold uppercase tracking-wide text-brand-slate/70">{titulo}</p>
      <p className="mt-1 font-display text-lg text-brand-black">{valor}</p>
      <p className="mt-1 font-sans text-xs text-brand-slate/70">{detalle}</p>
    </div>
  );
}
