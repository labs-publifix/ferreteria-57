"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/supabase/requireStaff";
import { todayInStoreTimezone } from "@/lib/marketing/visibility";
import type { ClienteCatalogo } from "@/lib/club57/tienda/excel";
import {
  analizarSemana,
  clavesDelCatalogo,
  enviarAvisosTickets,
  enviarResumenes,
  leerArchivo,
  leerArchivosSemana,
  mensajeDb,
  validarPeriodo,
  type AnalisisCompleto,
} from "@/lib/club57/tienda/server";

// Club 57 › Compras en tienda: acciones del panel para Administrador y
// Operaciones (requireStaff con alcance "admin"). Las reglas que asignan o
// revierten puntos viven en las funciones de la base; aquí se leen los
// archivos, se arma la vista previa y se mandan los correos.

async function requireAdminOps() {
  const staff = await requireStaff();
  if (!staff || staff.role !== "admin") return null;
  return staff;
}

function revalidarTienda() {
  revalidatePath("/admin/lealtad/tienda", "layout");
  revalidatePath("/admin/lealtad/clientes", "layout");
  revalidatePath("/cuenta");
}

export type AnalisisResponse = { error: string } | { analisis: AnalisisCompleto };

/** Paso 3 y 4 del asistente: lee, valida y arma la vista previa. No escribe nada. */
export async function analizarCargaSemanal(form: FormData): Promise<AnalisisResponse> {
  const staff = await requireAdminOps();
  if (!staff) return { error: "No autorizado." };
  const periodo = validarPeriodo(form.get("inicio"), form.get("fin"), todayInStoreTimezone());
  if ("error" in periodo) return periodo;
  const archivos = await leerArchivosSemana(form);
  if ("error" in archivos) return archivos;
  const analisis = await analizarSemana(staff.supabase, periodo, archivos);
  if ("error" in analisis) return analisis;
  return { analisis };
}

export interface ConfirmarResponse {
  error?: string;
  /** La vista previa cambió (por ejemplo, alguien vinculó un cliente): hay que revisarla de nuevo. */
  analisis?: AnalisisCompleto;
  resultado?: {
    cargaId: string;
    esRecarga: boolean;
    ventasNuevas: number;
    asignadas: number;
    puntos: number;
    miembros: number;
    canceladas: number;
    puntosRevertidos: number;
    ticketsResueltos: number;
    correosEnviados: number;
    correosFallidos: number;
  };
}

/** Paso 5: vuelve a leer y validar los archivos (no confía en el navegador) y asigna los puntos. */
export async function confirmarCargaSemanal(form: FormData): Promise<ConfirmarResponse> {
  const staff = await requireAdminOps();
  if (!staff) return { error: "No autorizado." };
  const periodo = validarPeriodo(form.get("inicio"), form.get("fin"), todayInStoreTimezone());
  if ("error" in periodo) return periodo;
  const archivos = await leerArchivosSemana(form);
  if ("error" in archivos) return archivos;
  const analisis = await analizarSemana(staff.supabase, periodo, archivos);
  if ("error" in analisis) return analisis;
  if (analisis.errores.length > 0) return { error: "Los archivos no pasan la validación.", analisis };

  const { data, error } = await staff.supabase.rpc("club57_sicar_confirmar_carga", {
    p_carga: {
      periodo_inicio: periodo.inicio,
      periodo_fin: periodo.fin,
      huella_ventas: archivos.huellaVentas,
      huella_clientes: archivos.huellaClientes,
      resumen: {
        documentos: analisis.totales.documentos,
        monto_vinculados: analisis.totales.vinculados.monto,
        monto_por_vincular: analisis.totales.porVincular.monto,
        monto_no_registrados: analisis.totales.noRegistrados.monto,
        monto_excluidos: analisis.totales.excluidos.monto,
      },
    },
    p_ventas: analisis.documentos,
  });
  if (error || !data) return { error: mensajeDb(error, "No se pudo confirmar la carga.") };

  const resultado = data as {
    carga_id: string;
    es_recarga: boolean;
    ventas_nuevas: number;
    asignadas: number;
    puntos: number;
    canceladas: number;
    puntos_revertidos: number;
    miembros: { member_id: string; puntos: number; ventas: number }[];
    tickets: { ticket_id: string; estado: string }[];
  };

  const [correos] = await Promise.all([
    enviarResumenes(staff.supabase, resultado.carga_id, resultado.miembros, periodo),
    enviarAvisosTickets(
      staff.supabase,
      resultado.tickets.map((ticket) => ticket.ticket_id)
    ),
  ]);

  revalidarTienda();
  return {
    resultado: {
      cargaId: resultado.carga_id,
      esRecarga: resultado.es_recarga,
      ventasNuevas: resultado.ventas_nuevas,
      asignadas: resultado.asignadas,
      puntos: resultado.puntos,
      miembros: resultado.miembros.length,
      canceladas: resultado.canceladas,
      puntosRevertidos: resultado.puntos_revertidos,
      ticketsResueltos: resultado.tickets.length,
      correosEnviados: correos.enviados,
      correosFallidos: correos.fallidos,
    },
  };
}

export async function deshacerCarga(cargaId: string): Promise<{ error?: string; ventas?: number; puntos?: number }> {
  const staff = await requireAdminOps();
  if (!staff) return { error: "No autorizado." };
  const { data, error } = await staff.supabase.rpc("club57_sicar_deshacer_carga", { p_carga_id: cargaId });
  if (error) return { error: mensajeDb(error, "No se pudo deshacer la carga.") };
  revalidarTienda();
  const resumen = data as { ventas: number; puntos_revertidos: number };
  return { ventas: resumen.ventas, puntos: resumen.puntos_revertidos };
}

export interface CatalogoResponse {
  error?: string;
  vista?: { clientes: number; nuevos: number; actualizados: number; omitidas: string[]; duplicadas: number; muestra: ClienteCatalogo[] };
  resultado?: { clientes: number; nuevos: number; actualizados: number };
}

/** Catálogo mensual: con confirmar=0 solo revisa; con confirmar=1 guarda. */
export async function cargarCatalogo(form: FormData): Promise<CatalogoResponse> {
  const staff = await requireAdminOps();
  if (!staff) return { error: "No autorizado." };
  const leido = await leerArchivo(form.get("archivo"));
  if ("error" in leido) return leido;
  if (leido.archivo.tipo !== "catalogo") {
    return { error: "Ese archivo no es el catálogo de clientes. Exporta desde SICAR la lista de clientes (con CLAVE y NOMBRE)." };
  }
  const { filas, errores, duplicadas } = leido.archivo;
  if (filas.length === 0) return { error: "El archivo no trae clientes con clave y nombre." };

  if (form.get("confirmar") !== "1") {
    const actuales = await clavesDelCatalogo(staff.supabase);
    if (!actuales) return { error: "No se pudo consultar el catálogo actual." };
    const nuevos = filas.filter((fila) => !actuales.has(fila.clave)).length;
    return {
      vista: {
        clientes: filas.length,
        nuevos,
        actualizados: filas.length - nuevos,
        omitidas: errores,
        duplicadas,
        muestra: filas.slice(0, 8),
      },
    };
  }

  const { data, error } = await staff.supabase.rpc("club57_sicar_cargar_catalogo", { p_huella: leido.huella, p_clientes: filas });
  if (error || !data) return { error: mensajeDb(error, "No se pudo guardar el catálogo.") };
  revalidarTienda();
  const resultado = data as { clientes: number; nuevos: number; actualizados: number };
  return { resultado };
}

export async function revisarTicket(
  ticketId: string,
  accion: "aprobar" | "rechazar",
  motivo?: string
): Promise<{ error?: string; estado?: string; puntos?: number | null }> {
  const staff = await requireAdminOps();
  if (!staff) return { error: "No autorizado." };
  if (accion !== "aprobar" && accion !== "rechazar") return { error: "Acción inválida." };
  const { data, error } = await staff.supabase.rpc("club57_sicar_revisar_ticket", {
    p_ticket_id: ticketId,
    p_accion: accion,
    p_motivo: motivo ?? null,
  });
  if (error || !data) return { error: mensajeDb(error, "No se pudo resolver el ticket.") };
  const resultado = data as { estado: string; puntos: number | null };
  await enviarAvisosTickets(staff.supabase, [ticketId]);
  revalidarTienda();
  return { estado: resultado.estado, puntos: resultado.puntos };
}

export async function anularVentaTienda(ventaId: string, nota: string): Promise<{ error?: string; puntos?: number }> {
  const staff = await requireAdminOps();
  if (!staff) return { error: "No autorizado." };
  const { data, error } = await staff.supabase.rpc("club57_sicar_anular_venta", { p_venta_id: ventaId, p_nota: nota });
  if (error) return { error: mensajeDb(error, "No se pudieron anular los puntos.") };
  revalidarTienda();
  return { puntos: Number(data ?? 0) };
}
