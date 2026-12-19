import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { buttonClassName } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { nombreSinNivel } from "@/lib/club57/tienda/normalize";

export const metadata: Metadata = { title: "Oportunidades — Compras en tienda" };

const dia = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeZone: "America/Mexico_City" });
const pesos = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });
const PERIODOS = [
  { value: "30", label: "Últimos 30 días" },
  { value: "90", label: "Últimos 90 días" },
  { value: "todo", label: "Todo" },
] as const;

function haceDias(dias: number): string {
  const fecha = new Date();
  fecha.setUTCDate(fecha.getUTCDate() - dias);
  return fecha.toISOString().slice(0, 10);
}

export default async function OportunidadesPage({ searchParams }: { searchParams: Record<string, string | undefined> }) {
  const supabase = await createClient();
  const periodo = PERIODOS.some((opcion) => opcion.value === searchParams.periodo) ? searchParams.periodo! : "90";
  const desde = periodo === "todo" ? null : haceDias(Number(periodo));
  const { data } = await supabase.rpc("club57_sicar_oportunidades", { p_desde: desde });
  const filas = (data ?? []) as {
    clave: string;
    nombre: string;
    compras: number;
    monto: number;
    ultima_compra: string;
    telefono: string | null;
    correo: string | null;
  }[];
  const total = filas.reduce((suma, fila) => suma + Number(fila.monto), 0);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/admin/lealtad/tienda" className="font-sans text-sm text-brand-slate underline underline-offset-2 hover:text-brand-black">
          ← Compras en tienda
        </Link>
        <h1 className="mt-2 font-display text-xl uppercase text-brand-slate sm:text-2xl">Oportunidades</h1>
        <p className="mt-1 max-w-prose font-sans text-sm text-brand-slate/70">
          Clientes con clave en SICAR que compran en tienda y todavía no tienen cuenta de Club 57, ordenados por monto. Si se
          registran y los vinculan dentro de los 7 días siguientes a su compra, reciben esos puntos.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <nav aria-label="Periodo" className="flex flex-wrap gap-2">
          {PERIODOS.map((opcion) => (
            <Link
              key={opcion.value}
              href={`/admin/lealtad/tienda/oportunidades?periodo=${opcion.value}`}
              aria-current={periodo === opcion.value ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full px-4 font-sans text-sm ${
                periodo === opcion.value ? "bg-brand-slate text-white" : "bg-white text-brand-slate shadow-sm hover:bg-brand-gray"
              }`}
            >
              {opcion.label}
            </Link>
          ))}
        </nav>
        <a
          href={`/api/admin/lealtad/tienda/oportunidades${desde ? `?desde=${desde}` : ""}`}
          className={`${buttonClassName("secondary")} inline-flex items-center gap-2`}
        >
          <Download className="size-4" aria-hidden="true" />
          Descargar Excel
        </a>
      </div>

      <p className="font-sans text-sm text-brand-slate">
        {filas.length} {filas.length === 1 ? "cliente" : "clientes"} · {pesos.format(total)} en compras sin puntos
      </p>

      <div className="min-w-0 overflow-x-auto rounded-lg bg-white shadow-sm">
        <table className="w-full min-w-[720px] text-left font-sans text-sm">
          <thead>
            <tr className="border-b border-brand-slate/10 text-xs font-semibold uppercase tracking-wide text-brand-slate/70">
              <th className="px-4 py-3">Cliente</th>
              <th className="px-4 py-3 text-right">Compras</th>
              <th className="px-4 py-3 text-right">Monto</th>
              <th className="px-4 py-3">Última compra</th>
              <th className="px-4 py-3">Contacto</th>
            </tr>
          </thead>
          <tbody>
            {filas.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-brand-slate/70">
                  No hay oportunidades en este periodo.
                </td>
              </tr>
            )}
            {filas.map((fila) => (
              <tr key={fila.clave} className="border-b border-brand-slate/10 last:border-0">
                <td className="px-4 py-3">
                  {nombreSinNivel(fila.nombre)}
                  <span className="block text-xs text-brand-slate/60">Clave {fila.clave}</span>
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{fila.compras}</td>
                <td className="px-4 py-3 text-right tabular-nums">{pesos.format(Number(fila.monto))}</td>
                <td className="px-4 py-3">{dia.format(new Date(fila.ultima_compra))}</td>
                <td className="px-4 py-3 text-xs text-brand-slate">
                  {fila.telefono ?? "—"}
                  {fila.correo ? <span className="block">{fila.correo}</span> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
