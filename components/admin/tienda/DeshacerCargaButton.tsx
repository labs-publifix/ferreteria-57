"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ConfirmDialog } from "@/components/ui";
import { deshacerCarga } from "@/app/(admin)/admin/(protected)/lealtad/tienda/actions";

// Deshacer una carga semanal: revierte sus puntos (solo si siguen
// pendientes) y deja la semana libre para cargarla otra vez.
export function DeshacerCargaButton({ cargaId, periodo }: { cargaId: string; periodo: string }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [pendiente, setPendiente] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  async function confirmar() {
    setAbierto(false);
    setPendiente(true);
    setMensaje(null);
    const resultado = await deshacerCarga(cargaId);
    setPendiente(false);
    if (resultado.error) {
      setMensaje({ tipo: "error", texto: resultado.error });
      return;
    }
    setMensaje({ tipo: "ok", texto: `Listo: se revirtieron ${resultado.puntos ?? 0} puntos.` });
    router.refresh();
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={() => setAbierto(true)}
        disabled={pendiente}
        className="min-h-11 px-2 font-sans text-sm font-medium text-red-700 underline underline-offset-2 hover:text-red-900 disabled:opacity-50"
      >
        {pendiente ? "Deshaciendo…" : "Deshacer"}
      </button>
      {mensaje && (
        <p role={mensaje.tipo === "error" ? "alert" : "status"} className={`max-w-xs text-left text-xs ${mensaje.tipo === "error" ? "text-red-700" : "text-green-800"}`}>
          {mensaje.texto}
        </p>
      )}
      <ConfirmDialog
        open={abierto}
        title="¿Deshacer esta carga?"
        description={`Se revierten los puntos de las ventas del ${periodo} (siguen pendientes, el cliente no los ha podido usar) y la semana queda libre para cargarla otra vez. Las cancelaciones y devoluciones que esta carga aplicó a semanas anteriores se conservan.`}
        confirmLabel="Deshacer carga"
        tone="danger"
        onConfirm={confirmar}
        onCancel={() => setAbierto(false)}
      />
    </div>
  );
}
