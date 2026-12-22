// Correos de Club 57 Empresarial — funciones puras (arman {subject, html},
// no envían nada), con la misma envoltura de marca que el resto de los
// correos (renderEmailLayout).
import { STORE_WHATSAPP_PHONE } from "@/lib/store-info";
import { ultimoDiaPlazo } from "@/lib/club57/empresas/pedidos";
import { NO_ENCUENTRAS_TEXTO, NO_ENCUENTRAS_TITULO, noEncuentrasWhatsAppUrl } from "@/lib/whatsapp/noEncuentras";
import { COLOR_BLACK, COLOR_GRAY, COLOR_ORANGE, COLOR_SLATE, escapeHtml, renderEmailLayout } from "./orderEmails";

export interface SolicitudEmpresaEmailData {
  nombreComercial: string;
  razonSocial: string;
  rfc: string | null;
  numEmpleados: number | null;
  responsableNombre: string;
  responsableCorreo: string;
  responsableTelefono: string | null;
}

function fila(label: string, value: string | null | number) {
  return `
      <tr>
        <td style="padding:3px 0; font-size:14px; color:${COLOR_SLATE};">${escapeHtml(label)}</td>
        <td style="padding:3px 0; font-size:14px; color:${COLOR_BLACK}; text-align:right; font-weight:bold;">${escapeHtml(String(value ?? "—"))}</td>
      </tr>`;
}

/** Aviso interno: llegó una solicitud de afiliación desde el sitio. */
export function buildSolicitudEmpresaInternaEmail(data: SolicitudEmpresaEmailData): { subject: string; html: string } {
  const body = `
    <h1 style="margin:0 0 16px; font-size:18px; color:${COLOR_BLACK};">Nueva solicitud de Club 57 Empresarial</h1>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:16px;">
      ${fila("Empresa", data.nombreComercial)}
      ${fila("Razón social", data.razonSocial)}
      ${fila("RFC", data.rfc)}
      ${fila("Empleados (aprox.)", data.numEmpleados)}
      ${fila("Responsable", data.responsableNombre)}
      ${fila("Correo", data.responsableCorreo)}
      ${fila("Teléfono", data.responsableTelefono)}
    </table>
    <p style="margin:0; font-size:14px; color:${COLOR_BLACK};">
      Revísala y define su convenio en <strong>Admin → Club 57 → Empresas</strong>.
    </p>
  `;
  return {
    subject: `Solicitud Club 57 Empresarial: ${data.nombreComercial}`,
    html: renderEmailLayout(body),
  };
}

/** Confirmación a la empresa: su solicitud está en revisión. */
export function buildSolicitudEmpresaRecibidaEmail(data: SolicitudEmpresaEmailData): { subject: string; html: string } {
  const firstName = data.responsableNombre.split(" ")[0] || data.responsableNombre;
  const body = `
    <h1 style="margin:0 0 4px; font-size:18px; color:${COLOR_BLACK};">Hola, ${escapeHtml(firstName)}</h1>
    <p style="margin:0 0 16px; font-size:14px; color:${COLOR_SLATE};">
      Recibimos la solicitud de <strong>${escapeHtml(data.nombreComercial)}</strong> para unirse a Club 57 Empresarial.
    </p>
    <div style="margin:0 0 20px; padding:14px 16px; background-color:${COLOR_GRAY}; border-radius:8px; border-left:4px solid ${COLOR_ORANGE};">
      <p style="margin:0; font-size:14px; color:${COLOR_BLACK};">
        Nuestro equipo la revisará y se pondrá en contacto contigo para acordar las condiciones del convenio.
        Cuando quede activa, recibirás el código de tu empresa y tu acceso al portal.
      </p>
    </div>
    <p style="margin:0; font-size:14px; color:${COLOR_BLACK};">
      ¿Dudas? Escríbenos por
      <a href="https://wa.me/${STORE_WHATSAPP_PHONE}" style="color:${COLOR_BLACK}; font-weight:bold;">WhatsApp</a>.
    </p>
  `;
  return {
    subject: "Club 57 Empresarial: recibimos tu solicitud",
    html: renderEmailLayout(body),
  };
}

function boton(href: string, texto: string) {
  return `
    <p style="margin:20px 0;">
      <a href="${escapeHtml(href)}" style="display:inline-block; padding:12px 22px; background-color:${COLOR_ORANGE}; color:${COLOR_BLACK}; font-weight:bold; font-size:14px; text-decoration:none; border-radius:8px;">${escapeHtml(texto)}</a>
    </p>`;
}

/** Acceso del responsable al Portal Empresa (enlace para crear su contraseña). */
export function buildAccesoResponsableEmail(data: {
  responsableNombre: string;
  empresa: string;
  codigo: string | null;
  enlace: string;
}): { subject: string; html: string } {
  const firstName = data.responsableNombre.split(" ")[0] || data.responsableNombre;
  const codigo = data.codigo
    ? `<div style="margin:0 0 16px; padding:14px 16px; background-color:${COLOR_GRAY}; border-radius:8px; border-left:4px solid ${COLOR_ORANGE};">
        <p style="margin:0; font-size:12px; font-weight:bold; text-transform:uppercase; letter-spacing:0.5px; color:${COLOR_SLATE};">Código de tu empresa</p>
        <p style="margin:6px 0 0; font-size:20px; font-weight:bold; letter-spacing:1px; color:${COLOR_BLACK};">${escapeHtml(data.codigo)}</p>
        <p style="margin:6px 0 0; font-size:13px; color:${COLOR_SLATE};">Compártelo con tus colaboradores para que se registren en Club 57.</p>
      </div>`
    : "";
  const body = `
    <h1 style="margin:0 0 4px; font-size:18px; color:${COLOR_BLACK};">Bienvenido a Club 57 Empresarial, ${escapeHtml(firstName)}</h1>
    <p style="margin:0 0 16px; font-size:14px; color:${COLOR_SLATE};">
      <strong>${escapeHtml(data.empresa)}</strong> ya forma parte del programa. Desde el Portal Empresa apruebas a tus
      colaboradores, defines su línea de crédito y configuras tu nómina.
    </p>
    ${codigo}
    <p style="margin:0; font-size:14px; color:${COLOR_BLACK};">Crea tu contraseña para entrar al portal:</p>
    ${boton(data.enlace, "Crear mi contraseña")}
    <p style="margin:0; font-size:12px; color:${COLOR_SLATE};">
      El enlace vence en unas horas. Si expira, entra a ferreteria57.com/cuenta y usa «¿Olvidaste tu contraseña?» con este correo.
    </p>
  `;
  return { subject: `Tu acceso al Portal Empresa de Club 57 · ${data.empresa}`, html: renderEmailLayout(body) };
}

/** Aviso al responsable: un colaborador pidió vincularse. */
export function buildSolicitudEmpleadoEmail(data: {
  responsableNombre: string;
  empresa: string;
  empleadoNombre: string;
  empleadoCorreo: string;
  numeroEmpleado: string | null;
  portalUrl: string;
}): { subject: string; html: string } {
  const firstName = data.responsableNombre.split(" ")[0] || data.responsableNombre;
  const body = `
    <h1 style="margin:0 0 4px; font-size:18px; color:${COLOR_BLACK};">Hola, ${escapeHtml(firstName)}</h1>
    <p style="margin:0 0 16px; font-size:14px; color:${COLOR_SLATE};">
      Un colaborador pidió vincularse a <strong>${escapeHtml(data.empresa)}</strong> en Club 57 Empresarial.
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:8px;">
      ${fila("Nombre", data.empleadoNombre)}
      ${fila("Correo", data.empleadoCorreo)}
      ${fila("Número de empleado", data.numeroEmpleado)}
    </table>
    <p style="margin:0; font-size:14px; color:${COLOR_BLACK};">Apruébalo y define su línea de crédito, o rechaza la solicitud:</p>
    ${boton(data.portalUrl, "Revisar en el Portal Empresa")}
  `;
  return { subject: `Club 57 Empresarial: ${data.empleadoNombre} pidió vincularse`, html: renderEmailLayout(body) };
}

const pesos = (n: number) => `$${n.toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MXN`;

/** Al empleado: su empresa aprobó, rechazó o dio de baja su vínculo. */
export function buildVinculoResueltoEmail(data: {
  empleadoNombre: string;
  empresa: string;
  estado: "activo" | "rechazado" | "baja";
  motivo: string | null;
  lineaCredito: number | null;
  cuentaUrl: string;
}): { subject: string; html: string } {
  const firstName = data.empleadoNombre.split(" ")[0] || data.empleadoNombre;
  const empresa = escapeHtml(data.empresa);
  const textos = {
    activo: {
      subject: `Ya puedes comprar con cargo a ${data.empresa}`,
      cuerpo: `${empresa} aprobó tu registro en Club 57 Empresarial.`,
    },
    rechazado: {
      subject: `Club 57 Empresarial: tu solicitud con ${data.empresa}`,
      cuerpo: `${empresa} no aprobó tu solicitud para Club 57 Empresarial.`,
    },
    baja: {
      subject: `Club 57 Empresarial: cambio en tu vínculo con ${data.empresa}`,
      cuerpo: `${empresa} terminó tu vínculo con Club 57 Empresarial. Tu cuenta de Club 57 sigue activa con todos sus beneficios.`,
    },
  }[data.estado];
  const linea =
    data.estado === "activo" && data.lineaCredito !== null
      ? `<div style="margin:0 0 16px; padding:14px 16px; background-color:${COLOR_GRAY}; border-radius:8px; border-left:4px solid ${COLOR_ORANGE};">
        <p style="margin:0; font-size:12px; font-weight:bold; text-transform:uppercase; letter-spacing:0.5px; color:${COLOR_SLATE};">Tu línea de crédito</p>
        <p style="margin:6px 0 0; font-size:18px; font-weight:bold; color:${COLOR_BLACK};">${pesos(data.lineaCredito)}</p>
        <p style="margin:6px 0 0; font-size:13px; color:${COLOR_SLATE};">Se renueva conforme tu empresa te descuenta vía nómina.</p>
      </div>`
      : "";
  const motivo =
    data.motivo && data.estado !== "activo"
      ? `<p style="margin:0 0 16px; font-size:14px; color:${COLOR_BLACK};"><strong>Motivo:</strong> ${escapeHtml(data.motivo)}</p>`
      : "";
  // Bienvenida: cómo comprar y el aviso de WhatsApp para lo que no esté en la tienda.
  const bienvenida =
    data.estado === "activo"
      ? `<p style="margin:0 0 12px; font-size:14px; color:${COLOR_BLACK};">
        Al pagar en la tienda en línea, elige <strong>«Cargo a mi empresa»</strong>. Tu empresa autoriza el pedido y te lo descuenta vía nómina.
      </p>
      <p style="margin:0 0 16px; font-size:14px; color:${COLOR_BLACK};">
        <strong>${escapeHtml(NO_ENCUENTRAS_TITULO)}</strong> ${escapeHtml(NO_ENCUENTRAS_TEXTO)}
        <a href="${escapeHtml(noEncuentrasWhatsAppUrl({ empresa: data.empresa }))}" style="color:${COLOR_BLACK}; font-weight:bold;">Escríbenos por WhatsApp</a>.
      </p>`
      : "";
  const body = `
    <h1 style="margin:0 0 4px; font-size:18px; color:${COLOR_BLACK};">Hola, ${escapeHtml(firstName)}</h1>
    <p style="margin:0 0 16px; font-size:14px; color:${COLOR_SLATE};">${textos.cuerpo}</p>
    ${linea}
    ${bienvenida}
    ${motivo}
    ${boton(data.cuentaUrl, "Ver mi cuenta")}
  `;
  return { subject: textos.subject, html: renderEmailLayout(body) };
}

// ---------------------------------------------------------------------
// Etapa 3 · Pedidos con cargo a la empresa
// ---------------------------------------------------------------------

export interface PedidoEmpresaEmailItem {
  productName: string;
  variantLabel: string | null;
  quantity: number;
  unitPrice: number;
}

const fechaLimite = ultimoDiaPlazo;

function tablaProductos(items: PedidoEmpresaEmailItem[], total: number, etiquetaTotal: string) {
  const rows = items
    .map(
      (item) => `
        <tr>
          <td style="padding:6px 0; border-bottom:1px solid ${COLOR_GRAY}; font-size:14px; color:${COLOR_BLACK};">
            ${item.quantity}× ${escapeHtml(item.productName)}${item.variantLabel && item.variantLabel !== "Único" ? ` (${escapeHtml(item.variantLabel)})` : ""}
          </td>
          <td style="padding:6px 0; border-bottom:1px solid ${COLOR_GRAY}; font-size:14px; color:${COLOR_BLACK}; text-align:right; white-space:nowrap;">${pesos(item.unitPrice * item.quantity)}</td>
        </tr>`
    )
    .join("");
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}
      <tr>
        <td style="padding:10px 0 0; font-size:15px; font-weight:bold; color:${COLOR_BLACK};">${escapeHtml(etiquetaTotal)}</td>
        <td style="padding:10px 0 0; font-size:15px; font-weight:bold; color:${COLOR_BLACK}; text-align:right; white-space:nowrap;">${pesos(total)}</td>
      </tr>
    </table>`;
}

function aviso(titulo: string, texto: string) {
  return `
    <div style="margin:0 0 16px; padding:14px 16px; background-color:${COLOR_GRAY}; border-radius:8px; border-left:4px solid ${COLOR_ORANGE};">
      <p style="margin:0; font-size:12px; font-weight:bold; text-transform:uppercase; letter-spacing:0.5px; color:${COLOR_SLATE};">${escapeHtml(titulo)}</p>
      <p style="margin:6px 0 0; font-size:15px; font-weight:bold; color:${COLOR_BLACK};">${escapeHtml(texto)}</p>
    </div>`;
}

/** Al empleado: recibimos tu pedido con cargo a tu empresa; falta que lo autorice. */
export function buildPedidoEmpresaRecibidoEmail(data: {
  empleadoNombre: string;
  empresa: string;
  orderNumber: string;
  items: PedidoEmpresaEmailItem[];
  total: number;
  venceAt: string;
  cuentaUrl: string;
}): { subject: string; html: string } {
  const firstName = data.empleadoNombre.split(" ")[0] || data.empleadoNombre;
  const body = `
    <h1 style="margin:0 0 4px; font-size:18px; color:${COLOR_BLACK};">Recibimos tu pedido, ${escapeHtml(firstName)}</h1>
    <p style="margin:0 0 16px; font-size:14px; color:${COLOR_SLATE};">
      Tu pedido <strong>${escapeHtml(data.orderNumber)}</strong> va con cargo a <strong>${escapeHtml(data.empresa)}</strong>.
      En cuanto lo autorice, lo preparamos y te avisamos.
    </p>
    ${aviso("En espera de autorización", `Tu empresa tiene hasta el ${fechaLimite(data.venceAt)} para autorizarlo.`)}
    ${tablaProductos(data.items, data.total, `Total con cargo a ${data.empresa}`)}
    <p style="margin:16px 0 0; font-size:13px; color:${COLOR_SLATE};">
      Mientras siga en espera puedes cancelarlo desde tu cuenta. Si no se autoriza a tiempo, se cancela solo y el producto regresa al inventario.
    </p>
    ${boton(data.cuentaUrl, "Ver mi pedido")}
  `;
  return { subject: `Recibimos tu pedido ${data.orderNumber}: falta la autorización de tu empresa`, html: renderEmailLayout(body) };
}

/** Al responsable: un colaborador hizo un pedido con cargo a la empresa. */
export function buildPedidoPorAutorizarEmail(data: {
  responsableNombre: string;
  empresa: string;
  empleadoNombre: string;
  numeroEmpleado: string | null;
  orderNumber: string;
  items: PedidoEmpresaEmailItem[];
  total: number;
  venceAt: string;
  portalUrl: string;
}): { subject: string; html: string } {
  const firstName = data.responsableNombre.split(" ")[0] || data.responsableNombre;
  const body = `
    <h1 style="margin:0 0 4px; font-size:18px; color:${COLOR_BLACK};">Hola, ${escapeHtml(firstName)}</h1>
    <p style="margin:0 0 16px; font-size:14px; color:${COLOR_SLATE};">
      <strong>${escapeHtml(data.empleadoNombre)}</strong>${data.numeroEmpleado ? ` (núm. ${escapeHtml(data.numeroEmpleado)})` : ""}
      hizo un pedido con cargo a ${escapeHtml(data.empresa)}.
    </p>
    ${aviso(`Pedido ${data.orderNumber}`, `Autorízalo o recházalo a más tardar el ${fechaLimite(data.venceAt)}.`)}
    ${tablaProductos(data.items, data.total, "Total")}
    ${boton(data.portalUrl, "Revisar en el Portal Empresa")}
    <p style="margin:0; font-size:12px; color:${COLOR_SLATE};">Si vence el plazo sin respuesta, el pedido se cancela solo.</p>
  `;
  return { subject: `Pedido por autorizar: ${data.empleadoNombre} · ${pesos(data.total)}`, html: renderEmailLayout(body) };
}

/** Al responsable: recordatorio diario de pedidos en espera y, si hubo, los que vencieron. */
export function buildPedidosEmpresaResumenEmail(data: {
  responsableNombre: string;
  empresa: string;
  pendientes: { orderNumber: string; empleadoNombre: string; total: number; venceAt: string }[];
  vencidos: { orderNumber: string; empleadoNombre: string; total: number }[];
  portalUrl: string;
}): { subject: string; html: string } {
  const firstName = data.responsableNombre.split(" ")[0] || data.responsableNombre;
  const lista = (rows: string[]) =>
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:16px;">${rows.join("")}</table>`;
  const pendientes = data.pendientes.length
    ? `<p style="margin:0 0 8px; font-size:14px; color:${COLOR_BLACK};">
         Tienes <strong>${data.pendientes.length} ${data.pendientes.length === 1 ? "pedido" : "pedidos"}</strong> en espera de tu autorización:
       </p>
       ${lista(
         data.pendientes.map(
           (p) => `
          <tr>
            <td style="padding:6px 0; border-bottom:1px solid ${COLOR_GRAY}; font-size:14px; color:${COLOR_BLACK};">
              ${escapeHtml(p.empleadoNombre)} · ${escapeHtml(p.orderNumber)}
              <span style="display:block; font-size:12px; color:${COLOR_SLATE};">Vence el ${escapeHtml(fechaLimite(p.venceAt))}</span>
            </td>
            <td style="padding:6px 0; border-bottom:1px solid ${COLOR_GRAY}; font-size:14px; color:${COLOR_BLACK}; text-align:right; white-space:nowrap;">${pesos(p.total)}</td>
          </tr>`
         )
       )}`
    : "";
  const vencidos = data.vencidos.length
    ? `<p style="margin:0 0 8px; font-size:14px; color:${COLOR_BLACK};">
         ${data.vencidos.length === 1 ? "Este pedido se canceló" : "Estos pedidos se cancelaron"} porque venció el plazo para autorizar:
       </p>
       ${lista(
         data.vencidos.map(
           (p) => `
          <tr>
            <td style="padding:6px 0; border-bottom:1px solid ${COLOR_GRAY}; font-size:14px; color:${COLOR_BLACK};">${escapeHtml(p.empleadoNombre)} · ${escapeHtml(p.orderNumber)}</td>
            <td style="padding:6px 0; border-bottom:1px solid ${COLOR_GRAY}; font-size:14px; color:${COLOR_SLATE}; text-align:right; white-space:nowrap;">${pesos(p.total)}</td>
          </tr>`
         )
       )}`
    : "";
  const body = `
    <h1 style="margin:0 0 16px; font-size:18px; color:${COLOR_BLACK};">Hola, ${escapeHtml(firstName)}</h1>
    ${pendientes}
    ${vencidos}
    ${data.pendientes.length ? boton(data.portalUrl, "Autorizar pedidos") : boton(data.portalUrl, "Ir al Portal Empresa")}
  `;
  const subject = data.pendientes.length
    ? `Recordatorio: ${data.pendientes.length} ${data.pendientes.length === 1 ? "pedido espera" : "pedidos esperan"} tu autorización · ${data.empresa}`
    : `Club 57 Empresarial: pedidos cancelados por vencimiento · ${data.empresa}`;
  return { subject, html: renderEmailLayout(body) };
}

export type PedidoEmpresaCancelacion = "rechazado" | "vencido" | "baja_empleado" | "baja_empresa" | "cancelado_tienda";

/** Al empleado: su pedido con cargo a la empresa se canceló. */
export function buildPedidoEmpresaCanceladoEmail(data: {
  empleadoNombre: string;
  empresa: string;
  orderNumber: string;
  resolucion: PedidoEmpresaCancelacion;
  motivo: string | null;
  cuentaUrl: string;
}): { subject: string; html: string } {
  const firstName = data.empleadoNombre.split(" ")[0] || data.empleadoNombre;
  const empresa = escapeHtml(data.empresa);
  const cuerpo = {
    rechazado: `${empresa} no autorizó tu pedido.`,
    vencido: `${empresa} no autorizó tu pedido a tiempo, así que se canceló.`,
    baja_empleado: `Tu pedido se canceló porque ya no participas en Club 57 Empresarial con ${empresa}.`,
    baja_empresa: `Tu pedido se canceló porque ${empresa} dejó Club 57 Empresarial.`,
    cancelado_tienda: "Ferretería 57 canceló tu pedido. Si tienes dudas, escríbenos por WhatsApp.",
  }[data.resolucion];
  const motivo =
    data.motivo && data.resolucion === "rechazado"
      ? `<p style="margin:0 0 16px; font-size:14px; color:${COLOR_BLACK};"><strong>Motivo:</strong> ${escapeHtml(data.motivo)}</p>`
      : "";
  const body = `
    <h1 style="margin:0 0 4px; font-size:18px; color:${COLOR_BLACK};">Hola, ${escapeHtml(firstName)}</h1>
    <p style="margin:0 0 16px; font-size:14px; color:${COLOR_SLATE};">${cuerpo}</p>
    ${aviso(`Pedido ${data.orderNumber}`, "Cancelado. No se hizo ningún cargo y tu crédito disponible ya se ajustó.")}
    ${motivo}
    <p style="margin:0 0 4px; font-size:14px; color:${COLOR_BLACK};">
      Si todavía lo necesitas, puedes pagarlo con tarjeta en la tienda en línea o escribirnos por
      <a href="https://wa.me/${STORE_WHATSAPP_PHONE}" style="color:${COLOR_BLACK}; font-weight:bold;">WhatsApp</a>.
    </p>
    ${boton(data.cuentaUrl, "Ver mi cuenta")}
  `;
  return { subject: `Tu pedido ${data.orderNumber} se canceló`, html: renderEmailLayout(body) };
}

// ---------------------------------------------------------------------
// Etapa 4 · Nómina
// ---------------------------------------------------------------------

/** Al responsable: se acerca una nómina con descuentos de Club 57 Empresarial. */
export function buildNominaPorAplicarEmail(data: {
  responsableNombre: string;
  empresa: string;
  fechaLabel: string;
  empleados: number;
  total: number;
  portalUrl: string;
  excelUrl: string;
}): { subject: string; html: string } {
  const firstName = data.responsableNombre.split(" ")[0] || data.responsableNombre;
  const body = `
    <h1 style="margin:0 0 4px; font-size:18px; color:${COLOR_BLACK};">Hola, ${escapeHtml(firstName)}</h1>
    <p style="margin:0 0 16px; font-size:14px; color:${COLOR_SLATE};">
      Estos son los descuentos de Club 57 Empresarial para la nómina del <strong>${escapeHtml(data.fechaLabel)}</strong>.
    </p>
    ${aviso(
      `${data.empleados} ${data.empleados === 1 ? "colaborador" : "colaboradores"}`,
      `${pesos(data.total)} a descontar`
    )}
    <p style="margin:0 0 4px; font-size:14px; color:${COLOR_BLACK};">
      Descarga el Excel para cargarlo a tu sistema de nómina. Después de pagar, confirma en el portal lo que se descontó
      (puedes marcar excepciones); así se libera el crédito de tus colaboradores.
    </p>
    ${boton(data.excelUrl, "Descargar Excel")}
    <p style="margin:0; font-size:13px; color:${COLOR_SLATE};">
      Si no la confirmas en 3 días hábiles después de la fecha de pago, se toma como aplicada completa.
      <a href="${escapeHtml(data.portalUrl)}" style="color:${COLOR_BLACK}; font-weight:bold;">Ir al Portal Empresa</a>
    </p>
  `;
  return { subject: `Descuentos para tu nómina del ${data.fechaLabel} · ${data.empresa}`, html: renderEmailLayout(body) };
}

// ---------------------------------------------------------------------
// Etapa 5 · Corte mensual
// ---------------------------------------------------------------------

/** Corte cerrado: estado de cuenta listo (al responsable o a Ferretería 57). */
export function buildCorteCerradoEmail(data: {
  destino: "empresa" | "interno";
  responsableNombre: string;
  empresa: string;
  periodo: string;
  total: number;
  pedidos: number;
  /** Días naturales para pagar desde que llega la factura (convenio). */
  plazoDias: number | null;
  url: string;
}): { subject: string; html: string } {
  const firstName = data.responsableNombre.split(" ")[0] || data.responsableNombre;
  const plazo = data.plazoDias === null ? null : `${data.plazoDias} ${data.plazoDias === 1 ? "día natural" : "días naturales"}`;
  const body =
    data.destino === "empresa"
      ? `
    <h1 style="margin:0 0 4px; font-size:18px; color:${COLOR_BLACK};">Hola, ${escapeHtml(firstName)}</h1>
    <p style="margin:0 0 16px; font-size:14px; color:${COLOR_SLATE};">
      Ya está listo el estado de cuenta de Club 57 Empresarial de <strong>${escapeHtml(data.empresa)}</strong> del periodo ${escapeHtml(data.periodo)}.
    </p>
    ${aviso(`${data.pedidos} ${data.pedidos === 1 ? "pedido" : "pedidos"}`, `Total del corte: ${pesos(data.total)}`)}
    <p style="margin:0 0 4px; font-size:14px; color:${COLOR_BLACK};">
      Descarga el PDF y los Excel desde tu portal. En breve te enviamos la factura${
        plazo ? `: desde que la recibes tienes <strong>${escapeHtml(plazo)}</strong> para pagarla, fines de semana incluidos` : ""
      }.
    </p>
    ${boton(data.url, "Ver estado de cuenta")}
    <p style="margin:0; font-size:12px; color:${COLOR_SLATE};">Si el pago no se registra a tiempo, las compras con cargo a tu empresa se pausan hasta recibirlo.</p>`
      : `
    <h1 style="margin:0 0 16px; font-size:18px; color:${COLOR_BLACK};">Corte cerrado · ${escapeHtml(data.empresa)}</h1>
    ${aviso(`Periodo ${data.periodo}`, `${pesos(data.total)} · ${data.pedidos} ${data.pedidos === 1 ? "pedido" : "pedidos"}`)}
    <p style="margin:0 0 4px; font-size:14px; color:${COLOR_BLACK};">
      Emite la factura hoy y regístrala en el panel: al registrarla se envía a la empresa y su plazo de pago${plazo ? ` (${escapeHtml(plazo)})` : ""} corre desde ese día.
    </p>
    ${boton(data.url, "Registrar factura")}`;
  return {
    subject:
      data.destino === "empresa"
        ? `Tu estado de cuenta de Club 57 Empresarial está listo (${data.periodo})`
        : `Corte cerrado: ${data.empresa} · ${pesos(data.total)} · registrar factura`,
    html: renderEmailLayout(body),
  };
}

/** Factura o pago registrados (al responsable). */
export function buildCorteMovimientoEmail(data: {
  tipo: "factura" | "pago";
  responsableNombre: string;
  empresa: string;
  periodo: string;
  folio: string | null;
  monto: number;
  fechaLimite: string | null;
  /** Días naturales del plazo de pago (convenio). */
  plazoDias?: number | null;
  reactivada: boolean;
  url: string;
}): { subject: string; html: string } {
  const firstName = data.responsableNombre.split(" ")[0] || data.responsableNombre;
  const body =
    data.tipo === "factura"
      ? `
    <h1 style="margin:0 0 4px; font-size:18px; color:${COLOR_BLACK};">Hola, ${escapeHtml(firstName)}</h1>
    <p style="margin:0 0 16px; font-size:14px; color:${COLOR_SLATE};">
      Registramos la factura del corte ${escapeHtml(data.periodo)} de Club 57 Empresarial de ${escapeHtml(data.empresa)}.
    </p>
    ${aviso(`Factura ${data.folio ?? ""}`, `${pesos(data.monto)}${data.fechaLimite ? ` · paga a más tardar el ${data.fechaLimite}` : ""}`)}
    <p style="margin:0 0 4px; font-size:14px; color:${COLOR_BLACK};">
      ${data.plazoDias !== null && data.plazoDias !== undefined ? `Tienes ${data.plazoDias} ${data.plazoDias === 1 ? "día natural" : "días naturales"} para pagarla, fines de semana incluidos. ` : ""}Puedes descargarla desde tu portal, donde también ves cuántos días te quedan.
    </p>
    ${boton(data.url, "Ver estados de cuenta")}
    <p style="margin:0; font-size:12px; color:${COLOR_SLATE};">Si el pago no se registra a tiempo, las compras con cargo a tu empresa se pausan hasta recibirlo.</p>`
      : `
    <h1 style="margin:0 0 4px; font-size:18px; color:${COLOR_BLACK};">¡Gracias, ${escapeHtml(firstName)}!</h1>
    <p style="margin:0 0 16px; font-size:14px; color:${COLOR_SLATE};">
      Registramos el pago del corte ${escapeHtml(data.periodo)} de ${escapeHtml(data.empresa)}.
    </p>
    ${aviso("Pago recibido", pesos(data.monto))}
    <p style="margin:0 0 4px; font-size:14px; color:${COLOR_BLACK};">
      ${data.reactivada ? "Las compras con cargo a tu empresa ya están activas de nuevo. " : ""}Los puntos Club 57 de las compras de este corte ya están disponibles para tu empresa: úsalos en la sección Puntos de tu portal.
    </p>
    ${boton(data.url, "Ver estados de cuenta")}`;
  return {
    subject:
      data.tipo === "factura"
        ? `Factura ${data.folio ?? ""} de tu corte ${data.periodo} · Club 57 Empresarial`
        : `Pago registrado · corte ${data.periodo} · Club 57 Empresarial`,
    html: renderEmailLayout(body),
  };
}

/**
 * Cambio de estado de la empresa (al responsable o a un colaborador):
 * suspendida (por pago vencido o por Ferretería 57), reactivada o baja.
 */
export function buildEmpresaSuspensionEmail(data: {
  tipo: "suspendida" | "reactivada" | "baja";
  destino: "responsable" | "empleado";
  nombre: string;
  empresa: string;
  /** Periodo del corte vencido (suspensión por pago). */
  periodo: string | null;
  /** Motivo capturado por Ferretería 57 (suspensión o baja desde el panel). */
  motivo?: string | null;
  url: string;
}): { subject: string; html: string } {
  const firstName = data.nombre.split(" ")[0] || data.nombre;
  const empresa = escapeHtml(data.empresa);
  const porPago = data.tipo === "suspendida" && Boolean(data.periodo);
  let texto: string;
  if (data.tipo === "suspendida") {
    texto =
      data.destino === "responsable"
        ? porPago
          ? `Venció el plazo de pago del corte ${escapeHtml(data.periodo ?? "")} y no tenemos registrado el pago. Pausamos las compras con cargo a ${empresa} hasta recibirlo. Si ya pagaste, escríbenos con el comprobante.`
          : `Pausamos por el momento las compras con cargo a ${empresa} en Club 57 Empresarial.`
        : `Las compras con cargo a ${empresa} están pausadas por el momento. Puedes seguir comprando con tarjeta y conservas tus puntos Club 57.`;
  } else if (data.tipo === "reactivada") {
    texto = `Las compras con cargo a ${empresa} ya están activas de nuevo.`;
  } else {
    texto =
      data.destino === "responsable"
        ? `${empresa} terminó su participación en Club 57 Empresarial. Los pedidos en espera de autorización se cancelaron; lo ya autorizado se cobra en su corte.`
        : `${empresa} dejó Club 57 Empresarial, así que ya no podrás elegir «Cargo a mi empresa». Tu cuenta de Club 57 sigue activa con tus puntos y beneficios.`;
  }
  const motivo =
    data.motivo && data.destino === "responsable" && !porPago && data.tipo !== "reactivada"
      ? `<p style="margin:0 0 16px; font-size:14px; color:${COLOR_BLACK};"><strong>Motivo:</strong> ${escapeHtml(data.motivo)}</p>`
      : "";
  const body = `
    <h1 style="margin:0 0 4px; font-size:18px; color:${COLOR_BLACK};">Hola, ${escapeHtml(firstName)}</h1>
    <p style="margin:0 0 16px; font-size:14px; color:${COLOR_SLATE};">${texto}</p>
    ${motivo}
    ${boton(data.url, data.destino === "responsable" && data.tipo !== "baja" ? "Ir al Portal Empresa" : "Ver mi cuenta")}
    <p style="margin:0; font-size:13px; color:${COLOR_SLATE};">
      ¿Dudas? Escríbenos por <a href="https://wa.me/${STORE_WHATSAPP_PHONE}" style="color:${COLOR_BLACK}; font-weight:bold;">WhatsApp</a>.
    </p>`;
  const subject = {
    suspendida: `Compras con cargo a ${data.empresa} en pausa · Club 57 Empresarial`,
    reactivada: `Compras con cargo a ${data.empresa} reactivadas · Club 57 Empresarial`,
    baja: `${data.empresa} dejó Club 57 Empresarial`,
  }[data.tipo];
  return { subject, html: renderEmailLayout(body) };
}

/** Canje de puntos de la empresa: aviso interno a Ferretería 57 y confirmación al responsable. */
export function buildCanjeEmpresaEmail(data: {
  destino: "interno" | "responsable";
  empresa: string;
  responsableNombre: string;
  articulo: string;
  puntos: number;
  url: string;
}): { subject: string; html: string } {
  const firstName = data.responsableNombre.split(" ")[0] || data.responsableNombre;
  const puntos = `${data.puntos.toLocaleString("es-MX")} puntos`;
  const body =
    data.destino === "interno"
      ? `
    <h1 style="margin:0 0 16px; font-size:18px; color:${COLOR_BLACK};">Canje de puntos de una empresa</h1>
    <p style="margin:0 0 16px; font-size:14px; color:${COLOR_SLATE};">
      <strong>${escapeHtml(data.empresa)}</strong> canjeó puntos Club 57 de su empresa. Prepara el artículo para entregarlo
      en tienda y márcalo como entregado en Lealtad → Canjes.
    </p>
    ${aviso(data.articulo, puntos)}
    ${boton(data.url, "Ver canjes")}`
      : `
    <h1 style="margin:0 0 4px; font-size:18px; color:${COLOR_BLACK};">Hola, ${escapeHtml(firstName)}</h1>
    <p style="margin:0 0 16px; font-size:14px; color:${COLOR_SLATE};">
      Registramos el canje de puntos Club 57 de ${escapeHtml(data.empresa)}. Te contactaremos para coordinar la entrega en tienda.
    </p>
    ${aviso(data.articulo, puntos)}
    ${boton(data.url, "Ver puntos de mi empresa")}`;
  return {
    subject:
      data.destino === "interno"
        ? `Canje de puntos: ${data.empresa} · ${data.articulo}`
        : `Canje registrado · ${data.articulo} · Club 57 Empresarial`,
    html: renderEmailLayout(body),
  };
}
