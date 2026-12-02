/**
 * RUTAS DE INVITACIONES (lado institución) — se montan en /api/v1/institucion/invitaciones
 * -----------------------------------------------------------------------------
 *   POST   /      → { cursadaId, profesorId } o { cursadaId, dni }  invita a un docente
 *   DELETE /:id   → cancela la invitación (o descarta una rechazada)
 *
 * El estado de cada invitación se ve en GET /institucion/aulas (cada materia
 * trae su "invitacion"), así que no hace falta un GET propio.
 * Router aparte, con la misma cadena de guards, igual que solicitudes y docentes.
 */

import { Router } from "express";
import { authGuard } from "../../middlewares/authGuard.js";
import { rolGuard } from "../../middlewares/rolGuard.js";
import { institucionGuard } from "../../middlewares/institucionGuard.js";
import { esquemaId, esquemaInvitacion } from "./institucion.schemas.js";
import { ErrorDeInstitucion } from "./institucion.service.js";
import { invitarDocente, cancelarInvitacion } from "./invitaciones.service.js";

const router = Router();

router.use(authGuard, rolGuard("institucion"), institucionGuard);

function responderError(res, error) {
  if (!(error instanceof ErrorDeInstitucion)) throw error; // 500: lo atrapa app.js
  return res.status(error.status).json({
    ok: false,
    error: error.message,
    campos: error.campo ? [{ campo: error.campo, mensaje: error.message }] : [],
  });
}

router.post("/", async (req, res) => {
  const resultado = esquemaInvitacion.safeParse(req.body ?? {});
  if (!resultado.success) {
    return res.status(400).json({
      ok: false,
      error: "Revisá los datos marcados",
      campos: resultado.error.issues.map((p) => ({ campo: p.path.join("."), mensaje: p.message })),
    });
  }
  try {
    const invitacion = await invitarDocente(req.institucion.id, resultado.data);
    return res.status(201).json({ ok: true, invitacion });
  } catch (error) {
    return responderError(res, error);
  }
});

router.delete("/:id", async (req, res) => {
  const id = esquemaId.safeParse(req.params.id);
  if (!id.success) return res.status(404).json({ ok: false, error: "La invitación no existe" });
  try {
    await cancelarInvitacion(req.institucion.id, id.data);
    return res.json({ ok: true });
  } catch (error) {
    return responderError(res, error);
  }
});

export default router;
