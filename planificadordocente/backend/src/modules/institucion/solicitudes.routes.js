/**
 * RUTAS DE SOLICITUDES (lado institución) — se montan en /api/v1/institucion/solicitudes
 * -----------------------------------------------------------------------------
 *   GET  /               → solicitudes pendientes de todas sus materias
 *   POST /:id/aceptar    → asigna al docente como titular de la materia
 *   POST /:id/rechazar
 *
 * Es un router aparte (no se agregó a institucion.routes.js) para no tocar lo
 * que ya funciona. Repite la misma cadena de guards.
 */

import { Router } from "express";
import { authGuard } from "../../middlewares/authGuard.js";
import { rolGuard } from "../../middlewares/rolGuard.js";
import { institucionGuard } from "../../middlewares/institucionGuard.js";
import { esquemaId } from "./institucion.schemas.js";
import { ErrorDeInstitucion } from "./institucion.service.js";
import { listarSolicitudes, aceptarSolicitud, rechazarSolicitud } from "./solicitudes.service.js";

const router = Router();

router.use(authGuard, rolGuard("institucion"), institucionGuard);

function responderError(res, error) {
  if (!(error instanceof ErrorDeInstitucion)) throw error; // 500: lo atrapa app.js
  return res.status(error.status).json({ ok: false, error: error.message, campos: [] });
}

/** Valida el :id de la URL; si es inválido, responde 404 y devuelve null. */
function validarId(valor, res) {
  const resultado = esquemaId.safeParse(valor);
  if (resultado.success) return resultado.data;
  res.status(404).json({ ok: false, error: "La solicitud no existe" });
  return null;
}

router.get("/", async (req, res) => {
  const solicitudes = await listarSolicitudes(req.institucion.id);
  return res.json({ ok: true, solicitudes });
});

router.post("/:id/aceptar", async (req, res) => {
  const id = validarId(req.params.id, res);
  if (!id) return;
  try {
    const resultado = await aceptarSolicitud(req.institucion.id, req.usuario.id, id);
    return res.json({ ok: true, ...resultado });
  } catch (error) {
    return responderError(res, error);
  }
});

router.post("/:id/rechazar", async (req, res) => {
  const id = validarId(req.params.id, res);
  if (!id) return;
  try {
    await rechazarSolicitud(req.institucion.id, req.usuario.id, id);
    return res.json({ ok: true });
  } catch (error) {
    return responderError(res, error);
  }
});

export default router;