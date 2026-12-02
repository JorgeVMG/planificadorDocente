/**
 * RUTAS DE NOTIFICACIONES (docente e institución) — /api/v1/notificaciones
 * -----------------------------------------------------------------------------
 *   GET   /                 → { noLeidas, notificaciones } (?limite=8 para el desplegable)
 *   GET   /conteo           → { noLeidas } (para la campanita)
 *   GET   /stream           → conexión en vivo (SSE) — ver abajo
 *   PATCH /:id/leida        → marca una como leída
 *   POST  /leer-todas       → marca todas como leídas
 *   GET   /preferencias     → docente: { anticipacionDias, temas, examenes, email, emailDisponible }
 *                             institución: { email, emailDisponible }
 *   PUT   /preferencias     → lo mismo (la institución solo manda { email })
 *
 * El superadmin no recibe notificaciones (403).
 */

import { Router } from "express";
import { prisma } from "../../config/prisma.js";
import { authGuard } from "../../middlewares/authGuard.js";
import { rolGuard } from "../../middlewares/rolGuard.js";
import { ErrorDelAula } from "../docente/acceso.js";
import {
  esquemaId,
  esquemaPreferencias,
  esquemaPreferenciasInstitucion,
  esquemaLimite,
  esquemaDispositivoPush,
  esquemaEliminarDispositivoPush,
} from "./notificaciones.schemas.js";
import {
  listarNotificaciones,
  contarNoLeidas,
  marcarLeida,
  marcarTodasLeidas,
  verPreferencias,
  guardarPreferencias,
} from "./bandeja.service.js";
import { suscribir } from "./canal.js";

const router = Router();

router.use(authGuard, rolGuard("profesor", "institucion"));

function responderError(res, error) {
  if (!(error instanceof ErrorDelAula)) throw error; // 500: lo atrapa app.js
  return res.status(error.status).json({
    ok: false,
    error: error.message,
    campos: error.campo ? [{ campo: error.campo, mensaje: error.message }] : [],
  });
}

router.get("/", async (req, res) => {
  const limite = esquemaLimite.safeParse(req.query.limite);
  return res.json({ ok: true, ...(await listarNotificaciones(req.usuario, { limite: limite.success ? limite.data : undefined })) });
});

router.get("/conteo", async (req, res) => {
  return res.json({ ok: true, noLeidas: await contarNoLeidas(req.usuario.id) });
});

router.post("/dispositivos", async (req, res) => {
  const datos = esquemaDispositivoPush.safeParse(req.body ?? {});
  if (!datos.success) {
    return res.status(400).json({
      ok: false,
      error: "Revisá los datos del dispositivo",
      campos: datos.error.issues.map((p) => ({ campo: p.path.join("."), mensaje: p.message })),
    });
  }

  const { token, plataforma } = datos.data;
  await prisma.dispositivos_push.upsert({
    where: { token },
    create: { token, plataforma, usuario_id: req.usuario.id },
    update: { plataforma, usuario_id: req.usuario.id, fecha_registro: new Date() },
  });
  return res.json({ ok: true });
});

router.delete("/dispositivos", async (req, res) => {
  const datos = esquemaEliminarDispositivoPush.safeParse(req.body ?? {});
  if (!datos.success) {
    return res.status(400).json({
      ok: false,
      error: "Revisá los datos del dispositivo",
      campos: datos.error.issues.map((p) => ({ campo: p.path.join("."), mensaje: p.message })),
    });
  }

  await prisma.dispositivos_push.deleteMany({ where: { token: datos.data.token, usuario_id: req.usuario.id } });
  return res.json({ ok: true });
});

/**
 * GET /stream — CONEXIÓN EN VIVO (Server-Sent Events)
 * La respuesta no termina nunca: queda abierta y el servidor escribe un
 * mensaje cada vez que el usuario recibe una notificación nueva.
 *   event: conteo        → al conectarse, cuántas tiene sin leer
 *   event: notificacion  → { noLeidas, titulo, enlace } (titulo null = solo cambió el conteo)
 *   ": ping"             → un comentario cada 25 s para que nadie corte la conexión por inactividad
 * El navegador la abre con EventSource (a través de /api/notificaciones/stream
 * de Next, que le agrega el token) y se reconecta solo si se corta.
 */
const PING_MS = 25 * 1000;

router.get("/stream", async (req, res) => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no", // que ningún proxy junte los mensajes antes de mandarlos
  });
  res.flushHeaders(); // las cabeceras salen ya, sin esperar el primer mensaje
  res.write("retry: 10000\n\n"); // si se corta, el navegador reintenta a los 10 s

  const enviar = (evento, datos) => res.write(`event: ${evento}\ndata: ${JSON.stringify(datos)}\n\n`);

  const darseDeBaja = suscribir(req.usuario.id, (datos) => enviar(datos.titulo ? "notificacion" : "conteo", datos));
  const ping = setInterval(() => res.write(": ping\n\n"), PING_MS);
  req.on("close", () => {
    clearInterval(ping);
    darseDeBaja();
  });

  try {
    enviar("conteo", { noLeidas: await contarNoLeidas(req.usuario.id) });
  } catch {
    // Sin base en este momento: la campanita queda con el número que tenía.
  }
});

router.post("/leer-todas", async (req, res) => {
  return res.json({ ok: true, marcadas: await marcarTodasLeidas(req.usuario) });
});

router.get("/preferencias", async (req, res) => {
  return res.json({ ok: true, preferencias: await verPreferencias(req.usuario) });
});

router.put("/preferencias", async (req, res) => {
  const esquema = req.usuario.tipo === "institucion" ? esquemaPreferenciasInstitucion : esquemaPreferencias;
  const datos = esquema.safeParse(req.body ?? {});
  if (!datos.success) {
    return res.status(400).json({
      ok: false,
      error: "Revisá los datos marcados",
      campos: datos.error.issues.map((p) => ({ campo: p.path.join("."), mensaje: p.message })),
    });
  }
  try {
    return res.json({ ok: true, ...(await guardarPreferencias(req.usuario, datos.data)) });
  } catch (error) {
    return responderError(res, error);
  }
});

router.patch("/:id/leida", async (req, res) => {
  const id = esquemaId.safeParse(req.params.id);
  if (!id.success) return res.status(404).json({ ok: false, error: "No existe" });
  try {
    await marcarLeida(req.usuario, id.data);
    return res.json({ ok: true });
  } catch (error) {
    return responderError(res, error);
  }
});

export default router;
