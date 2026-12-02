/**
 * RUTAS DE LA AGENDA DEL DOCENTE — se montan en /api/v1/docente
 * -----------------------------------------------------------------------------
 * Requisito "organizar horarios": además de sus clases, el docente agenda
 * exámenes y eventos especiales (salidas, turnos médicos...).
 *
 *   GET    /agenda?desde=AAAA-MM-DD&hasta=AAAA-MM-DD → eventos + actividades con fecha + ausencias del rango
 *   POST   /eventos       → { tipo, titulo, descripcion?, fecha, fechaFin?, horaInicio?, horaFin? }
 *   PUT    /eventos/:id   → mismos datos (solo eventos personales propios)
 *   DELETE /eventos/:id
 *
 * Los temas, exámenes y TP se cargan con las rutas de actividades (son parte
 * de la planificación de cada materia); acá solo se listan.
 */

import { Router } from "express";
import { authGuard } from "../../middlewares/authGuard.js";
import { rolGuard } from "../../middlewares/rolGuard.js";
import { ErrorDelAula } from "./acceso.js";
import { esquemaEvento, esquemaRango, esquemaId } from "./agenda.schemas.js";
import { verAgenda, crearEvento, editarEvento, eliminarEvento } from "./agenda.service.js";

const router = Router();

router.use(authGuard, rolGuard("profesor"));

const erroresDeZod = (error) =>
  error.issues.map((problema) => ({ campo: problema.path.join("."), mensaje: problema.message }));

/** Valida datos con un esquema; si fallan, responde 400 y devuelve null. */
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
  return res.status(error.status).json({ ok: false, error: error.message });
}

router.get("/agenda", async (req, res) => {
  const rango = validar(esquemaRango, req.query, res);
  if (!rango) return;
  try {
    return res.json({ ok: true, ...(await verAgenda(req.usuario.id, rango)) });
  } catch (error) {
    return responderError(res, error);
  }
});

router.post("/eventos", async (req, res) => {
  const datos = validar(esquemaEvento, req.body, res);
  if (!datos) return;
  try {
    return res.status(201).json({ ok: true, evento: await crearEvento(req.usuario.id, datos) });
  } catch (error) {
    return responderError(res, error);
  }
});

router.put("/eventos/:id", async (req, res) => {
  const id = validarId(req.params.id, res);
  if (!id) return;
  const datos = validar(esquemaEvento, req.body, res);
  if (!datos) return;
  try {
    return res.json({ ok: true, evento: await editarEvento(req.usuario.id, id, datos) });
  } catch (error) {
    return responderError(res, error);
  }
});

router.delete("/eventos/:id", async (req, res) => {
  const id = validarId(req.params.id, res);
  if (!id) return;
  try {
    await eliminarEvento(req.usuario.id, id);
    return res.json({ ok: true });
  } catch (error) {
    return responderError(res, error);
  }
});

export default router;
