/**
 * RUTAS DE AVISOS — se montan en /api/v1/avisos
 * -----------------------------------------------------------------------------
 * Las usan la institución y el docente (el servicio decide qué cursos le
 * corresponden a cada uno).
 *
 *   GET    /                → avisos de UN mes + resumen por mes + cursos donde puedo publicar
 *                             ?anio=2025&mes=3&origen=propios|docentes (todo opcional)
 *   POST   /                → { titulo, contenido, vigenteHasta?, aulas?: [id, ...] } (aulas: solo docente)
 *   PUT    /:id             → mismos datos (solo el autor)
 *   DELETE /:id             → (solo el autor)
 *   GET    /mural/:aulaId   → avisos vigentes del curso
 */

import { Router } from "express";
import { authGuard } from "../../middlewares/authGuard.js";
import { rolGuard } from "../../middlewares/rolGuard.js";
import { esquemaAviso, esquemaFiltroAvisos, esquemaId } from "./avisos.schemas.js";
import {
  listarMisAvisos,
  crearAviso,
  editarAviso,
  eliminarAviso,
  muralDelCurso,
  ErrorDeAviso,
} from "./avisos.service.js";

const router = Router();

router.use(authGuard, rolGuard("institucion", "profesor"));

const erroresDeZod = (error) =>
  error.issues.map((problema) => ({ campo: problema.path.join("."), mensaje: problema.message }));

function validar(esquema, datos, res) {
  const resultado = esquema.safeParse(datos ?? {});
  if (resultado.success) return resultado.data;
  res.status(400).json({ ok: false, error: "Revisá los datos marcados", campos: erroresDeZod(resultado.error) });
  return null;
}

function validarId(valor, res) {
  const resultado = esquemaId.safeParse(valor);
  if (resultado.success) return resultado.data;
  res.status(404).json({ ok: false, error: "No existe" });
  return null;
}

function responderError(res, error) {
  if (!(error instanceof ErrorDeAviso)) throw error; // 500: lo atrapa app.js
  return res.status(error.status).json({
    ok: false,
    error: error.message,
    campos: error.campo ? [{ campo: error.campo, mensaje: error.message }] : [],
  });
}

router.get("/", async (req, res) => {
  const filtro = validar(esquemaFiltroAvisos, req.query, res);
  if (!filtro) return;
  try {
    return res.json({ ok: true, ...(await listarMisAvisos(req.usuario, filtro)) });
  } catch (error) {
    return responderError(res, error);
  }
});

router.post("/", async (req, res) => {
  const datos = validar(esquemaAviso, req.body, res);
  if (!datos) return;
  try {
    const avisos = await crearAviso(req.usuario, datos);
    return res.status(201).json({ ok: true, avisos });
  } catch (error) {
    return responderError(res, error);
  }
});

router.put("/:id", async (req, res) => {
  const id = validarId(req.params.id, res);
  if (!id) return;
  const datos = validar(esquemaAviso, req.body, res);
  if (!datos) return;
  try {
    await editarAviso(req.usuario, id, datos);
    return res.json({ ok: true });
  } catch (error) {
    return responderError(res, error);
  }
});

router.delete("/:id", async (req, res) => {
  const id = validarId(req.params.id, res);
  if (!id) return;
  try {
    await eliminarAviso(req.usuario, id);
    return res.json({ ok: true });
  } catch (error) {
    return responderError(res, error);
  }
});

router.get("/mural/:aulaId", async (req, res) => {
  const aulaId = validarId(req.params.aulaId, res);
  if (!aulaId) return;
  try {
    return res.json({ ok: true, ...(await muralDelCurso(req.usuario, aulaId)) });
  } catch (error) {
    return responderError(res, error);
  }
});

export default router;
