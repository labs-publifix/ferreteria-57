import type React from "react";
import { Download, FileText } from "lucide-react";
import { buttonClassName } from "@/components/ui";
import {
  ESTADO_CICLO_CLASS,
  ESTADO_CICLO_LABEL,
  fechaCorta,
  fechaLarga,
  periodoLabel,
  plazoPago,
  sumarDias,
  type Ciclo,
  type CicloLinea,
} from "@/lib/club57/empresas/cortes";

const pesos = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const fmtSemana = new Intl.DateTimeFormat("es-MX", { weekday: "short", timeZone: "UTC" });
const diaSemana = (fecha: string) => fmtSemana.format(new Date(`${fecha}T12:00:00Z`)).replace(".", "");

export interface ObservacionCorte {
  id: string;
  ciclo_id: string;
  order_id: string;
  comentario: string;
  estado: "abierta" | "resuelta";
  respuesta: string | null;
  created_at: string;
}

export function DocumentosCorte({ ciclo }: { ciclo: Ciclo }) {
  const base = `/api/empresa/cortes/${ciclo.id}`;
  const link = (href: string, label: string, Icon = Download) => (
    <a href={href} className={buttonClassName("secondary", "min-h-10 px-3 text-sm")}>
      <Icon className="size-4" aria-hidden="true" strokeWidth={2} />
      {label}
    </a>
  );
  return (
    <div className="flex flex-wrap gap-2">
      {link(`${base}/pdf`, "Estado de cuenta (PDF)", FileText)}
      {link(`${base}/nomina`, "Excel para nómina")}
      {link(`${base}/detalle`, "Excel de detalle")}
      {ciclo.tiene_pdf && link(`${base}/factura-pdf`, "Factura PDF", FileText)}
      {ciclo.tiene_xml && link(`${base}/factura-xml`, "Factura XML")}
    </div>
  );
}

/** Resumen del estado del ciclo (factura y pago), común al portal y al panel. */
export function EstadoCorteTexto({ ciclo, plazoDias = null }: { ciclo: Ciclo; plazoDias?: number | null }) {
  if (ciclo.estado === "revision" || ciclo.estado === "conciliado") {
    return (
      <p className="font-sans text-sm text-brand-black">
        Por facturar: Ferretería 57 envía la factura el día siguiente al corte
        {plazoDias !== null ? ` y desde que llega hay ${plazoDias} días naturales para pagarla` : ""}.
      </p>
    );
  }
  if (ciclo.estado === "facturado" || ciclo.estado === "vencido") {
    return (
      <p className={`font-sans text-sm ${ciclo.estado === "vencido" ? "font-semibold text-red-700" : "text-brand-black"}`}>
        Factura <strong>{ciclo.factura_folio}</strong>
        {ciclo.factura_fecha ? ` del ${fechaCorta(ciclo.factura_fecha)}` : ""} por {pesos.format(ciclo.factura_monto ?? 0)}.{" "}
        {ciclo.estado === "vencido"
          ? `El pago venció el ${ciclo.pago_vence ? fechaCorta(ciclo.pago_vence) : "—"}: las compras con cargo a la empresa están pausadas.`
          : `Fecha límite de pago: ${ciclo.pago_vence ? fechaCorta(ciclo.pago_vence) : "—"}.`}
      </p>
    );
  }
  if (ciclo.estado === "pagado") {
    return (
      <p className="font-sans text-sm text-brand-black">
        {ciclo.pago_fecha
          ? `Pagado el ${fechaCorta(ciclo.pago_fecha)} · ${pesos.format(ciclo.pago_monto ?? 0)}${ciclo.pago_referencia ? ` · ${ciclo.pago_referencia}` : ""}.`
          : ciclo.nota ?? "Pagado."}
        {ciclo.factura_folio ? ` Factura ${ciclo.factura_folio}.` : ""}
      </p>
    );
  }
  return null;
}

// Portal Empresa · Estados de cuenta: lo que hay que pagar y para cuándo
// (arriba, en grande), el corte en curso y los cerrados con sus documentos.
export function CortesManager({
  ciclos,
  detalles,
  observaciones,
  credito,
  plazoDias,
  hoy,
}: {
  ciclos: Ciclo[];
  detalles: Record<string, CicloLinea[]>;
  observaciones: ObservacionCorte[];
  credito: { limite: number | null; comprometido: number; disponible: number } | null;
  plazoDias: number | null;
  hoy: string;
}) {
  const abierto = ciclos.find((c) => c.estado === "abierto") ?? null;
  const cerrados = ciclos.filter((c) => c.estado !== "abierto");
  const porPagar = cerrados
    .filter((c) => ["revision", "conciliado", "facturado", "vencido"].includes(c.estado))
    .sort((a, b) => a.periodo_fin.localeCompare(b.periodo_fin));

  return (
    <div className="flex flex-col gap-6">
      {porPagar.map((ciclo) => (
        <PagoCard key={ciclo.id} ciclo={ciclo} plazoDias={plazoDias} hoy={hoy} />
      ))}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-lg bg-white px-5 py-4 shadow-sm">
          <p className="font-sans text-xs text-brand-slate/70">Crédito disponible con Ferretería 57</p>
          <p className="mt-1 font-display text-2xl text-brand-black">{credito ? pesos.format(credito.disponible) : "—"}</p>
          {credito?.limite !== null && credito?.limite !== undefined && (
            <p className="font-sans text-xs text-brand-slate">
              de {pesos.format(credito.limite)} · se libera al pagar cada corte
            </p>
          )}
        </div>
        <div className="rounded-lg bg-white px-5 py-4 shadow-sm">
          <p className="font-sans text-xs text-brand-slate/70">Corte en curso</p>
          {abierto ? (
            <>
              <p className="mt-1 font-display text-2xl text-brand-black">{pesos.format(abierto.total)}</p>
              <p className="font-sans text-xs text-brand-slate">
                {abierto.pedidos} {abierto.pedidos === 1 ? "pedido autorizado" : "pedidos autorizados"} · cierra el {fechaCorta(abierto.periodo_fin)}
              </p>
            </>
          ) : (
            <p className="mt-1 font-sans text-sm text-brand-slate">Sin compras autorizadas en el periodo actual.</p>
          )}
        </div>
      </div>

      {cerrados.length === 0 ? (
        <p className="rounded-lg bg-white p-6 text-center font-sans text-sm text-brand-slate/80 shadow-sm">
          Aún no hay estados de cuenta. Al pasar tu día de corte, aquí verás el de cada periodo con su PDF y sus Excel.
        </p>
      ) : (
        <ul className="flex flex-col gap-4">
          {cerrados.map((ciclo) => (
            <CorteCard
              key={ciclo.id}
              ciclo={ciclo}
              lineas={detalles[ciclo.id] ?? []}
              observaciones={observaciones.filter((o) => o.ciclo_id === ciclo.id)}
              plazoDias={plazoDias}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

/** Texto bajo el número grande: «días te quedan», «es el último día»… */
function cuentaRegresiva(restantes: number): string {
  if (restantes > 1) return "días te quedan";
  if (restantes === 1) return "día te queda";
  if (restantes === 0) return "es el último día";
  return restantes === -1 ? "día de atraso" : "días de atraso";
}

function PagoCard({ ciclo, plazoDias, hoy }: { ciclo: Ciclo; plazoDias: number | null; hoy: string }) {
  const plazo = plazoPago(ciclo, plazoDias, hoy);
  const vencido = ciclo.estado === "vencido" || (plazo !== null && plazo.restantes < 0);
  const monto = ciclo.factura_monto ?? ciclo.total;
  const titulo = `pago-${ciclo.id}`;
  const urgente = plazo !== null && plazo.restantes <= 1;
  const recibe = plazo ? sumarDias(plazo.vence, -plazo.dias.length) : "";

  return (
    <section
      aria-labelledby={titulo}
      className={`overflow-hidden rounded-lg border-l-4 bg-white shadow-sm ${vencido ? "border-red-600" : "border-brand-orange"}`}
    >
      <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
        <div className="min-w-0">
          <p className={`font-sans text-xs font-semibold uppercase tracking-[0.16em] ${vencido ? "text-red-700" : "text-brand-orange"}`}>
            {vencido ? "Pago vencido" : plazo?.estimado ? "Tu factura está en camino" : "Por pagar"} · Corte{" "}
            {periodoLabel(ciclo.periodo_inicio, ciclo.periodo_fin)}
          </p>
          <h2 id={titulo} className="mt-2 font-display text-3xl text-brand-black sm:text-4xl">
            {pesos.format(monto)}
          </h2>
          {plazo ? (
            <p className="mt-2 font-sans text-base text-brand-black sm:text-lg">
              {vencido ? "El plazo terminó el " : plazo.estimado ? "Tendrás hasta el " : "Paga a más tardar el "}
              <strong className="font-semibold">{fechaLarga(plazo.vence)}</strong>
            </p>
          ) : (
            <p className="mt-2 font-sans text-base text-brand-black">Ferretería 57 te enviará la factura con su fecha límite de pago.</p>
          )}
          <p className="mt-1 font-sans text-sm text-brand-slate">
            {vencido
              ? "Las compras con «Cargo a mi empresa» están pausadas hasta que registremos tu pago."
              : plazo?.estimado
                ? "La fecha es la que tendrá si la factura llega hoy: el plazo corre desde que la recibes."
                : ciclo.factura_folio
                  ? `Factura ${ciclo.factura_folio}${ciclo.factura_fecha ? ` del ${fechaCorta(ciclo.factura_fecha)}` : ""}.`
                  : null}
          </p>
        </div>

        {plazo && (
          <div
            className={`flex shrink-0 items-center gap-3 rounded-lg px-4 py-3 sm:flex-col sm:items-end sm:gap-0 sm:text-right ${
              vencido ? "bg-red-50 text-red-800" : urgente ? "bg-brand-orange text-brand-black" : "bg-brand-gray text-brand-black"
            }`}
          >
            <p className="font-display text-4xl leading-none sm:text-5xl">{plazo.restantes === 0 ? "Hoy" : Math.abs(plazo.restantes)}</p>
            <p className="font-sans text-sm font-semibold">{cuentaRegresiva(plazo.restantes)}</p>
          </div>
        )}
      </div>

      {plazo && plazo.dias.length > 0 && (
        <div className="border-t border-brand-slate/10 px-5 pb-5 pt-4 sm:px-6">
          <p className="font-sans text-xs font-semibold uppercase tracking-[0.14em] text-brand-slate/80">
            Tus {plazo.dias.length} días para pagar · cuentan sábados y domingos
          </p>
          <ol
            className="mt-3 grid grid-cols-[repeat(var(--dias),minmax(0,1fr))] gap-1.5 sm:grid-cols-[repeat(var(--dias-sm),minmax(0,1fr))] sm:gap-2"
            style={{ "--dias": Math.min(plazo.dias.length, 7), "--dias-sm": Math.min(plazo.dias.length + 1, 8) } as React.CSSProperties}
          >
            {plazo.dias.length <= 7 && (
              <li className="hidden min-w-0 flex-col rounded-md sm:flex border border-dashed border-brand-slate/30 px-2 py-2 text-brand-slate sm:px-3 sm:py-2.5">
                <span className="font-sans text-[11px] font-semibold uppercase sm:text-xs">{diaSemana(recibe)}</span>
                <span className="font-display text-lg leading-tight sm:text-2xl">{Number(recibe.slice(8, 10))}</span>
                <span className="truncate font-sans text-[11px] sm:text-xs">{plazo.estimado ? "Llega la factura" : "Recibes la factura"}</span>
              </li>
            )}
            {plazo.dias.map((d) => {
              const clase = d.ultimo
                ? vencido
                  ? "bg-red-600 text-white"
                  : "bg-brand-orange text-brand-black"
                : d.estado === "pasado"
                  ? "bg-brand-gray/60 text-brand-slate/60"
                  : "bg-brand-gray text-brand-black";
              return (
                <li
                  key={d.fecha}
                  aria-current={d.estado === "hoy" ? "date" : undefined}
                  className={`flex min-w-0 flex-col rounded-md px-2 py-2 sm:px-3 sm:py-2.5 ${clase} ${
                    d.estado === "hoy" ? "ring-2 ring-brand-slate ring-offset-1" : ""
                  }`}
                >
                  <span className="font-sans text-[11px] font-semibold uppercase sm:text-xs">{d.semana}</span>
                  <span className="font-display text-lg leading-tight sm:text-2xl">{d.etiqueta.split(" ")[0]}</span>
                  <span className="truncate font-sans text-[11px] sm:text-xs">
                    {d.ultimo ? (
                      <>
                        Último<span className="hidden sm:inline"> día</span>
                      </>
                    ) : d.estado === "hoy" ? (
                      "Hoy"
                    ) : (
                      `Día ${d.numero}`
                    )}
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="mt-3 font-sans text-xs text-brand-slate">
            Si el pago no se registra a tiempo, «Cargo a mi empresa» se pausa para todo tu equipo hasta recibirlo. Al pagar se libera tu
            crédito y los puntos Club 57 de tu empresa.
          </p>
        </div>
      )}
    </section>
  );
}

function CorteCard({
  ciclo,
  lineas,
  observaciones,
  plazoDias,
}: {
  ciclo: Ciclo;
  lineas: CicloLinea[];
  observaciones: ObservacionCorte[];
  plazoDias: number | null;
}) {
  const folio = (orderId: string) => lineas.find((l) => l.order_id === orderId)?.order_number ?? "Pedido";

  return (
    <li className={`rounded-lg bg-white p-4 shadow-sm sm:p-5 ${ciclo.estado === "vencido" ? "border-l-4 border-red-600" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-sans text-base font-semibold text-brand-black">Corte {periodoLabel(ciclo.periodo_inicio, ciclo.periodo_fin)}</h3>
          <p className="mt-1 flex flex-wrap items-center gap-2 font-sans text-sm text-brand-slate">
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${ESTADO_CICLO_CLASS[ciclo.estado]}`}>
              {ESTADO_CICLO_LABEL[ciclo.estado]}
            </span>
            {ciclo.pedidos} {ciclo.pedidos === 1 ? "pedido" : "pedidos"}
          </p>
        </div>
        <p className="font-display text-2xl text-brand-black">{pesos.format(ciclo.total)}</p>
      </div>

      <div className="mt-3">
        <EstadoCorteTexto ciclo={ciclo} plazoDias={plazoDias} />
      </div>
      <div className="mt-3">
        <DocumentosCorte ciclo={ciclo} />
      </div>

      {observaciones.length > 0 && (
        <ul className="mt-4 flex flex-col gap-2">
          {observaciones.map((o) => (
            <li key={o.id} className="rounded-md bg-brand-gray/60 px-4 py-3 font-sans text-sm">
              <p className="text-brand-black">
                <span className="font-semibold">{folio(o.order_id)}</span> · {o.comentario}
              </p>
              <p className="mt-1 text-xs">
                <span
                  className={`rounded-full px-2 py-0.5 font-semibold ${o.estado === "abierta" ? "bg-orange-100 text-orange-800" : "bg-green-100 text-green-800"}`}
                >
                  {o.estado === "abierta" ? "En revisión por Ferretería 57" : "Resuelta"}
                </span>
                {o.respuesta && <span className="ml-2 text-brand-slate">{o.respuesta}</span>}
              </p>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
