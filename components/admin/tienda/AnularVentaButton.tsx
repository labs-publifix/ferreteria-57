"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { anularVentaTienda } from "@/app/(admin)/admin/(protected)/lealtad/tienda/actions";

// Anula los puntos de una venta de tienda ya asignada (por ejemplo, una
// devolución que no pasó por SICAR). Pide un motivo que queda en el historial.
export function AnularVentaButton({ ventaId, folio }: { ventaId: string; folio: number }) {
  const router = useRouter();
  const notaId = useId();
  const [abierto, setAbierto] = useState(false);
  const [nota, setNota] = useState("");
  const [pendiente, setPendiente] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  async function anular(event: React.FormEvent) {
    event.preventDefault();
    setPendiente(true);
    setMensaje(null);
    const resultado = await anularVentaTienda(ventaId, nota);
    setPendiente(false);
    if (resultado.error) {
      setMensaje({ tipo: "error", texto: resultado.error });
      return;
    }
    setAbierto(false);
    setMensaje({ tipo: "ok", texto: `Se anularon ${resultado.puntos ?? 0} puntos.` });
    router.refresh();
  }

  if (!abierto) {
    return (
      <div className="flex flex-col gap-1">
        <button
          type="button"
          onClick={() => setAbierto(true)}
          className="min-h-11 text-left font-sans text-sm text-red-700 underline underline-offset-2 hover:text-red-900"
        >
          Anular puntos
        </button>
        {mensaje && (
          <p role="status" className="text-xs text-green-800">
            {mensaje.texto}
          </p>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={anular} className="flex min-w-56 flex-col gap-2">
      <label htmlFor={notaId} className="font-sans text-xs font-medium text-brand-black">
        Motivo para anular el folio {folio}
      </label>
      <textarea
        id={notaId}
        value={nota}
        onChange={(event) => setNota(event.target.value)}
        rows={2}
        minLength={10}
        maxLength={300}
        required
        className="w-full rounded-md border border-brand-slate/30 px-3 py-2 font-sans text-sm"
      />
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={pendiente || nota.trim().length < 10}
          className="min-h-11 font-sans text-sm font-semibold text-red-700 underline underline-offset-2 disabled:opacity-50"
        >
          {pendiente ? "Anulando…" : "Confirmar"}
        </button>
        <button type="button" onClick={() => setAbierto(false)} className="min-h-11 font-sans text-sm text-brand-slate underline underline-offset-2">
          Cancelar
        </button>
      </div>
      {mensaje?.tipo === "error" && (
        <p role="alert" className="text-xs text-red-700">
          {mensaje.texto}
        </p>
      )}
    </form>
  );
}
