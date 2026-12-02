/**
 * RUTAS DEL CHAT DEL ASISTENTE DE IA — se montan en /api/v1/docente
 * -----------------------------------------------------------------------------
 *   POST /asistente/chat     → { cursadaId, mensajes, borrador? } → respuesta y propuesta (no se guarda)
 *   POST /asistente/guardar  → { cursadaId, tipo, titulo, indicaciones?, fecha?, ejercicios } → crea el examen o TP
 * El PDF se descarga con GET /evaluaciones/:id/pdf (evaluaciones.routes.js).
 */

import { Router } from "express";
import { authGuard } from "../../middlewares/authGuard.js";
import { rolGuard } from "../../middlewares/rolGuard.js";
import { ErrorDeActividad } from "./actividades.service.js";
import { ErrorDeIA } from "../../utils/ia.js";
import { esquemaChat, esquemaGuardar } from "./asistente.schemas.js";
import { conversar, guardar } from "./asistente.service.js";

const router = Router();

router.use(authGuard, rolGuard("profesor"));

function validar(esquema, datos, res) {
  const resultado = esquema.safeParse(datos ?? {});
  if (resultado.success) return resultado.data;
  res.status(400).json({
    ok: false,
    error: resultado.error.issues[0]?.message ?? "Revisá los datos",
    campos: resultado.error.issues.map((p) => ({ campo: p.path.join("."), mensaje: p.message })),
  });
  return null;
}

function responderError(res, error) {
  if (error instanceof ErrorDeActividad || error instanceof ErrorDeIA) {
    return res.status(error.status).json({ ok: false, error: error.message });
  }
  throw error; // 500: lo atrapa app.js
}

router.post("/asistente/chat", async (req, res) => {
  const datos = validar(esquemaChat, req.body, res);
  if (!datos) return;
  try {
    return res.json({ ok: true, ...(await conversar(req.usuario.id, datos)) });
  } catch (error) {
    return responderError(res, error);
  }
});

router.post("/asistente/guardar", async (req, res) => {
  const datos = validar(esquemaGuardar, req.body, res);
  if (!datos) return;
  try {
    return res.status(201).json({ ok: true, ...(await guardar(req.usuario.id, datos)) });
  } catch (error) {
    return responderError(res, error);
  }
});

export default router;
