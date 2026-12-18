"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { buscarClienteSicar, type ClienteSicarBusqueda } from "@/app/(admin)/admin/(protected)/lealtad/tienda/vinculos-actions";

// Registro express en caja: si la persona ya es cliente en SICAR, se busca
// aquí y se llenan nombre, correo y teléfono; al crear la cuenta se liga su
// clave para que sus compras en tienda sumen puntos.
export function SicarClientePicker({
  seleccionado,
  onSeleccionar,
}: {
  seleccionado: ClienteSicarBusqueda | null;
  onSeleccionar: (cliente: ClienteSicarBusqueda | null) => void;
}) {
  const inputId = useId();
  const [consulta, setConsulta] = useState("");
  const [resultados, setResultados] = useState<ClienteSicarBusqueda[]>([]);
  const [buscando, setBuscando] = useState(false);
  const turno = useRef(0);

  useEffect(() => {
    const texto = consulta.trim();
    if (texto.length < 2) {
      setResultados([]);
      return;
    }
    const actual = ++turno.current;
    const timer = setTimeout(async () => {
      setBuscando(true);
      const respuesta = await buscarClienteSicar(texto);
      if (actual !== turno.current) return;
      setBuscando(false);
      setResultados(respuesta.clientes ?? []);
    }, 300);
    return () => clearTimeout(timer);
  }, [consulta]);

  if (seleccionado) {
    return (
      <div className="flex items-start justify-between gap-3 rounded-md border border-brand-slate/20 bg-brand-gray px-3 py-2 font-sans text-sm">
        <p className="text-brand-black">
          Cliente SICAR <strong>{seleccionado.clave}</strong> · {seleccionado.nombre}
          <span className="block text-xs text-brand-slate/70">Su clave se liga al crear la cuenta.</span>
        </p>
        <button
          type="button"
          onClick={() => onSeleccionar(null)}
          className="flex size-11 shrink-0 items-center justify-center rounded-md text-brand-slate hover:bg-white"
          aria-label="Quitar cliente de SICAR"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className="block font-sans text-sm font-medium text-brand-black">
        ¿Ya es cliente en SICAR? (opcional)
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-brand-slate/60" aria-hidden="true" />
        <input
          id={inputId}
          type="search"
          value={consulta}
          onChange={(event) => setConsulta(event.target.value)}
          placeholder="Busca por nombre, clave o teléfono"
          autoComplete="off"
          className="min-h-11 w-full rounded-md border border-brand-slate/30 py-2.5 pl-9 pr-3 font-sans text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-slate"
        />
      </div>
      <p className="font-sans text-xs text-brand-slate/70" aria-live="polite">
        {buscando ? "Buscando…" : consulta.trim().length >= 2 && resultados.length === 0 ? "No aparece en el catálogo de SICAR." : ""}
      </p>
      {resultados.length > 0 && (
        <ul className="flex flex-col divide-y divide-brand-slate/10 rounded-md border border-brand-slate/15 font-sans text-sm">
          {resultados.map((cliente) => (
            <li key={cliente.clave}>
              <button
                type="button"
                disabled={cliente.vinculado}
                onClick={() => {
                  onSeleccionar(cliente);
                  setConsulta("");
                  setResultados([]);
                }}
                className="flex min-h-11 w-full flex-col items-start px-3 py-2 text-left hover:bg-brand-gray disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="text-brand-black">{cliente.nombre}</span>
                <span className="text-xs text-brand-slate/70">
                  Clave {cliente.clave}
                  {cliente.telefono ? ` · ${cliente.telefono}` : ""}
                  {cliente.vinculado ? " · ya tiene cuenta de Club 57" : ""}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
