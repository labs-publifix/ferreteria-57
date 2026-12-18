import { createHash } from "node:crypto";
import type { StaffSession } from "@/lib/supabase/requireStaff";
import { sendEmail } from "@/lib/email/sendEmail";
import { buildResumenTiendaEmail, buildTicketResueltoEmail, type CompraTiendaEmail } from "@/lib/email/club57TiendaEmails";
import { analizarCarga, claveDocumento, type ResultadoAnalisis, type VentaExistente } from "./carga";
import { cargarLibro, leerArchivoSicar, NOMBRE_ARCHIVO, type ArchivoSicar, type FilaVenta, type ResumenCliente } from "./excel";
import { diasEntre } from "./normalize";
import { addDaysInStoreTimezone, todayInStoreTimezone } from "@/lib/marketing/visibility";

// Piezas de servidor de Compras en tienda: lectura de los archivos que
// sube el panel, contexto de la base para el análisis y envío de correos.

type Db = StaffSession["supabase"];

export const MAX_BYTES_ARCHIVO = 8 * 1024 * 1024;
export const MAX_DIAS_PERIODO = 31;

export function huella(buffer: Buffer): string {
  return createHash("sha256").update(buffer).digest("hex");
}

export async function leerArchivo(file: unknown): Promise<{ archivo: ArchivoSicar; huella: string; nombre: string } | { error: string }> {
  if (!(file instanceof File) || file.size === 0) return { error: "Falta un archivo." };
  if (!file.name.toLowerCase().endsWith(".xlsx")) return { error: `«${file.name}» no es un Excel (.xlsx). Súbelo tal como lo exporta SICAR.` };
  if (file.size > MAX_BYTES_ARCHIVO) return { error: `«${file.name}» pesa más de 8 MB.` };
  const buffer = Buffer.from(await file.arrayBuffer());
  try {
    const archivo = leerArchivoSicar(await cargarLibro(buffer));
    if (!archivo) return { error: `«${file.name}» no parece un reporte de SICAR: no encontramos sus encabezados.` };
    return { archivo, huella: huella(buffer), nombre: file.name };
  } catch {
    return { error: `No se pudo leer «${file.name}». Revisa que sea el Excel que exporta SICAR.` };
  }
}

export interface ArchivosSemana {
  ventas: FilaVenta[];
  porCliente: ResumenCliente[];
  huellaVentas: string;
  huellaClientes: string;
  avisos: string[];
}

/** Lee los dos reportes semanales en cualquier orden y reconoce cuál es cuál. */
export async function leerArchivosSemana(form: FormData): Promise<ArchivosSemana | { error: string }> {
  const archivos = form.getAll("archivos").filter((value) => value instanceof File && value.size > 0);
  if (archivos.length !== 2) return { error: "Sube los dos reportes de SICAR: Reporte de Ventas y Ventas por cliente." };
  const leidos = await Promise.all(archivos.map(leerArchivo));
  for (const leido of leidos) if ("error" in leido) return { error: leido.error };
  const ok = leidos as { archivo: ArchivoSicar; huella: string; nombre: string }[];
  const ventas = ok.find((item) => item.archivo.tipo === "ventas");
  const porCliente = ok.find((item) => item.archivo.tipo === "por_cliente");
  if (!ventas || !porCliente) {
    const tipos = ok.map((item) => `«${item.nombre}» es ${NOMBRE_ARCHIVO[item.archivo.tipo]}`).join(" y ");
    return { error: `Se necesitan el Reporte de Ventas y Ventas por cliente; ${tipos}.` };
  }
  const avisos = [...ventas.archivo.errores, ...porCliente.archivo.errores];
  return {
    ventas: ventas.archivo.filas as FilaVenta[],
    porCliente: porCliente.archivo.filas as ResumenCliente[],
    huellaVentas: ventas.huella,
    huellaClientes: porCliente.huella,
    avisos,
  };
}

export function validarPeriodo(inicio: unknown, fin: unknown, hoy: string): { inicio: string; fin: string } | { error: string } {
  const re = /^\d{4}-\d{2}-\d{2}$/;
  if (typeof inicio !== "string" || typeof fin !== "string" || !re.test(inicio) || !re.test(fin)) {
    return { error: "Elige el periodo de los reportes." };
  }
  const dias = diasEntre(inicio, fin);
  if (dias < 0) return { error: "La fecha final es anterior a la inicial." };
  if (dias + 1 > MAX_DIAS_PERIODO) return { error: `El periodo no puede pasar de ${MAX_DIAS_PERIODO} días.` };
  if (fin > hoy) return { error: "El periodo no puede terminar después de hoy." };
  return { inicio, fin };
}

/** Miembros para sugerir vínculos, en páginas de 1000 (límite por consulta). */
async function todosLosMiembros(db: Db): Promise<{ data: { id: string; full_name: string; email: string | null; phone: string | null }[]; error: { message: string } | null }> {
  const data: { id: string; full_name: string; email: string | null; phone: string | null }[] = [];
  for (let desde = 0; desde < 50000; desde += 1000) {
    const { data: pagina, error } = await db
      .from("club57_members")
      .select("id, full_name, email, phone")
      .order("id")
      .range(desde, desde + 999);
    if (error) return { data, error };
    data.push(...((pagina ?? []) as typeof data));
    if (!pagina || pagina.length < 1000) break;
  }
  return { data, error: null };
}

/** Todas las claves del catálogo guardado (null si la consulta falla). */
export async function clavesDelCatalogo(db: Db): Promise<Set<string> | null> {
  const claves = new Set<string>();
  for (let desde = 0; desde < 200000; desde += 1000) {
    const { data, error } = await db.from("club57_sicar_clientes").select("clave").order("clave").range(desde, desde + 999);
    if (error) return null;
    for (const row of data ?? []) claves.add(row.clave as string);
    if (!data || data.length < 1000) break;
  }
  return claves;
}

export interface CargaPrevia {
  id: string;
  periodo_inicio: string;
  periodo_fin: string;
  created_at: string;
  huella_ventas: string | null;
}

export interface AnalisisCompleto extends ResultadoAnalisis {
  montoPorPunto: number;
  /** Carga confirmada del mismo periodo exacto: esta sería una recarga. */
  recargaDe: CargaPrevia | null;
}

/** Lee lo que el análisis necesita de la base y analiza. Sin escribir nada. */
export async function analizarSemana(
  db: Db,
  periodo: { inicio: string; fin: string },
  archivos: ArchivosSemana
): Promise<AnalisisCompleto | { error: string }> {
  const claves = [...new Set(archivos.porCliente.map((cliente) => cliente.clave).filter(Boolean))];

  const [config, vinculos, miembros, catalogo, existentes, cargas] = await Promise.all([
    db.from("club57_config").select("monto_por_punto").maybeSingle(),
    claves.length
      ? db.from("club57_sicar_vinculos").select("clave, member_id, club57_members(full_name)").in("clave", claves)
      : Promise.resolve({ data: [], error: null }),
    todosLosMiembros(db),
    claves.length
      ? db.from("club57_sicar_clientes").select("clave, telefono, telefono_2, correo").in("clave", claves)
      : Promise.resolve({ data: [], error: null }),
    db
      .from("club57_sicar_ventas")
      .select("tipo_doc, serie, folio, estado, resultado, puntos")
      .gte("fecha", `${periodo.inicio}T00:00:00-06:00`)
      .lte("fecha", `${periodo.fin}T23:59:59-06:00`)
      .limit(10000),
    db
      .from("club57_sicar_cargas")
      .select("id, periodo_inicio, periodo_fin, created_at, huella_ventas")
      .eq("tipo", "semanal")
      .eq("estado", "confirmada")
      .lte("periodo_inicio", periodo.fin)
      .gte("periodo_fin", periodo.inicio),
  ]);
  const fallo = [config, vinculos, miembros, catalogo, existentes, cargas].find((resultado) => resultado.error);
  if (fallo?.error) return { error: `No se pudo consultar la base: ${fallo.error.message}` };
  if (!config.data) return { error: "No se pudo leer la configuración de Club 57." };

  const encimadas = (cargas.data ?? []) as CargaPrevia[];
  const recargaDe = encimadas.find((carga) => carga.periodo_inicio === periodo.inicio && carga.periodo_fin === periodo.fin) ?? null;
  const otra = encimadas.find((carga) => carga !== recargaDe);

  const montoPorPunto = Number(config.data.monto_por_punto);
  const resultado = analizarCarga({
    periodo,
    filasVentas: archivos.ventas,
    porCliente: archivos.porCliente,
    montoPorPunto,
    vinculos: new Map(
      ((vinculos.data ?? []) as unknown as { clave: string; member_id: string; club57_members: { full_name: string } | null }[]).map(
        (row) => [row.clave, { memberId: row.member_id, nombre: row.club57_members?.full_name ?? "Miembro" }]
      )
    ),
    miembros: (miembros.data ?? []) as { id: string; full_name: string; email: string | null; phone: string | null }[],
    catalogo: new Map(
      ((catalogo.data ?? []) as { clave: string; telefono: string | null; telefono_2: string | null; correo: string | null }[]).map(
        (row) => [row.clave, row]
      )
    ),
    existentes: new Map(
      ((existentes.data ?? []) as { tipo_doc: string; serie: string; folio: number; estado: string; resultado: string; puntos: number | null }[]).map(
        (row): [string, VentaExistente] => [claveDocumento(row.tipo_doc, row.serie, Number(row.folio)), row]
      )
    ),
  });

  if (otra) {
    const fecha = (dia: string) => dia.split("-").reverse().join("/");
    resultado.errores.unshift(
      `El periodo se encima con la carga del ${fecha(otra.periodo_inicio)} al ${fecha(otra.periodo_fin)}. Elige exactamente esa semana para recargarla o un periodo que no se encime.`
    );
  }
  if (recargaDe && recargaDe.huella_ventas === archivos.huellaVentas) {
    resultado.avisos.unshift("Este Reporte de Ventas es el mismo archivo que ya se cargó para esta semana: no habrá cambios.");
  }
  resultado.avisos.push(...archivos.avisos);

  return { ...resultado, montoPorPunto, recargaDe };
}

/**
 * Destinatario de un correo de Compras en tienda. Fuera de producción
 * nunca se escribe a un miembro real: el correo va al admin que está
 * probando (o no se manda si no hay uno).
 */
export function destinatario(correoMiembro: string | null, correoStaff: string | null): string | null {
  if (process.env.VERCEL_ENV === "production") return correoMiembro;
  return correoStaff;
}

const LIMITE_PRUEBAS = 3;

async function correoDeStaff(db: Db): Promise<string | null> {
  const { data } = await db.auth.getUser();
  return data.user?.email ?? null;
}

/** Día local de la tienda («YYYY-MM-DD») de una fecha guardada en UTC. */
function diaTienda(fecha: string): string {
  return todayInStoreTimezone(new Date(fecha));
}

async function diaDisponible(db: Db): Promise<string> {
  const { data: config } = await db.from("club57_config").select("dias_espera_pendiente").maybeSingle();
  return addDaysInStoreTimezone(Number(config?.dias_espera_pendiente ?? 7));
}

/**
 * Un correo por miembro con el detalle de las compras que le sumaron
 * puntos en esta carga. Nunca lanza.
 */
export async function enviarResumenes(
  db: Db,
  cargaId: string,
  miembros: { member_id: string; puntos: number; ventas: number }[],
  periodo: { inicio: string; fin: string }
): Promise<{ enviados: number; fallidos: number }> {
  const conPuntos = miembros.filter((miembro) => miembro.puntos > 0);
  if (conPuntos.length === 0) return { enviados: 0, fallidos: 0 };
  const produccion = process.env.VERCEL_ENV === "production";
  const destino = produccion ? conPuntos : conPuntos.slice(0, LIMITE_PRUEBAS);
  const ids = destino.map((miembro) => miembro.member_id);
  const [{ data: datos }, { data: ventas }, disponibleEl, staff] = await Promise.all([
    db.from("club57_members").select("id, full_name, email").in("id", ids),
    db
      .from("club57_sicar_ventas")
      .select("member_id, folio, fecha, total, puntos")
      .eq("carga_id", cargaId)
      .eq("resultado", "asignada")
      .eq("origen_asignacion", "carga")
      .in("member_id", ids)
      .order("fecha", { ascending: true }),
    diaDisponible(db),
    correoDeStaff(db),
  ]);
  const porId = new Map((datos ?? []).map((row) => [row.id as string, row as { full_name: string; email: string | null }]));
  const comprasPorMiembro = new Map<string, CompraTiendaEmail[]>();
  for (const venta of (ventas ?? []) as { member_id: string; folio: number; fecha: string; total: number; puntos: number | null }[]) {
    const puntos = Number(venta.puntos ?? 0);
    if (puntos <= 0) continue;
    const lista = comprasPorMiembro.get(venta.member_id) ?? [];
    lista.push({ folio: Number(venta.folio), fecha: diaTienda(venta.fecha), total: Number(venta.total), puntos });
    comprasPorMiembro.set(venta.member_id, lista);
  }
  let enviados = 0;
  let fallidos = 0;
  for (const miembro of destino) {
    const info = porId.get(miembro.member_id);
    const compras = comprasPorMiembro.get(miembro.member_id) ?? [];
    const to = destinatario(info?.email ?? null, staff);
    if (!info || !to || compras.length === 0) continue;
    const correo = buildResumenTiendaEmail({
      nombre: info.full_name,
      compras,
      inicio: periodo.inicio,
      fin: periodo.fin,
      disponibleEl,
    });
    const resultado = await sendEmail({ to, ...correo });
    if (resultado.error) {
      fallidos += 1;
      console.error("Compras en tienda: no se pudo enviar el resumen", resultado.error);
    } else enviados += 1;
  }
  return { enviados, fallidos };
}

/** Aviso de tickets que se resolvieron después de registrarlos. Nunca lanza. */
export async function enviarAvisosTickets(db: Db, ticketIds: string[]): Promise<void> {
  if (ticketIds.length === 0) return;
  const [{ data: tickets }, disponibleEl, staff] = await Promise.all([
    db
      .from("club57_sicar_tickets")
      .select("id, folio, fecha, total, estado, puntos, motivo, member_id, club57_members(full_name, email)")
      .in("id", ticketIds),
    diaDisponible(db),
    correoDeStaff(db),
  ]);
  const produccion = process.env.VERCEL_ENV === "production";
  const lista = (tickets ?? []) as unknown as {
    folio: number;
    fecha: string;
    total: number;
    estado: string;
    puntos: number | null;
    motivo: string | null;
    club57_members: { full_name: string; email: string | null } | null;
  }[];
  for (const ticket of produccion ? lista : lista.slice(0, LIMITE_PRUEBAS)) {
    if (ticket.estado === "en_revision" || !ticket.club57_members) continue;
    const to = destinatario(ticket.club57_members.email, staff);
    if (!to) continue;
    const aprobado = ticket.estado === "aprobado";
    const correo = buildTicketResueltoEmail({
      nombre: ticket.club57_members.full_name,
      folio: Number(ticket.folio),
      fecha: ticket.fecha,
      total: Number(ticket.total),
      aprobado,
      puntos: ticket.puntos,
      motivo: ticket.motivo,
      disponibleEl: aprobado ? disponibleEl : null,
    });
    const resultado = await sendEmail({ to, ...correo });
    if (resultado.error) console.error("Compras en tienda: no se pudo enviar el aviso de ticket", resultado.error);
  }
}

/** Mensaje de error de una función de la base, sin el prefijo técnico. */
export function mensajeDb(error: { message: string } | null | undefined, porDefecto: string): string {
  const texto = error?.message?.trim();
  if (!texto) return porDefecto;
  return texto.length > 400 ? porDefecto : texto;
}
