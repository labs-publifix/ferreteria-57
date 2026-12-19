import type { Metadata } from "next";
import Link from "next/link";
import { CargaSemanalWizard } from "@/components/admin/tienda/CargaSemanalWizard";
import { createClient } from "@/lib/supabase/server";
import { todayInStoreTimezone } from "@/lib/marketing/visibility";
import { semanaAnterior } from "@/lib/club57/tienda/normalize";

export const metadata: Metadata = { title: "Carga semanal — Compras en tienda" };

export default async function CargarSemanaPage() {
  const supabase = await createClient();
  const hoy = todayInStoreTimezone();
  const { data } = await supabase
    .from("club57_sicar_cargas")
    .select("periodo_inicio, periodo_fin")
    .eq("tipo", "semanal")
    .eq("estado", "confirmada")
    .order("periodo_inicio", { ascending: false })
    .limit(60);
  // Una semana puede tener carga y recargas: se muestra una vez.
  const vistas = new Set<string>();
  const cargadas = (data ?? [])
    .map((row) => ({ inicio: row.periodo_inicio as string, fin: row.periodo_fin as string }))
    .filter((semana) => (vistas.has(semana.inicio) ? false : (vistas.add(semana.inicio), true)));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/admin/lealtad/tienda" className="font-sans text-sm text-brand-slate underline underline-offset-2 hover:text-brand-black">
          ← Compras en tienda
        </Link>
        <h1 className="mt-2 font-display text-xl uppercase text-brand-slate sm:text-2xl">Carga semanal de SICAR</h1>
        <p className="mt-1 max-w-prose font-sans text-sm text-brand-slate/70">
          Elige la semana, sube el Reporte de Ventas y el de Ventas por cliente con las mismas fechas y revisa la vista previa.
          No se asigna ningún punto hasta que confirmes.
        </p>
      </div>
      <CargaSemanalWizard hoy={hoy} sugerida={semanaAnterior(hoy)} cargadas={cargadas} />
    </div>
  );
}
