import ExcelJS from "exceljs";
import { stripAccents } from "@/lib/normalizeText";
import {
  limpiarNombre,
  normalizarClave,
  normalizarCorreo,
  normalizarNombre,
  normalizarTelefono,
  parseDocOrigen,
  parseFechaSicar,
  parseFolio,
  parseMonto,
} from "./normalize";

// Lectura de los tres archivos de SICAR tal como se exportan (solo
// servidor). Cada reporte se reconoce por sus encabezados, no por el
// nombre del archivo ni por la posición de las columnas: SICAR puede
// cambiar el orden o agregar columnas según la configuración del reporte.

export type TipoArchivoSicar = "ventas" | "por_cliente" | "catalogo";

export type EstadoSicar = "vigente" | "por_pagar" | "cancelada" | "otro";
export type TipoDocSicar = "venta" | "devolucion" | "otro";

/** Una fila del Reporte de Ventas (una venta puede venir en dos filas si se canceló). */
export interface FilaVenta {
  fila: number;
  serie: string;
  folio: number;
  fecha: string;
  estado: EstadoSicar;
  estadoTexto: string;
  tipoDoc: TipoDocSicar;
  tipoDocTexto: string;
  nombre: string;
  total: number;
  docOrigenFolio: number | null;
}

/** Una fila del reporte Ventas por cliente. */
export interface ResumenCliente {
  fila: number;
  clave: string;
  nombre: string;
  ventas: number;
  total: number;
}

/** Un cliente del catálogo de SICAR. Solo lo necesario para vincular. */
export interface ClienteCatalogo {
  clave: string;
  nombre: string;
  nombre_norm: string;
  telefono: string | null;
  telefono_2: string | null;
  correo: string | null;
  rfc: string | null;
  razon_social: string | null;
}

export type ArchivoSicar =
  | { tipo: "ventas"; filas: FilaVenta[]; errores: string[] }
  | { tipo: "por_cliente"; filas: ResumenCliente[]; errores: string[] }
  | { tipo: "catalogo"; filas: ClienteCatalogo[]; errores: string[]; duplicadas: number };

export function cellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") {
    if ("result" in value && value.result !== null && value.result !== undefined) return String(value.result);
    if ("text" in value && typeof value.text === "string") return value.text;
    if ("richText" in value && Array.isArray(value.richText)) return value.richText.map((part) => part.text).join("");
    if ("hyperlink" in value && typeof value.hyperlink === "string") return value.hyperlink;
    return "";
  }
  return String(value);
}

function cellRaw(value: ExcelJS.CellValue): unknown {
  if (value && typeof value === "object" && !(value instanceof Date)) {
    if ("result" in value) return value.result;
    return cellText(value);
  }
  return value;
}

/** «No. De ventas» -> «no de ventas»; «CORREO(S) ELECTRÓNICO(S)» -> «correo s electronico s». */
export function normalizarEncabezado(texto: string): string {
  return stripAccents(texto)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

interface Encabezado {
  fila: number;
  columnas: Map<string, number>;
}

function buscarEncabezado(sheet: ExcelJS.Worksheet, requeridos: string[]): Encabezado | null {
  for (let fila = 1; fila <= Math.min(12, sheet.rowCount); fila += 1) {
    const columnas = new Map<string, number>();
    sheet.getRow(fila).eachCell({ includeEmpty: false }, (cell, col) => {
      const key = normalizarEncabezado(cellText(cell.value));
      if (key && !columnas.has(key)) columnas.set(key, col);
    });
    if (requeridos.every((key) => columnas.has(key))) return { fila, columnas };
  }
  return null;
}

function columna(encabezado: Encabezado, ...opciones: string[]): number | null {
  for (const opcion of opciones) {
    const col = encabezado.columnas.get(opcion);
    if (col) return col;
  }
  for (const [key, col] of encabezado.columnas) {
    if (opciones.some((opcion) => key.startsWith(opcion))) return col;
  }
  return null;
}

function esFilaTotales(row: ExcelJS.Row): boolean {
  let totales = false;
  row.eachCell({ includeEmpty: false }, (cell) => {
    if (normalizarEncabezado(cellText(cell.value)) === "totales") totales = true;
  });
  return totales;
}

function filaVacia(row: ExcelJS.Row): boolean {
  let vacia = true;
  row.eachCell({ includeEmpty: false }, (cell) => {
    if (cellText(cell.value).trim()) vacia = false;
  });
  return vacia;
}

function mapEstado(texto: string): EstadoSicar {
  const key = normalizarEncabezado(texto);
  if (key === "vigente") return "vigente";
  if (key === "por pagar") return "por_pagar";
  if (key.startsWith("cancelad")) return "cancelada";
  return "otro";
}

function mapTipoDoc(texto: string): TipoDocSicar {
  const key = normalizarEncabezado(texto);
  if (key === "venta" || key === "") return "venta";
  if (key.startsWith("devolucion")) return "devolucion";
  return "otro";
}

function leerVentas(sheet: ExcelJS.Worksheet, enc: Encabezado): ArchivoSicar {
  const errores: string[] = [];
  const cFolio = columna(enc, "folio")!;
  const cSerie = columna(enc, "serie");
  const cFecha = columna(enc, "fecha del documento")!;
  const cEstado = columna(enc, "estado");
  const cNombre = columna(enc, "nombre del cliente")!;
  const cTotal = columna(enc, "total del documento", "total");
  const cTipo = columna(enc, "tipo de documento");
  const cOrigen = columna(enc, "doc origen");
  if (!cTotal) return { tipo: "ventas", filas: [], errores: ["El Reporte de Ventas no trae la columna «Total Del Documento»."] };

  const filas: FilaVenta[] = [];
  for (let numero = enc.fila + 1; numero <= sheet.rowCount; numero += 1) {
    const row = sheet.getRow(numero);
    if (filaVacia(row)) continue;
    if (esFilaTotales(row)) break;
    const folio = parseFolio(cellRaw(row.getCell(cFolio).value));
    const fecha = parseFechaSicar(cellRaw(row.getCell(cFecha).value));
    const total = parseMonto(cellRaw(row.getCell(cTotal).value));
    const nombre = limpiarNombre(cellText(row.getCell(cNombre).value));
    if (folio === null || fecha === null || total === null || !nombre) {
      errores.push(`Fila ${numero}: falta el folio, la fecha, el total o el nombre del cliente, o no se pueden leer.`);
      continue;
    }
    const estadoTexto = cEstado ? cellText(row.getCell(cEstado).value).trim() : "VIGENTE";
    const tipoDocTexto = cTipo ? cellText(row.getCell(cTipo).value).trim() : "VENTA";
    filas.push({
      fila: numero,
      serie: cSerie ? cellText(row.getCell(cSerie).value).trim() : "",
      folio,
      fecha,
      estado: mapEstado(estadoTexto),
      estadoTexto,
      tipoDoc: mapTipoDoc(tipoDocTexto),
      tipoDocTexto,
      nombre,
      total,
      docOrigenFolio: cOrigen ? parseDocOrigen(cellText(row.getCell(cOrigen).value)) : null,
    });
  }
  return { tipo: "ventas", filas, errores };
}

function leerPorCliente(sheet: ExcelJS.Worksheet, enc: Encabezado): ArchivoSicar {
  const errores: string[] = [];
  const cClave = columna(enc, "clave de cliente")!;
  const cNombre = columna(enc, "nombre de cliente")!;
  const cVentas = columna(enc, "no de ventas")!;
  const cTotal = columna(enc, "total");
  if (!cTotal) return { tipo: "por_cliente", filas: [], errores: ["El reporte Ventas por cliente no trae la columna «Total»."] };

  const filas: ResumenCliente[] = [];
  for (let numero = enc.fila + 1; numero <= sheet.rowCount; numero += 1) {
    const row = sheet.getRow(numero);
    if (filaVacia(row)) continue;
    if (esFilaTotales(row)) break;
    const nombre = limpiarNombre(cellText(row.getCell(cNombre).value));
    const ventas = parseMonto(cellRaw(row.getCell(cVentas).value));
    const total = parseMonto(cellRaw(row.getCell(cTotal).value));
    if (!nombre || ventas === null || total === null) {
      errores.push(`Fila ${numero}: falta el nombre, el número de ventas o el total.`);
      continue;
    }
    filas.push({ fila: numero, clave: normalizarClave(cellRaw(row.getCell(cClave).value)), nombre, ventas, total });
  }
  return { tipo: "por_cliente", filas, errores };
}

function leerCatalogo(sheet: ExcelJS.Worksheet, enc: Encabezado): ArchivoSicar {
  const errores: string[] = [];
  const cClave = columna(enc, "clave")!;
  const cNombre = columna(enc, "nombre")!;
  const cCorreo = columna(enc, "correo s electronico s", "correo");
  const cTel1 = columna(enc, "numero de telefono 1", "telefono");
  const cTel2 = columna(enc, "numero de telefono 2");
  const cRfc = columna(enc, "rfc");
  const cRazon = columna(enc, "razon social");

  const filas: ClienteCatalogo[] = [];
  const vistas = new Set<string>();
  let duplicadas = 0;
  for (let numero = enc.fila + 1; numero <= sheet.rowCount; numero += 1) {
    const row = sheet.getRow(numero);
    if (filaVacia(row)) continue;
    if (esFilaTotales(row)) break;
    const clave = normalizarClave(cellRaw(row.getCell(cClave).value));
    const nombre = limpiarNombre(cellText(row.getCell(cNombre).value));
    if (!clave || !nombre) {
      errores.push(`Fila ${numero}: sin clave o sin nombre, se omite.`);
      continue;
    }
    if (vistas.has(clave)) {
      duplicadas += 1;
      continue;
    }
    vistas.add(clave);
    const texto = (col: number | null) => (col ? cellText(row.getCell(col).value).trim() : "");
    filas.push({
      clave,
      nombre,
      nombre_norm: normalizarNombre(nombre),
      telefono: normalizarTelefono(texto(cTel1)),
      telefono_2: normalizarTelefono(texto(cTel2)),
      correo: normalizarCorreo(texto(cCorreo)),
      rfc: texto(cRfc).toUpperCase() || null,
      razon_social: limpiarNombre(texto(cRazon)) || null,
    });
  }
  return { tipo: "catalogo", filas, errores, duplicadas };
}

export async function cargarLibro(buffer: Buffer | ArrayBuffer): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as ArrayBuffer);
  return workbook;
}

/** Reconoce el reporte por sus encabezados y lo lee. null si no es un archivo de SICAR conocido. */
export function leerArchivoSicar(workbook: ExcelJS.Workbook): ArchivoSicar | null {
  for (const sheet of workbook.worksheets) {
    const ventas = buscarEncabezado(sheet, ["folio", "fecha del documento", "nombre del cliente"]);
    if (ventas) return leerVentas(sheet, ventas);
    const porCliente = buscarEncabezado(sheet, ["clave de cliente", "nombre de cliente", "no de ventas"]);
    if (porCliente) return leerPorCliente(sheet, porCliente);
    const catalogo = buscarEncabezado(sheet, ["clave", "nombre"]);
    if (catalogo) return leerCatalogo(sheet, catalogo);
  }
  return null;
}

export const NOMBRE_ARCHIVO: Record<TipoArchivoSicar, string> = {
  ventas: "Reporte de Ventas",
  por_cliente: "Ventas por cliente",
  catalogo: "Catálogo de clientes",
};
