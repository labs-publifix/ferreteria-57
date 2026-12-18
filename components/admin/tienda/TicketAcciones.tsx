"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { revisarTicket } from "@/app/(admin)/admin/(protected)/lealtad/tienda/actions";

// Revisión manual de un ticket en revisión: aprobar (si la venta existe y
// está libre, suma los puntos) o rechazar con un motivo que ve el cliente.
export function TicketAcciones({ ticketId }: { ticketId: string }) {
  const router = useRouter();
  const motivoId = useId();
  const [modo, setModo] = useState<"inicio" | "rechazar">("inicio");
  const [motivo, setMotivo] = useState("");
  const [pendiente, setPendiente] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  async function enviar(accion: "aprobar" | "rechazar") {
    setPendiente(true);
    setMensaje(null);
    const resultado = await revisarTicket(ticketId, accion, accion === "rechazar" ? motivo : undefined);
    setPendiente(false);
    if (resultado.error) {
      setMensaje({ tipo: "error", texto: resultado.error });
      return;
    }
    if (resultado.estado === "aprobado") setMensaje({ tipo: "ok", texto: `Aprobado: ${resultado.puntos ?? 0} puntos.` });
    else if (resultado.estado === "rechazado") setMensaje({ tipo: "ok", texto: "Rechazado. Se le avisó al cliente." });
    else setMensaje({ tipo: "error", texto: "Sigue en revisión: la semana de ese ticket todavía no se carga o el folio no aparece." });
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-2">
      {modo === "inicio" ? (
        <div className="flex flex-wrap gap-x-3">
          <button
            type="button"
            disabled={pendiente}
            onClick={() => enviar("aprobar")}
            className="min-h-11 font-sans text-sm font-semibold text-brand-slate underline underline-offset-2 hover:text-brand-black disabled:opacity-50"
          >
            {pendiente ? "Revisando…" : "Aprobar"}
          </button>
          <button
            type="button"
            disabled={pendiente}
            onClick={() => setModo("rechazar")}
            className="min-h-11 font-sans text-sm text-red-700 underline underline-offset-2 hover:text-red-900 disabled:opacity-50"
          >
            Rechazar
          </button>
        </div>
      ) : (
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void enviar("rechazar");
          }}
        >
          <label htmlFor={motivoId} className="font-sans text-xs font-medium text-brand-black">
            Motivo (lo ve el cliente)
          </label>
          <input
            id={motivoId}
            value={motivo}
            onChange={(event) => setMotivo(event.target.value)}
            minLength={5}
            maxLength={200}
            required
            className="min-h-11 w-full rounded-md border border-brand-slate/30 px-3 font-sans text-sm"
          />
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={pendiente || motivo.trim().length < 5}
              className="min-h-11 font-sans text-sm font-semibold text-red-700 underline underline-offset-2 disabled:opacity-50"
            >
              {pendiente ? "Rechazando…" : "Confirmar rechazo"}
            </button>
            <button type="button" onClick={() => setModo("inicio")} className="min-h-11 font-sans text-sm text-brand-slate underline underline-offset-2">
              Cancelar
            </button>
          </div>
        </form>
      )}
      {mensaje && (
        <p role={mensaje.tipo === "error" ? "alert" : "status"} className={`text-xs ${mensaje.tipo === "error" ? "text-red-700" : "text-green-800"}`}>
          {mensaje.texto}
        </p>
      )}
    </div>
  );
}
