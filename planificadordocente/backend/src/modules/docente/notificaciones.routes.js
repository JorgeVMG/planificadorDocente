/**
 * RUTAS DE NOTIFICACIONES DEL DOCENTE — se montan en /api/v1/docente/notificaciones
 * (las usa la app móvil; la web usa /api/v1/notificaciones, común con la institución)
 * -----------------------------------------------------------------------------
 *   GET   /                 → { noLeidas, notificaciones } (las últimas 50)
 *   GET   /conteo           → { noLeidas } (para la campanita)
 *   PATCH /:id/leida        → marca una como leída
 *   POST  /leer-todas       → marca todas como leídas
 *   GET   /preferencias     → { anticipacionDias, temas, examenes, email, emailDisponible }
 *   PUT   /preferencias     → { anticipacionDias, temas, examenes, email }
 */

import { Router } from "express";
import { authGuard } from "../../middlewares/authGuard.js";
import { rolGuard } from "../../middlewares/rolGuard.js";
import { ErrorDelAula } from "./acceso.js";
import { esquemaId, esquemaPreferencias } from "./notificaciones.schemas.js";
import {
  listarNotificaciones,
  contarNoLeidas,
  marcarLeida,
  marcarTodasLeidas,
  verPreferencias,
  guardarPreferencias,
} from "./notificaciones.service.js";

const router = Router();

router.use(authGuard, rolGuard("profesor"));

function responderError(res, error) {
  if (!(error instanceof ErrorDelAula)) throw error; // 500: lo atrapa app.js
  return res.status(error.status).json({
    ok: false,
    error: error.message,
    campos: error.campo ? [{ campo: error.campo, mensaje: error.message }] : [],
  });
}

router.get("/", async (req, res) => {
  return res.json({ ok: true, ...(await listarNotificaciones(req.usuario)) });
});

router.get("/conteo", async (req, res) => {
  return res.json({ ok: true, noLeidas: await contarNoLeidas(req.usuario.id) });
});

router.post("/leer-todas", async (req, res) => {
  return res.json({ ok: true, marcadas: await marcarTodasLeidas(req.usuario) });
});

router.get("/preferencias", async (req, res) => {
  return res.json({ ok: true, preferencias: await verPreferencias(req.usuario) });
});

router.put("/preferencias", async (req, res) => {
  const datos = esquemaPreferencias.safeParse(req.body ?? {});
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
