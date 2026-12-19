import { stripAccents } from "@/lib/normalizeText";

// Limpieza compartida de los datos que llegan de SICAR (Reporte de
// Ventas, Ventas por cliente y catálogo de clientes). Funciones puras:
// las usan el lector de Excel, el cruce de la carga y las pruebas.

/** Quita espacios sobrantes (también antes de un paréntesis de cierre). */
export function limpiarNombre(nombre: string): string {
  return nombre.replace(/\s+/g, " ").replace(/\s+\)/g, ")").replace(/\(\s+/g, "(").trim();
}

/**
 * Nombre para mostrar: sin el número de nivel interno de SICAR al final,
 * por ejemplo «TALLER EJEMPLO (3)» -> «TALLER EJEMPLO».
 */
export function nombreSinNivel(nombre: string): string {
  return limpiarNombre(nombre).replace(/\s*\(\s*\d+\s*\)\s*$/, "").trim() || limpiarNombre(nombre);
}

/**
 * Forma canónica para comparar nombres: sin nivel, sin acentos, en
 * minúsculas, solo letras y números separados por un espacio.
 */
export function normalizarNombre(nombre: string): string {
  return stripAccents(nombreSinNivel(nombre))
    .toLowerCase()
    .replace(/[^a-z0-9ñ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Teléfono a 10 dígitos: quita el prefijo de país 52 o 521 que trae SICAR. */
export function normalizarTelefono(valor: string | null | undefined): string | null {
  const digitos = String(valor ?? "").replace(/\D/g, "");
  if (digitos.length < 10) return null;
  return digitos.slice(-10);
}

/** Primer correo de una celda que puede traer varios. */
export function normalizarCorreo(valor: string | null | undefined): string | null {
  const primero = String(valor ?? "")
    .split(/[;,\s]+/)
    .map((parte) => parte.trim().toLowerCase())
    .find((parte) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(parte));
  return primero ?? null;
}

/** Clave de SICAR como texto: «102», «1012LG3». Un número de Excel 102.0 queda «102». */
export function normalizarClave(valor: unknown): string {
  if (valor === null || valor === undefined) return "";
  if (typeof valor === "number") return Number.isInteger(valor) ? String(valor) : String(valor);
  const texto = String(valor).trim();
  return /^\d+\.0+$/.test(texto) ? texto.replace(/\.0+$/, "") : texto;
}

/** Folio de SICAR como entero («9116.0» -> 9116). null si no es válido. */
export function parseFolio(valor: unknown): number | null {
  const numero = typeof valor === "number" ? valor : Number.parseFloat(String(valor ?? "").replace(/[^\d.]/g, ""));
  if (!Number.isFinite(numero) || numero <= 0 || !Number.isInteger(numero)) return null;
  return numero;
}

/** Monto con signo: acepta números o texto como «$1,905.00» o «-33.44». */
export function parseMonto(valor: unknown): number | null {
  if (typeof valor === "number") return Number.isFinite(valor) ? Math.round(valor * 100) / 100 : null;
  const texto = String(valor ?? "").trim();
  if (!texto) return null;
  const negativo = /^-|^\(.*\)$/.test(texto) || texto.includes("-");
  const numero = Number.parseFloat(texto.replace(/[^\d.]/g, ""));
  if (!Number.isFinite(numero)) return null;
  return Math.round((negativo ? -numero : numero) * 100) / 100;
}

// Querétaro no tiene horario de verano desde 2022: siempre UTC-6.
const OFFSET_TIENDA = "-06:00";

const pad = (valor: number) => String(valor).padStart(2, "0");

/**
 * Fecha de SICAR a ISO con el huso de la tienda. Acepta el texto del
 * reporte («18/12/2026 12:51 PM», día/mes/año) o una fecha de Excel.
 */
export function parseFechaSicar(valor: unknown): string | null {
  if (valor instanceof Date) {
    if (Number.isNaN(valor.getTime())) return null;
    // ExcelJS entrega la hora "de pared" como UTC.
    return (
      `${valor.getUTCFullYear()}-${pad(valor.getUTCMonth() + 1)}-${pad(valor.getUTCDate())}` +
      `T${pad(valor.getUTCHours())}:${pad(valor.getUTCMinutes())}:00${OFFSET_TIENDA}`
    );
  }
  const texto = String(valor ?? "").trim();
  const match = texto.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AaPp]\.?\s*[Mm]\.?)?)?$/);
  if (!match) return null;
  const [, dia, mes, anio, horaTexto, minuto, segundo, meridiano] = match;
  const d = Number(dia);
  const m = Number(mes);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  let hora = Number(horaTexto ?? 0);
  if (meridiano) {
    const pm = meridiano.toLowerCase().startsWith("p");
    if (hora === 12) hora = pm ? 12 : 0;
    else if (pm) hora += 12;
  }
  if (hora > 23) return null;
  const fecha = new Date(Date.UTC(Number(anio), m - 1, d));
  if (fecha.getUTCMonth() !== m - 1) return null;
  return `${anio}-${pad(m)}-${pad(d)}T${pad(hora)}:${minuto ?? "00"}:${segundo ?? "00"}${OFFSET_TIENDA}`;
}

/** Día (YYYY-MM-DD) de una fecha ISO de SICAR, en el huso de la tienda. */
export function diaLocal(fechaIso: string): string {
  return fechaIso.slice(0, 10);
}

/** «2026-12-18» -> «18/12/2026». */
export function formatoDia(dia: string): string {
  const [anio, mes, d] = dia.split("-");
  return `${d}/${mes}/${anio}`;
}

/** Folio de la venta original en «Doc. Origen» («VENTA 8872» -> 8872). */
export function parseDocOrigen(valor: unknown): number | null {
  const match = String(valor ?? "").match(/^\s*VENTA\s+(\d+)(?:\.0+)?\s*$/i);
  return match ? Number(match[1]) : null;
}

/** Lunes a domingo de la semana anterior a `hoy` (YYYY-MM-DD). */
export function semanaAnterior(hoy: string): { inicio: string; fin: string } {
  const [anio, mes, dia] = hoy.split("-").map(Number);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  const diaSemana = (fecha.getUTCDay() + 6) % 7; // lunes = 0
  const lunes = new Date(fecha);
  lunes.setUTCDate(fecha.getUTCDate() - diaSemana - 7);
  const domingo = new Date(lunes);
  domingo.setUTCDate(lunes.getUTCDate() + 6);
  const iso = (valor: Date) => `${valor.getUTCFullYear()}-${pad(valor.getUTCMonth() + 1)}-${pad(valor.getUTCDate())}`;
  return { inicio: iso(lunes), fin: iso(domingo) };
}

/** Días naturales entre dos días YYYY-MM-DD (fin - inicio). */
export function diasEntre(inicio: string, fin: string): number {
  const a = Date.parse(`${inicio}T00:00:00Z`);
  const b = Date.parse(`${fin}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}
