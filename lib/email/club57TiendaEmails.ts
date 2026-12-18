// Correos de Club 57 · Compras en tienda (SICAR). Funciones puras: arman
// {subject, html} con el mismo layout de marca que el resto de los correos
// de Club 57 y no envían nada.
import { SITE_URL } from "@/lib/seo";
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

function botonCuenta(texto: string): string {
  return `
    <p style="margin:24px 0 0;">
      <a href="${SITE_URL}/cuenta" style="display:inline-block; padding:12px 20px; background-color:${COLOR_ORANGE}; color:#FFFFFF; font-weight:bold; font-size:14px; text-decoration:none; border-radius:6px;">
        ${escapeHtml(texto)}
      </a>
    </p>`;
}

export interface ResumenSemanalEmailData {
  nombre: string;
  puntos: number;
  ventas: number;
  inicio: string;
  fin: string;
  diasEspera: number;
}

// Un correo por miembro y por carga, no uno por venta.
export function buildResumenTiendaEmail(data: ResumenSemanalEmailData): { subject: string; html: string } {
  const rango = rangoEnTexto(data.inicio, data.fin);
  const body = `
    <h1 style="margin:0 0 4px; font-size:18px; color:${COLOR_BLACK};">¡Gracias por tu compra, ${escapeHtml(primerNombre(data.nombre))}!</h1>
    <p style="margin:0 0 16px; font-size:14px; color:${COLOR_SLATE};">
      Sumaste puntos de Club 57 por tus compras en tienda ${escapeHtml(rango)}.
    </p>

    <div style="margin:0 0 20px; padding:14px 16px; background-color:${COLOR_GRAY}; border-radius:8px; border-left:4px solid ${COLOR_ORANGE};">
      <p style="margin:0; font-size:12px; font-weight:bold; text-transform:uppercase; letter-spacing:0.5px; color:${COLOR_SLATE};">
        Puntos sumados
      </p>
      <p style="margin:6px 0 0; font-size:22px; font-weight:bold; color:${COLOR_BLACK};">+${data.puntos} pts</p>
      <p style="margin:6px 0 0; font-size:13px; color:${COLOR_SLATE};">
        ${data.ventas} ${data.ventas === 1 ? "compra" : "compras"} en tienda
      </p>
    </div>

    <p style="margin:0; font-size:14px; color:${COLOR_BLACK};">
      Tus puntos quedan pendientes ${data.diasEspera} ${data.diasEspera === 1 ? "día" : "días"} y después pasan a disponibles para canjear.
      En tu cuenta puedes ver el detalle de cada compra.
    </p>
    ${botonCuenta("Ver mis puntos")}
  `;
  return {
    subject: `Club 57: sumaste ${data.puntos} puntos por tus compras en tienda`,
    html: renderEmailLayout(body),
  };
}

export interface TicketResueltoEmailData {
  nombre: string;
  folio: number;
  aprobado: boolean;
  puntos: number | null;
  motivo: string | null;
}

// Aviso de un ticket que se resolvió después de registrarlo (al cargar su
// semana o en la revisión del panel). El resultado inmediato se ve en
// pantalla y no manda correo.
export function buildTicketResueltoEmail(data: TicketResueltoEmailData): { subject: string; html: string } {
  const body = data.aprobado
    ? `
    <h1 style="margin:0 0 4px; font-size:18px; color:${COLOR_BLACK};">Tu ticket ${data.folio} sumó puntos</h1>
    <p style="margin:0 0 16px; font-size:14px; color:${COLOR_SLATE};">
      Revisamos tu ticket de compra en tienda y ya quedó registrado en Club 57.
    </p>
    <div style="margin:0 0 20px; padding:14px 16px; background-color:${COLOR_GRAY}; border-radius:8px; border-left:4px solid ${COLOR_ORANGE};">
      <p style="margin:0; font-size:22px; font-weight:bold; color:${COLOR_BLACK};">+${data.puntos ?? 0} pts</p>
    </div>
    ${botonCuenta("Ver mis puntos")}
  `
    : `
    <h1 style="margin:0 0 4px; font-size:18px; color:${COLOR_BLACK};">No pudimos registrar tu ticket ${data.folio}</h1>
    <p style="margin:0 0 16px; font-size:14px; color:${COLOR_SLATE};">
      ${escapeHtml(data.motivo ?? "Los datos no coinciden con la venta.")}
    </p>
    <p style="margin:0; font-size:14px; color:${COLOR_BLACK};">
      Revisa el folio, la fecha y el total de tu ticket y vuelve a registrarlo desde tu cuenta, o pregunta en tienda.
    </p>
    ${botonCuenta("Ir a mi cuenta")}
  `;
  return {
    subject: data.aprobado
      ? `Club 57: tu ticket ${data.folio} sumó ${data.puntos ?? 0} puntos`
      : `Club 57: revisa tu ticket ${data.folio}`,
    html: renderEmailLayout(body),
  };
}
