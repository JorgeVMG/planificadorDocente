/**
 * NOTIFICAR — la única puerta para crear avisos
 * -----------------------------------------------------------------------------
 * Diseño: docs/superpowers/specs/2026-11-17-notificaciones-design.md
 *
 *   await notificar({ usuarios, actorId, tipo, importancia, titulo, mensaje, enlace })
 *
 * 1. Saca de la lista al usuario que hizo la acción (actorId) y los vacíos.
 * 2. Guarda una fila por destinatario en `notificaciones`.
 * 3. La anuncia en vivo (canal.js → SSE → campanita de cada pestaña abierta).
 * 4. Si la importancia es 'alta', manda el mail en el momento a quien tenga
 *    el mail activado (preferencias_notificacion.notif_email, que viene en
 *    true; sin fila de preferencias también cuenta como activado). Los avisos
 *    'normal' quedan con enviado = false y los junta el resumen diario
 *    (resumen.service.js).
 *
 * NUNCA tira: si algo falla lo registra en la consola y devuelve lo que
 * alcanzó a crear. Quien la llama (aceptar una solicitud, guardar un examen…)
 * ya hizo su trabajo y no tiene que fallar por un aviso.
 * Los mails salen sin que quien llama los espere (un SMTP lento no demora la
 * respuesta de la API). En los tests, { esperarCorreos: true } los espera.
 */

import { prisma } from "../../config/prisma.js";
import { correoDisponible, enviarCorreo } from "../../utils/correo.js";
import { publicar } from "./canal.js";
import { sinActor, armarCorreoInmediato, IMPORTANCIA } from "./reglas.js";
import { enviarPush } from "./push.service.js";

const sitio = () => (process.env.FRONTEND_URL ?? "http://localhost:3000").replace(/\/+$/, "");

/** Cuántas sin leer tiene un usuario (lo usan la campanita y el canal en vivo). */
export function contarNoLeidas(usuarioId) {
  return prisma.notificaciones.count({ where: { usuario_id: usuarioId, leido: false } });
}

/** Le avisa en vivo a todas las pestañas abiertas de un usuario cuántas tiene sin leer. */
export async function anunciarEnVivo(usuarioId, { titulo = null, enlace = null } = {}) {
  try {
    publicar(usuarioId, { noLeidas: await contarNoLeidas(usuarioId), titulo, enlace });
  } catch (error) {
    console.error("[notificaciones] no se pudo anunciar en vivo:", error.message);
  }
}

/** Manda el mail de cada fila a su usuario (si lo tiene activado) y marca enviado. */
async function enviarCorreosInmediatos(filas, { enviar, forzarCorreo }) {
  if (!forzarCorreo && !correoDisponible()) return;
  const usuarios = await prisma.usuarios.findMany({
    where: { id: { in: filas.map((f) => f.usuario_id) }, activo: true },
    select: { id: true, email: true, preferencias_notificacion: { select: { notif_email: true } } },
  });
  const porId = new Map(usuarios.map((u) => [u.id, u]));

  for (const fila of filas) {
    const usuario = porId.get(fila.usuario_id);
    if (!usuario) continue;
    if (usuario.preferencias_notificacion && !usuario.preferencias_notificacion.notif_email) continue;
    try {
      const correo = armarCorreoInmediato(fila, sitio());
      await enviar({ para: usuario.email, asunto: correo.asunto, texto: correo.texto, html: correo.html });
      await prisma.notificaciones.update({ where: { id: fila.id }, data: { enviado: true } });
    } catch (error) {
      // Queda con enviado = false: un mail que no salió no frena a los demás.
      console.error("[notificaciones] no se pudo mandar el correo:", error.message);
    }
  }
}

/**
 * Crea el aviso para cada destinatario. Devuelve cuántas filas creó.
 * opciones (para tests): enviar (reemplaza a enviarCorreo), esperarCorreos,
 * forzarCorreo (manda aunque el SMTP no esté configurado en el .env).
 */
export async function notificar(
  { usuarios = [], actorId = null, tipo, importancia = IMPORTANCIA.NORMAL, titulo, mensaje = null, enlace = null },
  { enviar = enviarCorreo, esperarCorreos = false, forzarCorreo = false } = {}
) {
  try {
    const destinatarios = sinActor(usuarios, actorId);
    if (destinatarios.length === 0) return 0;

    const datos = { tipo, importancia, titulo: String(titulo).slice(0, 150), mensaje, enlace };
    // Un create por destinatario (así se conoce el id de cada fila para
    // marcarla enviada; MariaDB no soporta createManyAndReturn), pero todos en
    // una sola transacción: un viaje a la base aunque sean muchos docentes.
    const filas = await prisma.$transaction(
      destinatarios.map((usuario_id) => prisma.notificaciones.create({ data: { usuario_id, ...datos } }))
    );

    await Promise.all(destinatarios.map((u) => anunciarEnVivo(u, { titulo: datos.titulo, enlace })));

    // Push es una copia móvil del aviso guardado. Sale en segundo plano para
    // que una demora del proveedor nunca retarde la operación principal.
    void enviarPush(filas);

    if (importancia === IMPORTANCIA.ALTA) {
      const correos = enviarCorreosInmediatos(filas, { enviar, forzarCorreo }).catch((error) =>
        console.error("[notificaciones] falló el envío de correos:", error.message)
      );
      if (esperarCorreos) await correos;
    }
    return filas.length;
  } catch (error) {
    console.error("[notificaciones] no se pudo crear el aviso:", error.message);
    return 0;
  }
}
