"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Link2, Search, Unlink } from "lucide-react";
import { ConfirmDialog } from "@/components/ui";
import {
  buscarClienteSicar,
  desvincularClaveSicar,
  vincularClaveSicar,
  type ClienteSicarBusqueda,
} from "@/app/(admin)/admin/(protected)/lealtad/tienda/vinculos-actions";
import type { ClaveVinculada } from "@/lib/club57/tienda/clavesMiembro";

// Liga la cuenta de Club 57 con su clave de cliente en SICAR. Con la clave
// ligada, la carga semanal le asigna los puntos de sus compras en tienda
// (y al ligarla recibe las de los últimos 7 días que ya estén cargadas).
export function ClavesSicarCard({
  memberId,
  claves,
  puedeQuitar,
}: {
  memberId: string;
  claves: ClaveVinculada[];
  puedeQuitar: boolean;
}) {
  const router = useRouter();
  const buscarId = useId();
  const [consulta, setConsulta] = useState("");
  const [resultados, setResultados] = useState<ClienteSicarBusqueda[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [pendiente, setPendiente] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [porQuitar, setPorQuitar] = useState<string | null>(null);
  const ultima = useRef(0);

  useEffect(() => {
    const texto = consulta.trim();
    if (texto.length < 2) {
      setResultados([]);
      return;
    }
    const turno = ++ultima.current;
    const timer = setTimeout(async () => {
      setBuscando(true);
      const respuesta = await buscarClienteSicar(texto);
      if (turno !== ultima.current) return;
      setBuscando(false);
      if (respuesta.error) setMensaje({ tipo: "error", texto: respuesta.error });
      setResultados(respuesta.clientes ?? []);
    }, 300);
    return () => clearTimeout(timer);
  }, [consulta]);

  async function vincular(cliente: ClienteSicarBusqueda) {
    setPendiente(cliente.clave);
    setMensaje(null);
    const respuesta = await vincularClaveSicar(cliente.clave, memberId);
    setPendiente(null);
    if (respuesta.error) {
      setMensaje({ tipo: "error", texto: respuesta.error });
      return;
    }
    const extra =
      respuesta.puntos && respuesta.puntos > 0
        ? ` Recibió ${respuesta.puntos} puntos de ${respuesta.ventas} ${respuesta.ventas === 1 ? "compra" : "compras"} de los últimos 7 días.`
        : "";
    setMensaje({ tipo: "ok", texto: `Clave ${cliente.clave} vinculada.${extra}` });
    setConsulta("");
    setResultados([]);
    router.refresh();
  }

  async function quitar() {
    const clave = porQuitar;
    setPorQuitar(null);
    if (!clave) return;
    setPendiente(clave);
    setMensaje(null);
    const respuesta = await desvincularClaveSicar(clave, memberId);
    setPendiente(null);
    if (respuesta.error) {
      setMensaje({ tipo: "error", texto: respuesta.error });
      return;
    }
    setMensaje({ tipo: "ok", texto: `Se quitó la clave ${clave}. Los puntos ya asignados se conservan.` });
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4 font-sans text-sm">
      {claves.length === 0 ? (
        <p className="text-brand-slate/80">
          Sin clave de SICAR. Búscala en el catálogo para que sus compras en tienda sumen puntos cada semana.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-brand-slate/10">
          {claves.map((clave) => (
            <li key={clave.clave} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="text-brand-black">
                <strong className="tabular-nums">{clave.clave}</strong>
                {clave.nombre ? <span className="text-brand-slate"> · {clave.nombre}</span> : null}
              </span>
              {puedeQuitar && (
                <button
                  type="button"
                  onClick={() => setPorQuitar(clave.clave)}
                  disabled={pendiente !== null}
                  className="inline-flex min-h-11 items-center gap-1 px-1 text-red-700 underline underline-offset-2 hover:text-red-900 disabled:opacity-50"
                >
                  <Unlink className="size-4" aria-hidden="true" />
                  Quitar
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <div>
        <label htmlFor={buscarId} className="mb-1.5 block font-medium text-brand-black">
          {claves.length === 0 ? "Buscar en el catálogo de SICAR" : "Agregar otra clave"}
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-brand-slate/60" aria-hidden="true" />
          <input
            id={buscarId}
            type="search"
            value={consulta}
            onChange={(event) => setConsulta(event.target.value)}
            placeholder="Nombre, clave, teléfono o correo"
            autoComplete="off"
            className="min-h-11 w-full rounded-md border border-brand-slate/30 bg-white py-2.5 pl-9 pr-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-slate"
          />
        </div>
        <p className="mt-1 text-xs text-brand-slate/70" aria-live="polite">
          {buscando ? "Buscando…" : consulta.trim().length >= 2 && resultados.length === 0 ? "Sin resultados en el catálogo." : ""}
        </p>
      </div>

      {resultados.length > 0 && (
        <ul className="flex flex-col divide-y divide-brand-slate/10 rounded-md border border-brand-slate/15">
          {resultados.map((cliente) => (
            <li key={cliente.clave} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <span>
                <span className="text-brand-black">{cliente.nombre}</span>
                <span className="block text-xs text-brand-slate/70">
                  Clave {cliente.clave}
                  {cliente.telefono ? ` · ${cliente.telefono}` : ""}
                  {cliente.correo ? ` · ${cliente.correo}` : ""}
                </span>
              </span>
              {cliente.vinculado ? (
                <span className="text-xs text-brand-slate/70">Ya tiene cuenta</span>
              ) : (
                <button
                  type="button"
                  onClick={() => vincular(cliente)}
                  disabled={pendiente !== null}
                  className="inline-flex min-h-11 items-center gap-1 px-1 font-semibold text-brand-slate underline underline-offset-2 hover:text-brand-black disabled:opacity-50"
                >
                  <Link2 className="size-4" aria-hidden="true" />
                  {pendiente === cliente.clave ? "Vinculando…" : "Vincular"}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {mensaje && (
        <p
          role={mensaje.tipo === "error" ? "alert" : "status"}
          className={`rounded-md px-3 py-2 ${mensaje.tipo === "error" ? "bg-red-50 text-red-700" : "bg-green-50 text-green-800"}`}
        >
          {mensaje.texto}
        </p>
      )}

      <ConfirmDialog
        open={porQuitar !== null}
        title="¿Quitar esta clave de SICAR?"
        description="Sus próximas compras con esa clave ya no sumarán puntos a esta cuenta. Los puntos que ya recibió se conservan."
        confirmLabel="Quitar clave"
        tone="danger"
        onConfirm={quitar}
        onCancel={() => setPorQuitar(null)}
      />
    </div>
  );
}
