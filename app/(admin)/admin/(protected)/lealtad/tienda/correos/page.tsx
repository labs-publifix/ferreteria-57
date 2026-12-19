import type { Metadata } from "next";
import Link from "next/link";
import { EmailPreviewFrame } from "@/components/admin/promociones/EmailPreviewFrame";
import { createClient } from "@/lib/supabase/server";
import { addDaysInStoreTimezone, todayInStoreTimezone } from "@/lib/marketing/visibility";
import { semanaAnterior } from "@/lib/club57/tienda/normalize";
import { buildResumenTiendaEmail, buildTicketResueltoEmail } from "@/lib/email/club57TiendaEmails";

export const metadata: Metadata = { title: "Correos — Compras en tienda" };

// Texto plano aproximado para la pestaña «Texto» de la vista previa.
function comoTexto(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<(br|\/p|\/h1|\/div|\/tr)\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim();
}

// Vista previa de los correos de Compras en tienda con datos de muestra.
// No envía nada.
export default async function CorreosTiendaPage() {
  const supabase = await createClient();
  const { data: config } = await supabase.from("club57_config").select("dias_espera_pendiente").maybeSingle();
  const diasEspera = Number(config?.dias_espera_pendiente ?? 7);
  const semana = semanaAnterior(todayInStoreTimezone());
  const disponibleEl = addDaysInStoreTimezone(diasEspera);
  const dia = (n: number) => addDaysInStoreTimezone(n, semana.inicio);

  const muestras = [
    {
      id: "resumen",
      label: "Puntos de la semana",
      ...buildResumenTiendaEmail({
        nombre: "María López",
        compras: [
          { folio: 9116, fecha: dia(1), total: 1250, puntos: 25 },
          { folio: 9142, fecha: dia(3), total: 486.5, puntos: 9 },
          { folio: 9188, fecha: dia(5), total: 1310, puntos: 26 },
        ],
        inicio: semana.inicio,
        fin: semana.fin,
        disponibleEl,
      }),
    },
    {
      id: "aprobado",
      label: "Ticket aprobado",
      ...buildTicketResueltoEmail({
        nombre: "María López",
        folio: 9116,
        fecha: dia(1),
        total: 1250,
        aprobado: true,
        puntos: 25,
        motivo: null,
        disponibleEl,
      }),
    },
    {
      id: "rechazado",
      label: "Ticket rechazado",
      ...buildTicketResueltoEmail({
        nombre: "María López",
        folio: 9116,
        fecha: dia(1),
        total: 1205,
        aprobado: false,
        puntos: null,
        motivo: "El total no coincide con la venta de ese folio.",
      }),
    },
  ].map((muestra) => ({ ...muestra, text: comoTexto(muestra.html) }));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/admin/lealtad/tienda" className="font-sans text-sm text-brand-slate underline underline-offset-2 hover:text-brand-black">
          ← Compras en tienda
        </Link>
        <h1 className="mt-2 font-display text-xl uppercase text-brand-slate sm:text-2xl">Correos de Compras en tienda</h1>
        <p className="mt-2 max-w-prose font-sans text-sm text-brand-slate">
          Así se ven los correos que reciben los miembros. Datos de muestra; no se envía nada desde esta página.
        </p>
        <ul className="mt-3 flex max-w-prose list-disc flex-col gap-1 pl-5 font-sans text-sm text-brand-slate/80">
          <li>
            <strong className="text-brand-black">Puntos de la semana:</strong> uno por miembro en cada carga semanal, con el detalle de
            cada compra de esa semana y el total de puntos.
          </li>
          <li>
            <strong className="text-brand-black">Ticket aprobado o rechazado:</strong> cuando un ticket que estaba en revisión se
            resuelve con la carga de su semana o desde el panel. Si se resuelve al registrarlo, el cliente ve el resultado en
            pantalla y no recibe correo.
          </li>
        </ul>
      </div>
      <EmailPreviewFrame variantes={muestras} />
    </div>
  );
}
