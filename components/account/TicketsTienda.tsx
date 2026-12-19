"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Receipt } from "lucide-react";
import { Button } from "@/components/ui";
import { registrarTicketTienda } from "@/app/(site)/cuenta/actions";

export interface MiTicketTienda {
  id: string;
  folio: number;
  fecha: string;
  total: number;
  estado: "en_revision" | "aprobado" | "rechazado";
  motivo: string | null;
  puntos: number | null;
  created_at: string;
}

const pesos = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const ESTADO: Record<MiTicketTienda["estado"], { texto: string; clase: string }> = {
  en_revision: { texto: "En revisión", clase: "bg-amber-100 text-amber-800" },
  aprobado: { texto: "Aprobado", clase: "bg-green-100 text-green-800" },
  rechazado: { texto: "No aprobado", clase: "bg-red-100 text-red-700" },
};

function formatoDia(dia: string): string {
  const [anio, mes, d] = dia.split("-");
  return `${d}/${mes}/${anio}`;
}

function restarDias(dia: string, dias: number): string {
  const fecha = new Date(`${dia}T12:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() - dias);
  return fecha.toISOString().slice(0, 10);
}

// Compras en tienda en /cuenta: cómo suman las compras en sucursal y el
// registro de tickets para las que salieron como «Público en general».
export function TicketsTienda({ tickets, hoy, montoPorPunto }: { tickets: MiTicketTienda[]; hoy: string; montoPorPunto: number }) {
  const router = useRouter();
  const folioId = useId();
  const fechaId = useId();
  const totalId = useId();
  const [folio, setFolio] = useState("");
  const [fecha, setFecha] = useState(hoy);
  const [total, setTotal] = useState("");
  const [pendiente, setPendiente] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "aviso" | "error"; texto: string } | null>(null);

  async function enviar(event: React.FormEvent) {
    event.preventDefault();
    setPendiente(true);
    setMensaje(null);
    const resultado = await registrarTicketTienda({ folio, fecha, total });
    setPendiente(false);
    if (resultado.error) {
      setMensaje({ tipo: "error", texto: resultado.error });
      return;
    }
    if (resultado.estado === "aprobado") {
      setMensaje({ tipo: "ok", texto: `¡Listo! Sumaste ${resultado.puntos ?? 0} puntos. Quedan pendientes unos días antes de poder canjearlos.` });
    } else if (resultado.estado === "rechazado") {
      setMensaje({ tipo: "error", texto: resultado.motivo ?? "No pudimos aprobar ese ticket." });
    } else {
      setMensaje({
        tipo: "aviso",
        texto: "Recibimos tu ticket. Lo validamos cuando se carguen las ventas de esa semana (cada lunes) y te avisamos por correo.",
      });
    }
    setFolio("");
    setTotal("");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-5 text-left">
      <div className="rounded-lg bg-white p-5 shadow-sm">
        <h2 className="font-display text-base uppercase text-brand-slate">Tus compras en tienda también suman</h2>
        <ul className="mt-3 flex list-disc flex-col gap-1.5 pl-5 font-sans text-sm text-brand-black">
          <li>
            Si en caja te registran con tu nombre de cliente, pide que liguen tu cuenta de Club 57: desde entonces tus compras
            suman solas cada semana, sin hacer nada más.
          </li>
          <li>
            Si tu compra salió como «Público en general», registra aquí tu ticket dentro de los 30 días siguientes (hasta 10 por
            semana).
          </li>
          <li>Ganas 1 punto por cada {pesos.format(montoPorPunto)} de compra, igual que en la tienda en línea.</li>
        </ul>
      </div>

      <form onSubmit={enviar} className="flex flex-col gap-4 rounded-lg bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-base uppercase text-brand-slate">
          <Receipt className="size-5" aria-hidden="true" />
          Registrar un ticket
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor={folioId} className="mb-1.5 block font-sans text-sm font-medium text-brand-black">
              Folio
            </label>
            <input
              id={folioId}
              value={folio}
              onChange={(event) => setFolio(event.target.value)}
              inputMode="numeric"
              autoComplete="off"
              placeholder="Ej. 9036"
              required
              className="min-h-11 w-full rounded-md border border-brand-slate/30 bg-white px-3 py-2.5 font-sans text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-slate"
            />
          </div>
          <div>
            <label htmlFor={fechaId} className="mb-1.5 block font-sans text-sm font-medium text-brand-black">
              Fecha de la compra
            </label>
            <input
              id={fechaId}
              type="date"
              value={fecha}
              min={restarDias(hoy, 30)}
              max={hoy}
              onChange={(event) => setFecha(event.target.value)}
              required
              className="min-h-11 w-full rounded-md border border-brand-slate/30 bg-white px-3 py-2.5 font-sans text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-slate"
            />
          </div>
          <div>
            <label htmlFor={totalId} className="mb-1.5 block font-sans text-sm font-medium text-brand-black">
              Total del ticket
            </label>
            <input
              id={totalId}
              value={total}
              onChange={(event) => setTotal(event.target.value)}
              inputMode="decimal"
              autoComplete="off"
              placeholder="Ej. 1250.50"
              required
              className="min-h-11 w-full rounded-md border border-brand-slate/30 bg-white px-3 py-2.5 font-sans text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-slate"
            />
          </div>
        </div>
        <p className="font-sans text-xs text-brand-slate/70">El folio, la fecha y el total vienen impresos en tu ticket. Escríbelos tal cual.</p>
        {mensaje && (
          <p
            role={mensaje.tipo === "error" ? "alert" : "status"}
            className={`rounded-md px-4 py-2.5 font-sans text-sm ${
              mensaje.tipo === "ok" ? "bg-green-50 text-green-800" : mensaje.tipo === "aviso" ? "bg-amber-50 text-amber-900" : "bg-red-50 text-red-700"
            }`}
          >
            {mensaje.texto}
          </p>
        )}
        <div>
          <Button type="submit" disabled={pendiente}>
            {pendiente ? "Registrando…" : "Registrar ticket"}
          </Button>
        </div>
      </form>

      <div className="rounded-lg bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-display text-base uppercase text-brand-slate">Mis tickets</h2>
        {tickets.length === 0 ? (
          <p className="font-sans text-sm text-brand-slate/70">Todavía no registras tickets.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-brand-slate/10 font-sans text-sm">
            {tickets.map((ticket) => (
              <li key={ticket.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
                <div>
                  <p className="text-brand-black">
                    Folio <strong className="tabular-nums">{ticket.folio}</strong> · {formatoDia(ticket.fecha)}
                  </p>
                  <p className="text-xs text-brand-slate">{pesos.format(ticket.total)}</p>
                  {ticket.estado === "rechazado" && ticket.motivo && <p className="mt-1 max-w-md text-xs text-red-700">{ticket.motivo}</p>}
                  {ticket.estado === "en_revision" && (
                    <p className="mt-1 max-w-md text-xs text-brand-slate/70">Se valida cuando se carguen las ventas de esa semana.</p>
                  )}
                </div>
                <div className="text-right">
                  <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${ESTADO[ticket.estado].clase}`}>
                    {ESTADO[ticket.estado].texto}
                  </span>
                  {ticket.estado === "aprobado" && ticket.puntos ? <p className="mt-1 text-xs text-brand-black">+{ticket.puntos} pts</p> : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
