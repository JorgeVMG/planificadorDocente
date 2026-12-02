/**
 * RESUMEN DIARIO POR MAIL DE LAS NOVEDADES MENORES
 * -----------------------------------------------------------------------------
 * Los avisos 'normal' (tema nuevo, aviso en el mural, ausencia recuperada…)
 * aparecen al instante en la campanita, pero por mail se juntan en UN correo
 * por día y por usuario, desde las 18 h de Argentina.
 *
 * Lo llama la pasada horaria de server.js (procesarRecordatorios). Antes de
 * las 18 no hace nada; la primera pasada desde las 18 manda lo pendiente y
 * las demás de ese día ya no (lo que llegue después sale al día siguiente). Cada aviso que
 * entra en un correo queda con enviado = true, así que aunque la pasada corra
 * varias veces (o el servidor se reinicie) nada se manda dos veces.
 * Los recordatorios no entran: tienen su propio correo (recordatorios.service.js).
 */

import { prisma } from "../../config/prisma.js";
import { correoDisponible, enviarCorreo } from "../../utils/correo.js";
import { tocaResumen, diaEnArgentina, armarCorreoResumen, IMPORTANCIA } from "./reglas.js";

const VENTANA_MS = 48 * 60 * 60 * 1000; // no mandar novedades viejas

// Día del último resumen que mandó este proceso: uno solo por día. Si el
// servidor se reinicia a la noche puede salir otro, pero solo con lo nuevo
// (lo ya mandado tiene enviado = true).
let ultimoDia = null;

/** Devuelve cuántos correos mandó. */
export async function enviarResumenDiario({ ahora = new Date(), enviar = enviarCorreo } = {}) {
  if (!correoDisponible() || !tocaResumen(ahora, ultimoDia)) return 0;
  ultimoDia = diaEnArgentina(ahora);

  const pendientes = await prisma.notificaciones.findMany({
    where: {
      importancia: IMPORTANCIA.NORMAL,
      enviado: false,
      tipo: { not: "recordatorio" },
      fecha_creacion: { gte: new Date(ahora.getTime() - VENTANA_MS) },
      usuarios: {
        activo: true,
        // El mail viene activado: sin fila de preferencias también cuenta.
        OR: [{ preferencias_notificacion: { is: null } }, { preferencias_notificacion: { is: { notif_email: true } } }],
      },
    },
    orderBy: [{ usuario_id: "asc" }, { id: "asc" }],
    select: { id: true, usuario_id: true, titulo: true, mensaje: true, enlace: true, usuarios: { select: { email: true } } },
  });

  const porUsuario = new Map();
  for (const n of pendientes) {
    if (!porUsuario.has(n.usuario_id)) porUsuario.set(n.usuario_id, []);
    porUsuario.get(n.usuario_id).push(n);
  }

  const sitio = (process.env.FRONTEND_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  let enviados = 0;
  for (const lista of porUsuario.values()) {
    const { asunto, texto, html } = armarCorreoResumen(lista, sitio);
    try {
      await enviar({ para: lista[0].usuarios.email, asunto, texto, html });
      await prisma.notificaciones.updateMany({ where: { id: { in: lista.map((n) => n.id) } }, data: { enviado: true } });
      enviados += 1;
    } catch (error) {
      // Queda pendiente para la próxima pasada.
      console.error("[resumen] no se pudo mandar el correo:", error.message);
    }
  }
  return enviados;
}
