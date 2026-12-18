// Correos de Club 57 · Compras en tienda (SICAR). Funciones puras: arman
// {subject, html} con el mismo layout de marca que el resto de los correos
// de Club 57 y no envían nada.
import { formatPrice } from "@/lib/formatPrice";
import { SITE_URL } from "@/lib/seo";
import { STORE_WHATSAPP_PHONE } from "@/lib/store-info";
import { COLOR_BLACK, COLOR_GRAY, COLOR_ORANGE, COLOR_SLATE, escapeHtml, renderEmailLayout } from "./orderEmails";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** «2026-12-08», «2026-12-14» -> «del 8 al 14 de diciembre». */
export function rangoEnTexto(inicio: string, fin: string): string {
  const [ai, mi, di] = inicio.split("-").map(Number);
  const [af, mf, df] = fin.split("-").map(Number);
  if (inicio === fin) return `del ${di} de ${MESES[mi - 1]}`;
  if (ai === af && mi === mf) return `del ${di} al ${df} de ${MESES[mf - 1]}`;
  if (ai === af) return `del ${di} de ${MESES[mi - 1]} al ${df} de ${MESES[mf - 1]}`;
  return `del ${di} de ${MESES[mi - 1]} de ${ai} al ${df} de ${MESES[mf - 1]} de ${af}`;
}

function primerNombre(nombre: string): string {
  return nombre.trim().split(/\s+/)[0] || nombre;
}

/** «2026-12-08» -> «8 dic 2026». */
function diaCorto(dia: string): string {
  const [anio, mes, d] = dia.split("-").map(Number);
  return `${d} ${MESES[mes - 1].slice(0, 3)} ${anio}`;
}

/** «2026-12-08» -> «8 de diciembre». */
function diaLargo(dia: string): string {
  const [, mes, d] = dia.split("-").map(Number);
  return `${d} de ${MESES[mes - 1]}`;
}

function puntosTexto(puntos: number): string {
  return `+${puntos.toLocaleString("es-MX")} pts`;
}

// Recuadro destacado: mismo tratamiento que «Puntos usados» del correo de
// canje (gris cálido + acento naranja a la izquierda).
function destacado(etiqueta: string, valor: string, detalle?: string, tamano = 22): string {
  return `
    <div style="margin:0 0 24px; padding:14px 16px; background-color:${COLOR_GRAY}; border-radius:8px; border-left:4px solid ${COLOR_ORANGE};">
      <p style="margin:0; font-size:12px; font-weight:bold; text-transform:uppercase; letter-spacing:0.5px; color:${COLOR_SLATE};">
        ${escapeHtml(etiqueta)}
      </p>
      <p style="margin:6px 0 0; font-size:${tamano}px; font-weight:bold; color:${COLOR_BLACK};">${escapeHtml(valor)}</p>
      ${detalle ? `<p style="margin:6px 0 0; font-size:13px; color:${COLOR_SLATE};">${escapeHtml(detalle)}</p>` : ""}
    </div>`;
}

function subtitulo(texto: string, margenArriba = 0): string {
  return `<h2 style="margin:${margenArriba}px 0 8px; font-size:15px; color:${COLOR_BLACK};">${escapeHtml(texto)}</h2>`;
}

// Filas etiqueta / valor con la línea gris entre filas, como la tabla de
// artículos del correo de pedido.
function tablaDatos(filas: [string, string][]): string {
  const rows = filas
    .map(
      ([etiqueta, valor]) => `
        <tr>
          <td style="padding:8px 0; border-bottom:1px solid ${COLOR_GRAY}; font-size:14px; color:${COLOR_SLATE};">${escapeHtml(etiqueta)}</td>
          <td style="padding:8px 0; border-bottom:1px solid ${COLOR_GRAY}; font-size:14px; color:${COLOR_BLACK}; text-align:right; white-space:nowrap;">${escapeHtml(valor)}</td>
        </tr>`
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>`;
}

function ayuda(texto: string): string {
  return `
    <p style="margin:24px 0 0; font-size:14px; color:${COLOR_BLACK};">
      ${escapeHtml(texto)} escríbenos por
      <a href="https://wa.me/${STORE_WHATSAPP_PHONE}" style="color:${COLOR_BLACK}; font-weight:bold;">WhatsApp</a>
      o responde directo a este correo.
    </p>`;
}

function botonCuenta(texto: string, ruta = "/cuenta"): string {
  return `
    <p style="margin:24px 0 0;">
      <a href="${SITE_URL}${ruta}" style="display:inline-block; padding:12px 20px; background-color:${COLOR_ORANGE}; color:#FFFFFF; font-weight:bold; font-size:14px; text-decoration:none; border-radius:6px;">
        ${escapeHtml(texto)}
      </a>
    </p>`;
}

export interface CompraTiendaEmail {
  folio: number;
  /** Día local de la compra, «YYYY-MM-DD». */
  fecha: string;
  total: number;
  puntos: number;
}

export interface ResumenSemanalEmailData {
  nombre: string;
  /** Una fila por venta de la semana que sumó puntos. */
  compras: CompraTiendaEmail[];
  inicio: string;
  fin: string;
  /** Día en que los puntos pasan a disponibles, «YYYY-MM-DD». */
  disponibleEl: string;
}

// Un correo por miembro y por carga (no uno por venta), con el detalle de
// cada compra como la tabla de artículos del correo de pedido.
export function buildResumenTiendaEmail(data: ResumenSemanalEmailData): { subject: string; html: string } {
  const rango = rangoEnTexto(data.inicio, data.fin);
  const puntos = data.compras.reduce((suma, compra) => suma + compra.puntos, 0);
  const monto = data.compras.reduce((suma, compra) => suma + compra.total, 0);
  const n = data.compras.length;

  const filas = data.compras
    .map(
      (compra) => `
        <tr>
          <td style="padding:8px 0; border-bottom:1px solid ${COLOR_GRAY}; font-size:14px; color:${COLOR_BLACK};">
            Folio ${compra.folio}<br>
            <span style="font-size:12px; color:${COLOR_SLATE};">${escapeHtml(diaCorto(compra.fecha))}</span>
          </td>
          <td style="padding:8px 0; border-bottom:1px solid ${COLOR_GRAY}; font-size:14px; color:${COLOR_BLACK}; text-align:right; white-space:nowrap;">
            ${formatPrice(compra.total)}
          </td>
          <td style="padding:8px 0 8px 16px; border-bottom:1px solid ${COLOR_GRAY}; font-size:14px; color:${COLOR_BLACK}; font-weight:bold; text-align:right; white-space:nowrap;">
            ${puntosTexto(compra.puntos)}
          </td>
        </tr>`
    )
    .join("");

  const body = `
    <h1 style="margin:0 0 4px; font-size:18px; color:${COLOR_BLACK};">¡Gracias por tu compra, ${escapeHtml(primerNombre(data.nombre))}!</h1>
    <p style="margin:0 0 16px; font-size:14px; color:${COLOR_SLATE};">
      Tus compras en tienda ${escapeHtml(rango)} ya sumaron puntos de Club 57.
    </p>

    ${destacado("Puntos sumados", puntosTexto(puntos), `${n} ${n === 1 ? "compra" : "compras"} en tienda`)}

    ${subtitulo("Tus compras en tienda")}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="padding:0 0 6px; font-size:12px; color:${COLOR_SLATE};">Compra</td>
        <td style="padding:0 0 6px; font-size:12px; color:${COLOR_SLATE}; text-align:right;">Total</td>
        <td style="padding:0 0 6px 16px; font-size:12px; color:${COLOR_SLATE}; text-align:right;">Puntos</td>
      </tr>
      ${filas}
      <tr>
        <td style="padding:8px 0 0; font-size:16px; color:${COLOR_BLACK}; font-weight:bold; border-top:2px solid ${COLOR_SLATE};">Total</td>
        <td style="padding:8px 0 0; font-size:16px; color:${COLOR_BLACK}; font-weight:bold; text-align:right; white-space:nowrap; border-top:2px solid ${COLOR_SLATE};">${formatPrice(monto)}</td>
        <td style="padding:8px 0 0 16px; font-size:16px; color:${COLOR_BLACK}; font-weight:bold; text-align:right; white-space:nowrap; border-top:2px solid ${COLOR_SLATE};">${puntosTexto(puntos)}</td>
      </tr>
    </table>

    ${subtitulo("¿Cuándo puedo usarlos?", 24)}
    <p style="margin:0; font-size:14px; color:${COLOR_BLACK};">
      Tus puntos quedan pendientes unos días y estarán <strong>disponibles para canjear a partir del ${escapeHtml(diaLargo(data.disponibleEl))}</strong>.
      En tu cuenta puedes ver cada compra y el catálogo de canje.
    </p>

    ${ayuda("Si ves una compra que no reconoces o falta alguna,")}
    ${botonCuenta("Ver mis puntos")}
  `;
  return {
    subject: `Club 57: sumaste ${puntos.toLocaleString("es-MX")} puntos por tus compras en tienda`,
    html: renderEmailLayout(body),
  };
}

export interface TicketResueltoEmailData {
  nombre: string;
  folio: number;
  /** Fecha y total tal como los registró el miembro. */
  fecha: string;
  total: number;
  aprobado: boolean;
  puntos: number | null;
  motivo: string | null;
  /** Solo si se aprobó: día en que los puntos pasan a disponibles. */
  disponibleEl?: string | null;
}

// Aviso de un ticket que se resolvió después de registrarlo (al cargar su
// semana o en la revisión del panel). El resultado inmediato se ve en
// pantalla y no manda correo.
export function buildTicketResueltoEmail(data: TicketResueltoEmailData): { subject: string; html: string } {
  const nombre = escapeHtml(primerNombre(data.nombre));
  const datosTicket = tablaDatos([
    ["Folio", String(data.folio)],
    ["Fecha de compra", diaCorto(data.fecha)],
    ["Total", formatPrice(data.total)],
  ]);

  const body = data.aprobado
    ? `
    <h1 style="margin:0 0 4px; font-size:18px; color:${COLOR_BLACK};">¡Tu ticket ya sumó puntos, ${nombre}!</h1>
    <p style="margin:0 0 16px; font-size:14px; color:${COLOR_SLATE};">
      Revisamos tu ticket de compra en tienda y quedó registrado en Club 57.
    </p>

    ${destacado("Puntos sumados", puntosTexto(data.puntos ?? 0), `Ticket ${data.folio}`)}

    ${subtitulo("Tu ticket")}
    ${datosTicket}

    ${subtitulo("¿Cuándo puedo usarlos?", 24)}
    <p style="margin:0; font-size:14px; color:${COLOR_BLACK};">
      ${
        data.disponibleEl
          ? `Estarán <strong>disponibles para canjear a partir del ${escapeHtml(diaLargo(data.disponibleEl))}</strong>.`
          : "Quedan pendientes unos días y después pasan a disponibles para canjear."
      }
      Guarda tu ticket por si necesitas aclarar algo.
    </p>

    ${ayuda("Si tienes alguna duda,")}
    ${botonCuenta("Ver mis puntos")}
  `
    : `
    <h1 style="margin:0 0 4px; font-size:18px; color:${COLOR_BLACK};">${nombre}, revisa tu ticket ${data.folio}</h1>
    <p style="margin:0 0 16px; font-size:14px; color:${COLOR_SLATE};">
      No pudimos sumar los puntos de este ticket.
    </p>

    ${destacado("Motivo", data.motivo ?? "Los datos no coinciden con la venta.", undefined, 16)}

    ${subtitulo("Lo que registraste")}
    ${datosTicket}

    ${subtitulo("Qué puedes hacer", 24)}
    <p style="margin:0; font-size:14px; color:${COLOR_BLACK};">
      Compara el folio, la fecha y el total con tu ticket impreso y vuelve a registrarlo desde tu cuenta, en
      «Compras en tienda». Si tu compra salió a tu nombre de cliente, pide en caja que liguen tu cuenta y tus compras
      sumarán solas.
    </p>

    ${ayuda("Si crees que es un error,")}
    ${botonCuenta("Registrar de nuevo", "/cuenta?tab=tienda")}
  `;
  return {
    subject: data.aprobado
      ? `Club 57: tu ticket ${data.folio} sumó ${(data.puntos ?? 0).toLocaleString("es-MX")} puntos`
      : `Club 57: revisa tu ticket ${data.folio}`,
    html: renderEmailLayout(body),
  };
}
