/**
 * RUTAS DE DOCENTES (lado institución) — se montan en /api/v1/institucion/docentes
 * -----------------------------------------------------------------------------
 *   GET    /                                  → docentes de la institución con sus materias
 *   GET    /buscar?q=texto                    → hasta 10 docentes de la plataforma (autocompletado)
 *   DELETE /:profesorId/cursadas/:cursadaId   → lo saca de esa materia (queda libre)
 *   DELETE /:profesorId                       → lo desvincula (solo si no dicta nada)
 *
 * Router aparte, con la misma cadena de guards, igual que solicitudes.
 */

import { Router } from "express";
import { authGuard } from "../../middlewares/authGuard.js";
import { rolGuard } from "../../middlewares/rolGuard.js";
import { institucionGuard } from "../../middlewares/institucionGuard.js";
import { esquemaId, esquemaBusquedaDocente } from "./institucion.schemas.js";
import { ErrorDeInstitucion } from "./institucion.service.js";
import { listarDocentes, buscarDocentes, quitarDeMateria, desvincularDocente } from "./docentes.service.js";

const router = Router();

router.use(authGuard, rolGuard("institucion"), institucionGuard);

function responderError(res, error) {
  if (!(error instanceof ErrorDeInstitucion)) throw error; // 500: lo atrapa app.js
  return res.status(error.status).json({ ok: false, error: error.message, campos: [] });
}

/** Valida un id de la URL; si es inválido, responde 404 y devuelve null. */
function validarId(valor, res) {
  const resultado = esquemaId.safeParse(valor);
  if (resultado.success) return resultado.data;
  res.status(404).json({ ok: false, error: "No existe" });
  return null;
}

router.get("/", async (req, res) => {
  const docentes = await listarDocentes(req.institucion.id);
  return res.json({ ok: true, docentes });
});

router.get("/buscar", async (req, res) => {
  const resultado = esquemaBusquedaDocente.safeParse(req.query);
  if (!resultado.success) {
    return res.status(400).json({ ok: false, error: resultado.error.issues[0].message, campos: [] });
  }
  const docentes = await buscarDocentes(req.institucion.id, resultado.data.q);
  return res.json({ ok: true, docentes });
});

router.delete("/:profesorId/cursadas/:cursadaId", async (req, res) => {
  const profesorId = validarId(req.params.profesorId, res);
  if (!profesorId) return;
  const cursadaId = validarId(req.params.cursadaId, res);
  if (!cursadaId) return;
  try {
    await quitarDeMateria(req.institucion.id, profesorId, cursadaId);
    return res.json({ ok: true });
  } catch (error) {
    return responderError(res, error);
  }
});

router.delete("/:profesorId", async (req, res) => {
  const profesorId = validarId(req.params.profesorId, res);
  if (!profesorId) return;
  try {
    await desvincularDocente(req.institucion.id, profesorId);
    return res.json({ ok: true });
  } catch (error) {
    return responderError(res, error);
  }
});

export default router;