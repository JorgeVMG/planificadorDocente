/**
 * RUTAS DE LICENCIAS (lado institución) — se montan en /api/v1/institucion/licencias
 * -----------------------------------------------------------------------------
 *   GET   /?anio=2026&estado=por_resolver|resueltas  → { anio, estado, licencias, anios }
 *   GET   /suplentes?q=texto&cursadaId=12            → hasta 10 docentes de la institución
 *   PATCH /:id                                       → { justificacion, observacion? }
 *   PATCH /:id/cursos/:cursoId                       → { resolucion, suplenteProfesorId? | suplenteNombre? }
 *
 * Cadena de guards de siempre: authGuard → rolGuard("institucion") → institucionGuard.
 */

import { Router } from "express";
import { authGuard } from "../../middlewares/authGuard.js";
import { rolGuard } from "../../middlewares/rolGuard.js";
import { institucionGuard } from "../../middlewares/institucionGuard.js";
import { ErrorDelAula } from "../docente/acceso.js";
import { esquemaId, esquemaFiltroInstitucion, esquemaResolverCurso, esquemaJustificar, esquemaBusquedaSuplente } from "./licencias.schemas.js";
import { listarLicenciasInstitucion, resolverCurso, justificarLicencia, buscarSuplentes } from "./licencias.institucion.service.js";
import { validar, validarId, responderError } from "./licencias.http.js";

const router = Router();

router.use(authGuard, rolGuard("institucion"), institucionGuard);

const deLaInstitucion = (req) => ({ id: req.institucion.id, usuarioId: req.usuario.id });

router.get("/", async (req, res) => {
  const filtro = validar(esquemaFiltroInstitucion, req.query, res);
  if (!filtro) return;
  return res.json({ ok: true, ...(await listarLicenciasInstitucion(req.institucion.id, filtro)) });
});

router.get("/suplentes", async (req, res) => {
  const filtro = validar(esquemaBusquedaSuplente, req.query, res);
  if (!filtro) return;
  return res.json({ ok: true, docentes: await buscarSuplentes(req.institucion.id, filtro) });
});

router.patch("/:id", async (req, res) => {
  const id = validarId(esquemaId, req.params.id, res);
  if (!id) return;
  const datos = validar(esquemaJustificar, req.body, res);
  if (!datos) return;
  try {
    await justificarLicencia(deLaInstitucion(req), id, datos);
    return res.json({ ok: true });
  } catch (error) {
    return responderError(res, error, ErrorDelAula);
  }
});

router.patch("/:id/cursos/:cursoId", async (req, res) => {
  const id = validarId(esquemaId, req.params.id, res);
  if (!id) return;
  const cursoId = validarId(esquemaId, req.params.cursoId, res);
  if (!cursoId) return;
  const datos = validar(esquemaResolverCurso, req.body, res);
  if (!datos) return;
  try {
    await resolverCurso(deLaInstitucion(req), id, cursoId, datos);
    return res.json({ ok: true });
  } catch (error) {
    return responderError(res, error, ErrorDelAula);
  }
});

export default router;
