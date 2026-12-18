"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileSpreadsheet, Upload } from "lucide-react";
import { Button } from "@/components/ui";
import { cargarCatalogo, type CatalogoResponse } from "@/app/(admin)/admin/(protected)/lealtad/tienda/actions";
import { nombreSinNivel } from "@/lib/club57/tienda/normalize";

// Catálogo mensual de clientes de SICAR: primero revisa (nuevos,
// actualizados, filas omitidas) y solo guarda al confirmar.
export function CatalogoUploader() {
  const router = useRouter();
  const inputId = useId();
  const [archivo, setArchivo] = useState<File | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [vista, setVista] = useState<CatalogoResponse["vista"] | null>(null);
  const [resultado, setResultado] = useState<CatalogoResponse["resultado"] | null>(null);

  async function enviar(confirmar: boolean) {
    if (!archivo) return;
    setCargando(true);
    setError(null);
    const form = new FormData();
    form.set("archivo", archivo);
    form.set("confirmar", confirmar ? "1" : "0");
    const respuesta = await cargarCatalogo(form);
    setCargando(false);
    if (respuesta.error) {
      setError(respuesta.error);
      return;
    }
    if (respuesta.vista) setVista(respuesta.vista);
    if (respuesta.resultado) {
      setResultado(respuesta.resultado);
      setVista(null);
      setArchivo(null);
      router.refresh();
    }
  }

  return (
    <section className="flex flex-col gap-4 rounded-lg bg-white p-5 shadow-sm">
      <h2 className="font-display text-base uppercase text-brand-slate">Actualizar catálogo</h2>
      {resultado && (
        <p role="status" className="flex items-start gap-2 rounded-md bg-green-50 px-4 py-2.5 font-sans text-sm text-green-800">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Catálogo guardado: {resultado.clientes} clientes ({resultado.nuevos} nuevos, {resultado.actualizados} actualizados).
        </p>
      )}
      <label
        htmlFor={inputId}
        className="flex min-h-20 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-brand-slate/30 px-4 py-5 text-center font-sans text-sm text-brand-slate hover:border-brand-slate"
      >
        <Upload className="size-6" aria-hidden="true" />
        <span>
          <strong>Elige el Excel de clientes</strong> tal como lo exporta SICAR (con CLAVE, NOMBRE, teléfono y correo).
        </span>
      </label>
      <input
        id={inputId}
        type="file"
        accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        className="sr-only"
        onChange={(event) => {
          setArchivo(event.target.files?.[0] ?? null);
          setVista(null);
          setResultado(null);
          setError(null);
        }}
      />
      {archivo && (
        <p className="flex items-center gap-2 font-sans text-sm text-brand-black">
          <FileSpreadsheet className="size-4 text-brand-slate" aria-hidden="true" />
          {archivo.name}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-md bg-red-50 px-4 py-2.5 font-sans text-sm text-red-700">
          {error}
        </p>
      )}

      {vista ? (
        <div className="flex flex-col gap-3 font-sans text-sm text-brand-black">
          <p>
            <strong>{vista.clientes} clientes</strong>: {vista.nuevos} nuevos y {vista.actualizados} que se actualizan.
            {vista.duplicadas > 0 && ` ${vista.duplicadas} claves venían repetidas; se toma la última.`}
          </p>
          {vista.omitidas.length > 0 && (
            <details className="rounded-md bg-amber-50 px-3 py-2 text-amber-900">
              <summary className="cursor-pointer">{vista.omitidas.length} filas se omiten</summary>
              <ul className="mt-2 list-disc pl-5">
                {vista.omitidas.slice(0, 20).map((texto) => (
                  <li key={texto}>{texto}</li>
                ))}
              </ul>
            </details>
          )}
          <div className="min-w-0 overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-xs">
              <caption className="pb-2 text-left text-brand-slate/70">Muestra de las primeras filas</caption>
              <thead>
                <tr className="text-brand-slate/70">
                  <th className="py-1 pr-3">Clave</th>
                  <th className="py-1 pr-3">Nombre</th>
                  <th className="py-1 pr-3">Teléfono</th>
                  <th className="py-1">Correo</th>
                </tr>
              </thead>
              <tbody>
                {vista.muestra.map((fila) => (
                  <tr key={fila.clave} className="border-t border-brand-slate/10">
                    <td className="py-1 pr-3">{fila.clave}</td>
                    <td className="py-1 pr-3">{nombreSinNivel(fila.nombre)}</td>
                    <td className="py-1 pr-3">{fila.telefono ?? "—"}</td>
                    <td className="py-1">{fila.correo ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => enviar(true)} disabled={cargando}>
              {cargando ? "Guardando…" : "Guardar catálogo"}
            </Button>
            <button
              type="button"
              onClick={() => setVista(null)}
              disabled={cargando}
              className="min-h-11 px-3 text-brand-slate underline underline-offset-2 hover:text-brand-black"
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <div>
          <Button type="button" onClick={() => enviar(false)} disabled={!archivo || cargando}>
            {cargando ? "Revisando…" : "Revisar archivo"}
          </Button>
        </div>
      )}
    </section>
  );
}
