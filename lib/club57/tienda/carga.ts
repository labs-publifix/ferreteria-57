import type { EstadoSicar, FilaVenta, ResumenCliente } from "./excel";
import { diaLocal, diasEntre, formatoDia, nombreSinNivel, normalizarNombre } from "./normalize";

// Análisis de una carga semanal: une el Reporte de Ventas con Ventas por
// cliente (por nombre exacto, ya sin espacios sobrantes), valida periodo
// y cuadre, y clasifica cada venta en los cuatro grupos de la vista
// previa. Función pura: la acción del servidor le pasa los vínculos,
// miembros y ventas ya cargadas que lee de la base.

export const PUBLICO_GENERAL = "publico en general";
/** Cuentas internas de Ferretería 57 en SICAR (apartados, precio público). */
export const CLAVES_INTERNAS = new Set(["0001", "C01"]);

export type MotivoExclusion = "publico_general" | "cuenta_interna" | "sin_clave" | "no_vigente" | "devolucion";

export const MOTIVO_EXCLUSION_LABEL: Record<MotivoExclusion | "cancelada", string> = {
  publico_general: "Público en General",
  cuenta_interna: "Cuenta interna",
  sin_clave: "Sin clave en SICAR",
  no_vigente: "No vigente",
  devolucion: "Devolución",
  cancelada: "Cancelada en SICAR",
};

/** Un documento de SICAR ya unido (una venta cancelada trae dos filas con el mismo folio). */
export interface DocumentoCarga {
  tipo_doc: "venta" | "devolucion";
  serie: string;
  folio: number;
  fecha: string;
  estado: EstadoSicar;
  nombre: string;
  clave: string | null;
  total: number;
  doc_origen_folio: number | null;
  motivo_exclusion: MotivoExclusion | null;
}

export interface MiembroBasico {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
}

export interface ContactoCatalogo {
  telefono: string | null;
  telefono_2: string | null;
  correo: string | null;
}

export interface Sugerencia {
  memberId: string;
  nombre: string;
  email: string | null;
  motivo: "nombre" | "teléfono" | "correo" | "nombre parecido";
}

export interface VentaExistente {
  estado: string;
  resultado: string;
  puntos: number | null;
}

export interface EntradaAnalisis {
  periodo: { inicio: string; fin: string };
  filasVentas: FilaVenta[];
  porCliente: ResumenCliente[];
  montoPorPunto: number;
  /** clave -> miembro vinculado */
  vinculos: Map<string, { memberId: string; nombre: string }>;
  miembros: MiembroBasico[];
  catalogo: Map<string, ContactoCatalogo>;
  /** «tipo|serie|folio» -> venta ya guardada */
  existentes: Map<string, VentaExistente>;
}

export interface LineaVista {
  folio: number;
  fecha: string;
  nombre: string;
  clave: string | null;
  total: number;
  puntos: number;
  estado: EstadoSicar;
  tipo_doc: "venta" | "devolucion";
  nota?: string;
}

export interface ClienteVista {
  clave: string;
  nombre: string;
  ventas: number;
  monto: number;
  puntos: number;
  miembro?: { id: string; nombre: string };
  sugerencias?: Sugerencia[];
  lineas: LineaVista[];
}

export interface GrupoTotales {
  ventas: number;
  monto: number;
  puntos: number;
  clientes: number;
}

export interface ResultadoAnalisis {
  /** Detienen la carga. */
  errores: string[];
  avisos: string[];
  documentos: DocumentoCarga[];
  vinculados: ClienteVista[];
  porVincular: ClienteVista[];
  noRegistrados: ClienteVista[];
  excluidos: { motivo: MotivoExclusion | "cancelada"; lineas: LineaVista[]; monto: number }[];
  /** Folios que ya estaban cargados: sin cambio o que ahora se cancelan. */
  yaCargados: { sinCambio: number; seCancelan: LineaVista[] };
  totales: {
    vinculados: GrupoTotales;
    porVincular: GrupoTotales;
    noRegistrados: GrupoTotales;
    excluidos: { ventas: number; monto: number };
    documentos: number;
  };
}

export function claveDocumento(tipo: string, serie: string, folio: number): string {
  return `${tipo}|${serie}|${folio}`;
}

export function esPublicoGeneral(nombre: string): boolean {
  return normalizarNombre(nombre) === PUBLICO_GENERAL;
}

export function esCuentaInterna(clave: string, nombre: string): boolean {
  if (CLAVES_INTERNAS.has(clave.toUpperCase())) return true;
  const norm = normalizarNombre(nombre);
  return /\bferreteria ?57\b/.test(norm) || norm === "precio publico";
}

/**
 * Une las filas del reporte por documento. SICAR lista una venta
 * cancelada dos veces: la fila original y la de cancelación (estado
 * CANCELADO, total negativo). El documento queda cancelado y con el monto
 * original.
 */
export function unirDocumentos(filas: FilaVenta[]): { documentos: Omit<DocumentoCarga, "clave" | "motivo_exclusion">[]; otros: FilaVenta[] } {
  const porClave = new Map<string, FilaVenta[]>();
  const otros: FilaVenta[] = [];
  for (const fila of filas) {
    if (fila.tipoDoc === "otro") {
      otros.push(fila);
      continue;
    }
    const key = claveDocumento(fila.tipoDoc, fila.serie, fila.folio);
    const lista = porClave.get(key);
    if (lista) lista.push(fila);
    else porClave.set(key, [fila]);
  }
  const documentos = [...porClave.values()].map((grupo) => {
    const cancelada = grupo.some((fila) => fila.estado === "cancelada");
    const base = grupo.find((fila) => fila.estado !== "cancelada") ?? grupo[0];
    const total = Math.max(...grupo.map((fila) => Math.abs(fila.total)));
    const fecha = grupo.map((fila) => fila.fecha).sort()[0];
    return {
      tipo_doc: base.tipoDoc as "venta" | "devolucion",
      serie: base.serie,
      folio: base.folio,
      fecha,
      estado: cancelada ? ("cancelada" as const) : base.estado,
      nombre: base.nombre,
      total: Math.round(total * 100) / 100,
      doc_origen_folio: grupo.find((fila) => fila.docOrigenFolio !== null)?.docOrigenFolio ?? null,
    };
  });
  documentos.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.folio - b.folio);
  return { documentos, otros };
}

/**
 * Cuadre por cliente: para cada nombre, número de ventas (folios
 * distintos) y suma de los totales de sus filas de VENTA (una
 * cancelación resta) deben ser iguales en los dos reportes. Las
 * devoluciones no cuentan en Ventas por cliente.
 */
export function cuadrarReportes(filas: FilaVenta[], porCliente: ResumenCliente[]): string[] {
  const agregado = new Map<string, { folios: Set<number>; total: number }>();
  for (const fila of filas) {
    if (fila.tipoDoc !== "venta" || esPublicoGeneral(fila.nombre)) continue;
    const actual = agregado.get(fila.nombre) ?? { folios: new Set<number>(), total: 0 };
    actual.folios.add(fila.folio);
    actual.total += fila.total;
    agregado.set(fila.nombre, actual);
  }
  const diferencias: string[] = [];
  const vistos = new Set<string>();
  for (const cliente of porCliente) {
    vistos.add(cliente.nombre);
    const ventas = agregado.get(cliente.nombre);
    if (!ventas) {
      diferencias.push(`«${cliente.nombre}» aparece en Ventas por cliente pero no tiene ventas en el Reporte de Ventas.`);
      continue;
    }
    const total = Math.round(ventas.total * 100) / 100;
    if (ventas.folios.size !== cliente.ventas || Math.abs(total - cliente.total) > 0.01) {
      diferencias.push(
        `«${cliente.nombre}»: el Reporte de Ventas suma ${ventas.folios.size} ${ventas.folios.size === 1 ? "venta" : "ventas"} por $${total.toFixed(2)} y Ventas por cliente dice ${cliente.ventas} por $${cliente.total.toFixed(2)}.`
      );
    }
  }
  for (const [nombre] of agregado) {
    if (!vistos.has(nombre)) diferencias.push(`«${nombre}» tiene ventas en el Reporte de Ventas pero no aparece en Ventas por cliente.`);
  }
  return diferencias;
}

const tokens = (nombre: string) => normalizarNombre(nombre).split(" ").filter((token) => token.length > 1);

function nombreParecido(a: string, b: string): boolean {
  const ta = tokens(a);
  const tb = tokens(b);
  if (ta.length < 2 || tb.length < 2) return false;
  const [corto, largo] = ta.length <= tb.length ? [ta, new Set(tb)] : [tb, new Set(ta)];
  return corto.every((token) => largo.has(token));
}

/** Miembros que podrían ser este cliente de SICAR. La plataforma sugiere, nunca vincula sola. */
export function sugerirMiembros(
  nombre: string,
  contacto: ContactoCatalogo | undefined,
  miembros: MiembroBasico[],
  limite = 3
): Sugerencia[] {
  const norm = normalizarNombre(nombre);
  const telefonos = [contacto?.telefono, contacto?.telefono_2].filter(Boolean) as string[];
  const correo = contacto?.correo?.toLowerCase() ?? null;
  const sugerencias: Sugerencia[] = [];
  for (const miembro of miembros) {
    const telefonoMiembro = (miembro.phone ?? "").replace(/\D/g, "").slice(-10);
    let motivo: Sugerencia["motivo"] | null = null;
    if (correo && miembro.email && miembro.email.toLowerCase() === correo) motivo = "correo";
    else if (telefonoMiembro.length === 10 && telefonos.includes(telefonoMiembro)) motivo = "teléfono";
    else if (norm && normalizarNombre(miembro.full_name) === norm) motivo = "nombre";
    else if (nombreParecido(nombre, miembro.full_name)) motivo = "nombre parecido";
    if (motivo) sugerencias.push({ memberId: miembro.id, nombre: miembro.full_name, email: miembro.email, motivo });
  }
  const orden = { correo: 0, "teléfono": 1, nombre: 2, "nombre parecido": 3 } as const;
  return sugerencias.sort((a, b) => orden[a.motivo] - orden[b.motivo]).slice(0, limite);
}

const vacio = (): GrupoTotales => ({ ventas: 0, monto: 0, puntos: 0, clientes: 0 });
const redondear = (valor: number) => Math.round(valor * 100) / 100;

export function analizarCarga(entrada: EntradaAnalisis): ResultadoAnalisis {
  const errores: string[] = [];
  const avisos: string[] = [];
  const { periodo, filasVentas, porCliente, montoPorPunto } = entrada;

  if (filasVentas.length === 0) errores.push("El Reporte de Ventas no trae ventas.");
  if (diasEntre(periodo.inicio, periodo.fin) < 0) errores.push("La fecha final del periodo es anterior a la inicial.");

  // Periodo
  const fuera = filasVentas.filter((fila) => {
    const dia = diaLocal(fila.fecha);
    return dia < periodo.inicio || dia > periodo.fin;
  });
  if (fuera.length > 0) {
    const ejemplos = fuera
      .slice(0, 5)
      .map((fila) => `folio ${fila.folio} (${formatoDia(diaLocal(fila.fecha))})`)
      .join(", ");
    errores.push(
      `${fuera.length} ${fuera.length === 1 ? "venta está" : "ventas están"} fuera del periodo del ${formatoDia(periodo.inicio)} al ${formatoDia(periodo.fin)}: ${ejemplos}. Revisa que exportaste la semana correcta.`
    );
  }

  // Cuadre y claves
  const diferencias = cuadrarReportes(filasVentas, porCliente);
  if (diferencias.length > 0) {
    errores.push(
      `Los dos reportes no cuadran (${diferencias.length} ${diferencias.length === 1 ? "cliente" : "clientes"}). Suele pasar cuando se exportaron con rangos de fechas distintos.`,
      ...diferencias.slice(0, 15)
    );
  }
  const clavePorNombre = new Map<string, string>();
  const nombresRepetidos = new Set<string>();
  for (const cliente of porCliente) {
    if (clavePorNombre.has(cliente.nombre) && clavePorNombre.get(cliente.nombre) !== cliente.clave) nombresRepetidos.add(cliente.nombre);
    clavePorNombre.set(cliente.nombre, cliente.clave);
  }
  if (nombresRepetidos.size > 0) {
    errores.push(
      `Hay clientes con el mismo nombre y claves distintas en SICAR: ${[...nombresRepetidos].map((nombre) => `«${nombre}»`).join(", ")}. Corrige el nombre en SICAR para distinguirlos y vuelve a exportar.`
    );
  }

  const { documentos: unidos, otros } = unirDocumentos(filasVentas);
  if (otros.length > 0) {
    avisos.push(
      `${otros.length} ${otros.length === 1 ? "documento" : "documentos"} de otro tipo (${[...new Set(otros.map((fila) => fila.tipoDocTexto))].join(", ")}) no se toman en cuenta.`
    );
  }

  const documentos: DocumentoCarga[] = [];
  const clientes = new Map<string, ClienteVista>();
  const excluidos = new Map<MotivoExclusion | "cancelada", LineaVista[]>();
  const yaCargados = { sinCambio: 0, seCancelan: [] as LineaVista[] };
  const puntosDe = (total: number) => Math.max(0, Math.floor(total / montoPorPunto));

  for (const doc of unidos) {
    const publico = esPublicoGeneral(doc.nombre);
    const clave = publico ? null : clavePorNombre.get(doc.nombre) || null;
    let motivo: MotivoExclusion | null = null;
    if (doc.tipo_doc === "devolucion") motivo = "devolucion";
    else if (doc.estado === "otro") motivo = "no_vigente";
    else if (publico) motivo = "publico_general";
    else if (esCuentaInterna(clave ?? "", doc.nombre)) motivo = "cuenta_interna";
    else if (!clave) motivo = "sin_clave";

    const documento: DocumentoCarga = { ...doc, clave, motivo_exclusion: motivo };
    documentos.push(documento);

    const linea: LineaVista = {
      folio: doc.folio,
      fecha: doc.fecha,
      nombre: doc.nombre,
      clave,
      total: doc.total,
      puntos: 0,
      estado: doc.estado,
      tipo_doc: doc.tipo_doc,
      nota: doc.tipo_doc === "devolucion" && doc.doc_origen_folio ? `De la venta ${doc.doc_origen_folio}` : undefined,
    };

    const existente = entrada.existentes.get(claveDocumento(doc.tipo_doc, doc.serie, doc.folio));
    if (existente) {
      if (doc.tipo_doc === "venta" && doc.estado === "cancelada" && existente.estado !== "cancelada") {
        yaCargados.seCancelan.push({ ...linea, puntos: existente.puntos ?? 0 });
      } else {
        yaCargados.sinCambio += 1;
      }
      continue;
    }

    if (doc.estado === "cancelada" && doc.tipo_doc === "venta") {
      const lista = excluidos.get("cancelada") ?? [];
      lista.push(linea);
      excluidos.set("cancelada", lista);
      continue;
    }
    if (motivo) {
      const lista = excluidos.get(motivo) ?? [];
      lista.push(linea);
      excluidos.set(motivo, lista);
      continue;
    }

    const puntos = puntosDe(doc.total);
    const cliente = clientes.get(clave!) ?? {
      clave: clave!,
      nombre: doc.nombre,
      ventas: 0,
      monto: 0,
      puntos: 0,
      lineas: [],
    };
    cliente.ventas += 1;
    cliente.monto = redondear(cliente.monto + doc.total);
    cliente.puntos += puntos;
    cliente.lineas.push({ ...linea, puntos });
    clientes.set(clave!, cliente);
  }

  const vinculados: ClienteVista[] = [];
  const porVincular: ClienteVista[] = [];
  const noRegistrados: ClienteVista[] = [];
  for (const cliente of clientes.values()) {
    const vinculo = entrada.vinculos.get(cliente.clave);
    if (vinculo) {
      vinculados.push({ ...cliente, miembro: { id: vinculo.memberId, nombre: vinculo.nombre } });
      continue;
    }
    const sugerencias = sugerirMiembros(cliente.nombre, entrada.catalogo.get(cliente.clave), entrada.miembros);
    if (sugerencias.length > 0) porVincular.push({ ...cliente, sugerencias });
    else noRegistrados.push(cliente);
  }

  const porMonto = (a: ClienteVista, b: ClienteVista) => b.monto - a.monto;
  vinculados.sort(porMonto);
  porVincular.sort(porMonto);
  noRegistrados.sort(porMonto);

  const sumar = (lista: ClienteVista[]): GrupoTotales =>
    lista.reduce(
      (acc, cliente) => ({
        ventas: acc.ventas + cliente.ventas,
        monto: redondear(acc.monto + cliente.monto),
        puntos: acc.puntos + cliente.puntos,
        clientes: acc.clientes + 1,
      }),
      vacio()
    );

  const excluidosLista = [...excluidos.entries()].map(([motivo, lineas]) => ({
    motivo,
    lineas,
    monto: redondear(lineas.reduce((acc, linea) => acc + linea.total, 0)),
  }));

  if (yaCargados.sinCambio > 0) {
    avisos.push(
      `${yaCargados.sinCambio} ${yaCargados.sinCambio === 1 ? "folio ya estaba cargado" : "folios ya estaban cargados"} y no cambian: no vuelven a sumar puntos.`
    );
  }
  if (yaCargados.seCancelan.length > 0) {
    avisos.push(
      `${yaCargados.seCancelan.length} ${yaCargados.seCancelan.length === 1 ? "venta ya cargada viene cancelada" : "ventas ya cargadas vienen canceladas"}: al confirmar se revierten sus puntos.`
    );
  }

  return {
    errores,
    avisos,
    documentos,
    vinculados,
    porVincular,
    noRegistrados,
    excluidos: excluidosLista,
    yaCargados,
    totales: {
      vinculados: sumar(vinculados),
      porVincular: sumar(porVincular),
      noRegistrados: sumar(noRegistrados),
      excluidos: {
        ventas: excluidosLista.reduce((acc, grupo) => acc + grupo.lineas.length, 0),
        monto: redondear(excluidosLista.reduce((acc, grupo) => acc + grupo.monto, 0)),
      },
      documentos: documentos.length,
    },
  };
}

export { nombreSinNivel };
