"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { sendEmail } from "@/lib/email/sendEmail";
import { buildRedemptionRequestedEmail, buildRedemptionRequestedInternalEmail } from "@/lib/email/club57Emails";
import { getBusinessNotificationRecipients } from "@/lib/email/businessRecipients";

export interface RequestPasswordResetResult {
  error?: string;
}

// Server Action (no llamado directo desde el navegador) para poder leer
// APP_BASE_URL del servidor al armar el redirectTo — mismo criterio que ya
// usa createCheckoutPreference.ts con Mercado Pago. resetPasswordForEmail()
// de Supabase ya está diseñado para no distinguir "correo no registrado" de
// "correo enviado" (nunca revela si una cuenta existe): este Server Action
// no le agrega ninguna lógica que pudiera romper esa protección, solo
// pasa cualquier error real (límite de envíos, config faltante) tal cual.
export async function requestPasswordReset(email: string): Promise<RequestPasswordResetResult> {
  const appBaseUrl = process.env.APP_BASE_URL;
  if (!appBaseUrl) {
    console.error("[requestPasswordReset] falta configurar APP_BASE_URL en el servidor.");
    return { error: "No se pudo procesar tu solicitud. Intenta más tarde." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${appBaseUrl}/cuenta/restablecer-contrasena`,
  });

  if (error) {
    console.error("[requestPasswordReset]", error.message);
    return { error: "No se pudo procesar tu solicitud. Intenta más tarde." };
  }

  return {};
}

export interface RequestRedemptionResult {
  error?: string;
  redemptionId?: string;
}

// Único camino del cliente para pedir un canje — toda la validación real
// (saldo suficiente, stock disponible, descuento atómico) vive en la
// función request_club57_redemption() de la base (ver migración
// 20260924010000), esta Server Action solo llama al RPC y traduce sus
// errcodes a mensajes que ya tienen sentido mostrados tal cual.
export async function requestClub57Redemption(itemId: string): Promise<RequestRedemptionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Inicia sesión para canjear puntos." };

  const { data, error } = await supabase.rpc("request_club57_redemption", { p_item_id: itemId }).single();

  if (error) {
    if (error.code === "F57NS") return { error: "Este artículo ya no tiene stock disponible." };
    if (error.code === "F57PI") return { error: "No tienes puntos suficientes para canjear este artículo." };
    return { error: error.message };
  }

  const redemption = data as { id: string; puntos_usados: number };

  // El canje ya quedó registrado en este punto — un correo que falle
  // nunca debe deshacerlo ni bloquear la respuesta de éxito al cliente
  // (mismo criterio que checkout/actions.ts con sus correos de pedido).
  const [{ data: item }, { data: profile }] = await Promise.all([
    supabase.from("club57_redemption_catalog").select("nombre").eq("id", itemId).maybeSingle(),
    supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
  ]);

  if (item && user.email) {
    const customerName = profile?.full_name?.trim() || "cliente";
    const emailContent = buildRedemptionRequestedEmail({
      customerName,
      itemName: item.nombre,
      pointsUsed: redemption.puntos_usados,
    });
    const internalEmailContent = buildRedemptionRequestedInternalEmail({
      customerName,
      customerEmail: user.email,
      itemName: item.nombre,
      pointsUsed: redemption.puntos_usados,
    });
    const [emailResult, internalEmailResult] = await Promise.all([
      sendEmail({ to: user.email, subject: emailContent.subject, html: emailContent.html }),
      sendEmail({
        to: getBusinessNotificationRecipients(),
        subject: internalEmailContent.subject,
        html: internalEmailContent.html,
      }),
    ]);
    if (emailResult.error) console.error("[requestClub57Redemption] correo de confirmación:", emailResult.error);
    if (internalEmailResult.error) console.error("[requestClub57Redemption] correo interno:", internalEmailResult.error);
  }

  revalidatePath("/cuenta");
  return { redemptionId: redemption.id };
}

export interface RegistrarTicketResult {
  error?: string;
  estado?: "en_revision" | "aprobado" | "rechazado";
  motivo?: string | null;
  puntos?: number | null;
}

// Club 57 › Compras en tienda: el miembro registra el folio, la fecha y el
// total de su ticket. La base valida el plazo (30 días), el límite (10 por
// semana) y, si la semana ya está cargada, lo resuelve en el momento.
export async function registrarTicketTienda(input: { folio: string; fecha: string; total: string }): Promise<RegistrarTicketResult> {
  const folio = input.folio.replace(/\D/g, "");
  const total = Number(input.total.replace(/[$,\s]/g, ""));
  if (!folio || folio.length > 12) return { error: "Escribe el folio tal como aparece en tu ticket." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.fecha)) return { error: "Revisa la fecha de tu ticket." };
  if (!Number.isFinite(total) || total <= 0 || total > 10_000_000) return { error: "Escribe el total de tu ticket." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("club57_sicar_registrar_ticket", {
    p_folio: Number(folio),
    p_fecha: input.fecha,
    p_total: Math.round(total * 100) / 100,
  });
  if (error || !data) {
    // Solo los mensajes escritos para el cliente (raise exception); el resto
    // se queda en el log.
    if (error?.code === "P0001" && error.message) return { error: error.message };
    console.error("[registrarTicketTienda]", error?.message);
    return { error: "No se pudo registrar tu ticket. Intenta de nuevo." };
  }
  revalidatePath("/cuenta");
  const resultado = data as { estado: RegistrarTicketResult["estado"]; motivo: string | null; puntos: number | null };
  return { estado: resultado.estado, motivo: resultado.motivo, puntos: resultado.puntos };
}
