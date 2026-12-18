import ExcelJS from "exceljs";
import { NextResponse, type NextRequest } from "next/server";
import { requireStaff } from "@/lib/supabase/requireStaff";
import { nombreSinNivel } from "@/lib/club57/tienda/normalize";

// Lista de oportunidades (clientes de SICAR que compran y no tienen cuenta
// de Club 57) en Excel, para invitarlos. El middleware no cubre
// "/api/admin/*": se verifica el rol aquí.
const diaTienda = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" });

export async function GET(request: NextRequest) {
  const staff = await requireStaff();
  if (!staff || staff.role !== "admin") {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }
  const desde = request.nextUrl.searchParams.get("desde");
  const { data, error } = await staff.supabase.rpc("club57_sicar_oportunidades", {
    p_desde: desde && /^\d{4}-\d{2}-\d{2}$/.test(desde) ? desde : null,
  });
  if (error) return NextResponse.json({ error: "No se pudo generar la lista." }, { status: 500 });

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Oportunidades");
  sheet.columns = [
    { header: "Clave SICAR", key: "clave", width: 14 },
    { header: "Cliente", key: "nombre", width: 40 },
    { header: "Compras", key: "compras", width: 10 },
    { header: "Monto", key: "monto", width: 14, style: { numFmt: '"$"#,##0.00' } },
    { header: "Última compra", key: "ultima", width: 16, style: { numFmt: "dd/mm/yyyy" } },
    { header: "Teléfono", key: "telefono", width: 16 },
    { header: "Correo", key: "correo", width: 32 },
  ];
  sheet.getRow(1).font = { bold: true };
  for (const row of (data ?? []) as {
    clave: string;
    nombre: string;
    compras: number;
    monto: number;
    ultima_compra: string;
    telefono: string | null;
    correo: string | null;
  }[]) {
    sheet.addRow({
      clave: row.clave,
      nombre: nombreSinNivel(row.nombre),
      compras: row.compras,
      monto: Number(row.monto),
      // Día local de la tienda, guardado a mediodía UTC para que Excel no lo recorra.
      ultima: new Date(`${diaTienda.format(new Date(row.ultima_compra))}T12:00:00Z`),
      telefono: row.telefono ?? "",
      correo: row.correo ?? "",
    });
  }
  const buffer = await workbook.xlsx.writeBuffer();
  return new NextResponse(new Blob([buffer]), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="oportunidades-club57.xlsx"',
      "Cache-Control": "no-store",
    },
  });
}
