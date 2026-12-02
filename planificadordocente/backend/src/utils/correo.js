/**
 * ENVÍO DE CORREOS (nodemailer + SMTP)
 * -----------------------------------------------------------------------------
 * Se configura con variables del .env (ver .env.example):
 *   SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, SMTP_FROM
 * Con Gmail: SMTP_HOST=smtp.gmail.com, SMTP_PORT=465, SMTP_SECURE=true y en
 * SMTP_PASS una "contraseña de aplicación" (no la clave normal de la cuenta).
 *
 *
 * Para desarrollo: MAILPIT (https://mailpit.axllent.org), un servidor de correo
 * de prueba que corre en la PC. Atrapa TODO lo que manda el backend, sea cual
 * sea el destinatario, y lo muestra en http://localhost:8025 (también tiene una
 * API REST: GET http://localhost:8025/api/v1/messages). Nada sale a internet.
 *   SMTP_HOST=localhost, SMTP_PORT=1025, SMTP_SECURE=false, sin usuario ni clave.
 * Un servidor local (localhost) es el único caso en que se acepta no tener
 * SMTP_USER/SMTP_PASS: un servidor real siempre pide credenciales.
 *
 * Si falta la configuración, correoDisponible() da false y nadie intenta
 * mandar nada: las notificaciones siguen funcionando dentro de la plataforma.
 */

import nodemailer from "nodemailer";

let transporte = null;

const esServidorLocal = () => ["localhost", "127.0.0.1"].includes((process.env.SMTP_HOST ?? "").trim().toLowerCase());

export function correoDisponible() {
  const { SMTP_HOST, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST) return false;
  if (SMTP_USER && SMTP_PASS) return true;
  return esServidorLocal(); // Mailpit: sin usuario ni clave
}

function obtenerTransporte() {
  if (!transporte) {
    const puerto = Number(process.env.SMTP_PORT ?? 465);
    transporte = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: puerto,
      secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : puerto === 465,
      // Sin usuario (Mailpit) no se manda autenticación.
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
  }
  return transporte;
}

/** Manda un correo. Tira el error de nodemailer si el servidor SMTP lo rechaza. */
export async function enviarCorreo({ para, asunto, texto, html }) {
  if (!correoDisponible()) throw new Error("El envío de correos no está configurado (SMTP_* en .env)");
  return obtenerTransporte().sendMail({
    from: process.env.SMTP_FROM || `"Mi Agenda Docente" <${process.env.SMTP_USER || "no-responder@miagenda.test"}>`,
    to: para,
    subject: asunto,
    text: texto,
    html,
  });
}

/** Para que el HTML de un correo no se rompa (ni se inyecte nada) con lo que escribió un usuario. */
export const escaparHtml = (texto) =>
  String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
