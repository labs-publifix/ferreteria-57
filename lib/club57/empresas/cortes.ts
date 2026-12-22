// Club 57 Empresarial · corte mensual con Ferretería 57 — utilidades puras
// compartidas por el portal, el panel y los documentos (PDF y Excel).

/** Bucket privado de Storage con las facturas (PDF y XML) de los cortes. */
export const FACTURAS_BUCKET = "club57-facturas";

export type EstadoCiclo = "abierto" | "revision" | "conciliado" | "facturado" | "pagado" | "vencido";

export const ESTADO_CICLO_LABEL: Record<EstadoCiclo, string> = {
  abierto: "En curso",
  revision: "Por facturar",
  conciliado: "Por facturar",
  facturado: "Facturado",
  pagado: "Pagado",
  vencido: "Pago vencido",
};

export const ESTADO_CICLO_CLASS: Record<EstadoCiclo, string> = {
  abierto: "bg-brand-gray text-brand-slate",
  revision: "bg-blue-100 text-blue-800",
  conciliado: "bg-blue-100 text-blue-800",
  facturado: "bg-violet-100 text-violet-800",
  pagado: "bg-green-100 text-green-800",
  vencido: "bg-red-100 text-red-800",
};

/** Un ciclo como lo devuelven club57_portal_ciclos() / club57_admin_ciclos(). */
export interface Ciclo {
  id: string;
  empresa_id?: string;
  empresa_nombre?: string;
  periodo_inicio: string;
  periodo_fin: string;
  estado: EstadoCiclo;
  total: number;
  pedidos: number;
  observaciones_abiertas: number;
  revision_vence_at: string | null;
  conformidad_at: string | null;
  conformidad_tacita: boolean;
  factura_folio: string | null;
  factura_fecha: string | null;
  factura_monto: number | null;
  tiene_pdf: boolean;
  tiene_xml: boolean;
  pago_vence: string | null;
  pago_fecha: string | null;
  pago_monto: number | null;
  pago_referencia: string | null;
  nota: string | null;
}

export function mapCiclo(row: Record<string, unknown>): Ciclo {
  const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
  return {
    ...(row as unknown as Ciclo),
    total: Number(row.total ?? 0),
    pedidos: Number(row.pedidos ?? 0),
    observaciones_abiertas: Number(row.observaciones_abiertas ?? 0),
    factura_monto: num(row.factura_monto),
    pago_monto: num(row.pago_monto),
  };
}

/** Renglón de club57_ciclo_detalle(): un pedido o un ajuste (saldo a favor). */
export interface CicloLinea {
  tipo: "pedido" | "ajuste";
  order_id: string | null;
  order_number: string | null;
  fecha: string;
  empleado_id: string | null;
  empleado_nombre: string | null;
  numero_empleado: string | null;
  status: string | null;
  subtotal: number | null;
  shipping_cost: number | null;
  total: number;
  items: { product_name: string; variant_label: string | null; sku: string; quantity: number; unit_price: number }[];
  concepto: string | null;
}

export function mapCicloLinea(row: Record<string, unknown>): CicloLinea {
  const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
  const items = (Array.isArray(row.items) ? row.items : []) as Record<string, unknown>[];
  return {
    ...(row as unknown as CicloLinea),
    subtotal: num(row.subtotal),
    shipping_cost: num(row.shipping_cost),
    total: Number(row.total ?? 0),
    items: items.map((i) => ({
      product_name: String(i.product_name),
      variant_label: (i.variant_label as string | null) ?? null,
      sku: String(i.sku ?? ""),
      quantity: Number(i.quantity),
      unit_price: Number(i.unit_price),
    })),
  };
}

const centavos = (n: number) => Math.round(n * 100) / 100;

export interface EmpleadoCorte {
  empleadoId: string;
  nombre: string;
  numero: string | null;
  pedidos: CicloLinea[];
  total: number;
}

/** Pedidos agrupados por empleado (estado de cuenta y Excel para nómina). */
export function agruparPorEmpleado(lineas: CicloLinea[]): EmpleadoCorte[] {
  const mapa = new Map<string, EmpleadoCorte>();
  for (const l of lineas) {
    if (l.tipo !== "pedido") continue;
    const clave = l.empleado_id ?? `sin-${l.empleado_nombre ?? ""}`;
    let e = mapa.get(clave);
    if (!e) {
      e = { empleadoId: clave, nombre: l.empleado_nombre ?? "Sin nombre", numero: l.numero_empleado, pedidos: [], total: 0 };
      mapa.set(clave, e);
    }
    e.pedidos.push(l);
    e.total = centavos(e.total + l.total);
  }
  return [...mapa.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

export interface ProductoCorte {
  sku: string;
  producto: string;
  cantidad: number;
  importe: number;
}

/** Detalle por producto (Excel): piezas e importe sumados por SKU y presentación. */
export function detallePorProducto(lineas: CicloLinea[]): ProductoCorte[] {
  const mapa = new Map<string, ProductoCorte>();
  for (const l of lineas) {
    if (l.tipo !== "pedido") continue;
    for (const i of l.items) {
      const nombre = i.variant_label && i.variant_label !== "Único" ? `${i.product_name} (${i.variant_label})` : i.product_name;
      const clave = `${i.sku}|${nombre}`;
      const p = mapa.get(clave) ?? { sku: i.sku, producto: nombre, cantidad: 0, importe: 0 };
      p.cantidad += i.quantity;
      p.importe = centavos(p.importe + i.quantity * i.unit_price);
      mapa.set(clave, p);
    }
  }
  return [...mapa.values()].sort((a, b) => b.importe - a.importe || a.producto.localeCompare(b.producto, "es"));
}

/** Suma de los envíos cobrados en los pedidos del ciclo. */
export function totalEnvios(lineas: CicloLinea[]): number {
  return centavos(lineas.filter((l) => l.tipo === "pedido").reduce((sum, l) => sum + (l.shipping_cost ?? 0), 0));
}

const fmtDia = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: "UTC" });
const fmtDiaAnio = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** "1 nov – 30 nov 2026" para un periodo YYYY-MM-DD. */
export function periodoLabel(inicio: string, fin: string): string {
  const a = new Date(`${inicio}T12:00:00Z`);
  const b = new Date(`${fin}T12:00:00Z`);
  const limpiar = (s: string) => s.replace(/\./g, "");
  return `${limpiar(fmtDia.format(a))} – ${limpiar(fmtDiaAnio.format(b))}`;
}

/** "30 nov 2026" para una fecha YYYY-MM-DD. */
export function fechaCorta(fecha: string): string {
  return fmtDiaAnio.format(new Date(`${fecha}T12:00:00Z`)).replace(/\./g, "");
}

const DIA_MS = 86_400_000;
const fmtLarga = new Intl.DateTimeFormat("es-MX", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const fmtSemana = new Intl.DateTimeFormat("es-MX", { weekday: "short", timeZone: "UTC" });
const fmtDiaMes = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: "UTC" });

function aFecha(fecha: string): Date {
  return new Date(`${fecha}T12:00:00Z`);
}

/** Suma días naturales a una fecha YYYY-MM-DD. */
export function sumarDias(fecha: string, dias: number): string {
  return new Date(aFecha(fecha).getTime() + dias * DIA_MS).toISOString().slice(0, 10);
}

/** Días naturales de `desde` a `hasta` (negativo si `hasta` ya pasó). */
export function diasEntre(desde: string, hasta: string): number {
  return Math.round((aFecha(hasta).getTime() - aFecha(desde).getTime()) / DIA_MS);
}

/** "martes 6 de julio" para una fecha YYYY-MM-DD. */
export function fechaLarga(fecha: string): string {
  return fmtLarga.format(aFecha(fecha)).replace(",", "");
}

export interface DiaPlazo {
  fecha: string;
  semana: string;
  etiqueta: string;
  numero: number;
  estado: "pasado" | "hoy" | "futuro";
  ultimo: boolean;
}

export interface PlazoPago {
  /** Último día para pagar (YYYY-MM-DD). */
  vence: string;
  /** true si todavía no hay factura y la fecha es la que tendrá al facturarse hoy. */
  estimado: boolean;
  /** Días naturales que faltan (0 = hoy es el último día; negativo = vencido). */
  restantes: number;
  /** Los días del plazo, del día siguiente a recibir la factura al último. */
  dias: DiaPlazo[];
}

/**
 * Plazo de pago de un corte, en días naturales desde que la empresa recibe la
 * factura (fecha de vencimiento ya calculada por la base). Antes de facturar
 * se estima como si la factura llegara hoy (o el día siguiente al corte).
 */
export function plazoPago(ciclo: Pick<Ciclo, "estado" | "periodo_fin" | "pago_vence">, plazoDias: number | null, hoy: string): PlazoPago | null {
  if (plazoDias === null) return null;
  let vence: string;
  let estimado = false;
  if ((ciclo.estado === "facturado" || ciclo.estado === "vencido") && ciclo.pago_vence) {
    vence = ciclo.pago_vence;
  } else if (ciclo.estado === "conciliado" || ciclo.estado === "revision") {
    const recibe = [sumarDias(ciclo.periodo_fin, 1), hoy].sort()[1];
    vence = sumarDias(recibe, plazoDias);
    estimado = true;
  } else {
    return null;
  }
  const dias: DiaPlazo[] = [];
  for (let n = 1; n <= plazoDias && n <= 31; n++) {
    const fecha = sumarDias(vence, n - plazoDias);
    dias.push({
      fecha,
      semana: fmtSemana.format(aFecha(fecha)).replace(".", ""),
      etiqueta: fmtDiaMes.format(aFecha(fecha)).replace(/\./g, ""),
      numero: n,
      estado: fecha < hoy ? "pasado" : fecha === hoy ? "hoy" : "futuro",
      ultimo: n === plazoDias,
    });
  }
  return { vence, estimado, restantes: diasEntre(hoy, vence), dias };
}

/** "Te quedan 3 días" · "Hoy es el último día" · "Venció hace 2 días". */
export function restantesLabel(restantes: number): string {
  if (restantes > 1) return `Te quedan ${restantes} días`;
  if (restantes === 1) return "Mañana es el último día";
  if (restantes === 0) return "Hoy es el último día";
  return restantes === -1 ? "Venció ayer" : `Venció hace ${-restantes} días`;
}
