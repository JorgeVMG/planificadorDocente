/**
 * RUTAS DE AUSENCIAS DEL DOCENTE — se montan en /api/v1/docente/ausencias
 * -----------------------------------------------------------------------------
 *   GET    /?cursadaId=12   → historial de ausencias (todas o de una materia) + resumen
 *   POST   /                → { cursadaId, fecha, motivo, detalle?, contenidosPendientes?, avisarEnMural }
 *   PATCH  /:id             → { recuperada: true|false }  seguimiento de lo pendiente
 *   DELETE /:id             → borra la ausencia (y su aviso del mural)
 */

import { Router } from "express";
import { authGuard } from "../../middlewares/authGuard.js";
import { rolGuard } from "../../middlewares/rolGuard.js";
import { ErrorDelAula } from "./acceso.js";
import { esquemaAusencia, esquemaFiltro, esquemaRecuperada, esquemaId } from "./ausencias.schemas.js";
import { listarAusencias, registrarAusencia, marcarRecuperada, eliminarAusencia } from "./ausencias.service.js";

const router = Router();

router.use(authGuard, rolGuard("profesor"));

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
  if (!(error instanceof ErrorDelAula)) throw error; // 500: lo atrapa app.js
  return res.status(error.status).json({
    ok: false,
    error: error.message,
    campos: error.campo ? [{ campo: error.campo, mensaje: error.message }] : [],
  });
}

router.get("/", async (req, res) => {
  const filtro = validar(esquemaFiltro, req.query, res);
  if (!filtro) return;
  try {
    return res.json({ ok: true, ...(await listarAusencias(req.usuario.id, filtro)) });
  } catch (error) {
    return responderError(res, error);
  }
});

router.post("/", async (req, res) => {
  const datos = validar(esquemaAusencia, req.body, res);
  if (!datos) return;
  try {
    const ausencia = await registrarAusencia(req.usuario.id, datos);
    return res.status(201).json({ ok: true, ausencia });
  } catch (error) {
    return responderError(res, error);
  }
});

router.patch("/:id", async (req, res) => {
  const id = validarId(req.params.id, res);
  if (!id) return;
  const datos = validar(esquemaRecuperada, req.body, res);
  if (!datos) return;
  try {
    await marcarRecuperada(req.usuario.id, id, datos.recuperada);
    return res.json({ ok: true });
  } catch (error) {
    return responderError(res, error);
  }
});

router.delete("/:id", async (req, res) => {
  const id = validarId(req.params.id, res);
  if (!id) return;
  try {
    await eliminarAusencia(req.usuario.id, id);
    return res.json({ ok: true });
  } catch (error) {
    return responderError(res, error);
  }
});

export default router;
