/**
 * RUTAS DE LICENCIAS DEL DOCENTE — se montan en /api/v1/docente/licencias
 * -----------------------------------------------------------------------------
 *   GET    /?anio=2026&institucionId=3  → { anio, licencias, anios, instituciones }
 *   POST   /                            → { institucionId, cursadaIds[], fechaDesde, fechaHasta, motivo, detalle? }
 *   DELETE /:id                         → cancelar (solo si la institución no la resolvió)
 *
 * Reemplaza a /docente/ausencias (diseño: docs/superpowers/specs/2026-11-20-licencias-design.md).
 */

import { Router } from "express";
import { authGuard } from "../../middlewares/authGuard.js";
import { rolGuard } from "../../middlewares/rolGuard.js";
import { ErrorDelAula } from "../docente/acceso.js";
import { esquemaSolicitud, esquemaFiltroDocente, esquemaId } from "./licencias.schemas.js";
import { listarLicenciasDocente, solicitarLicencia, cancelarLicencia } from "./licencias.docente.service.js";
import { validar, validarId, responderError } from "./licencias.http.js";

const router = Router();

router.use(authGuard, rolGuard("profesor"));

router.get("/", async (req, res) => {
  const filtro = validar(esquemaFiltroDocente, req.query, res);
  if (!filtro) return;
  try {
    return res.json({ ok: true, ...(await listarLicenciasDocente(req.usuario.id, filtro)) });
  } catch (error) {
    return responderError(res, error, ErrorDelAula);
  }
});

router.post("/", async (req, res) => {
  const datos = validar(esquemaSolicitud, req.body, res);
  if (!datos) return;
  try {
    const licencia = await solicitarLicencia(req.usuario.id, datos);
    return res.status(201).json({ ok: true, licencia });
  } catch (error) {
    return responderError(res, error, ErrorDelAula);
  }
});

router.delete("/:id", async (req, res) => {
  const id = validarId(esquemaId, req.params.id, res);
  if (!id) return;
  try {
    await cancelarLicencia(req.usuario.id, id);
    return res.json({ ok: true });
  } catch (error) {
    return responderError(res, error, ErrorDelAula);
  }
});

export default router;
