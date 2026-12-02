
import { Router } from "express";

import { authGuard } from "../../middlewares/authGuard.js";
import { rolGuard } from "../../middlewares/rolGuard.js";

import {
  esquemaCrearActividad,
  esquemaEditarActividad,
  esquemaIdActividad,
} from "./actividades.schemas.js";

import {
  crearActividad,
  listarActividades,
  obtenerActividad,
  actualizarActividad,
  eliminarActividad,
  ErrorDeActividad,
} from "./actividades.service.js";

const router = Router();

// Todas las rutas requieren sesión y rol de profesor.
router.use(authGuard, rolGuard("profesor"));

function responderError(error, res, next) {
  if (error instanceof ErrorDeActividad) {
    return res.status(error.status).json({
      ok: false,
      error: error.message,
    });
  }

  return next(error);
}

function validarId(valor) {
  const resultado = esquemaIdActividad.safeParse(valor);

  if (!resultado.success) {
    throw new ErrorDeActividad(
      "El identificador debe ser un número entero positivo."
    );
  }

  return resultado.data;
}

// POST /api/v1/docente/cursadas/:cursadaId/actividades
router.post("/cursadas/:cursadaId/actividades", async (req, res, next) => {
  try {
    const cursadaId = validarId(req.params.cursadaId);
    const validacion = esquemaCrearActividad.safeParse(req.body);

    if (!validacion.success) {
      return res.status(400).json({
        ok: false,
        error: "Revisá los datos de la actividad.",
        detalles: validacion.error.issues.map((issue) => ({
          campo: issue.path.join("."),
          mensaje: issue.message,
        })),
      });
    }

    const actividad = await crearActividad(
      req.usuario.id,
      cursadaId,
      validacion.data
    );

    return res.status(201).json({
      ok: true,
      mensaje: "Actividad creada correctamente.",
      actividad,
    });
  } catch (error) {
    return responderError(error, res, next);
  }
});

// GET /api/v1/docente/cursadas/:cursadaId/actividades
router.get("/cursadas/:cursadaId/actividades", async (req, res, next) => {
  try {
    const cursadaId = validarId(req.params.cursadaId);

    const actividades = await listarActividades(
      req.usuario.id,
      cursadaId
    );

    return res.status(200).json({
      ok: true,
      actividades,
    });
  } catch (error) {
    return responderError(error, res, next);
  }
});

// GET /api/v1/docente/actividades/:actividadId
router.get("/actividades/:actividadId", async (req, res, next) => {
  try {
    const actividadId = validarId(req.params.actividadId);

    const actividad = await obtenerActividad(
      req.usuario.id,
      actividadId
    );

    return res.status(200).json({
      ok: true,
      actividad,
    });
  } catch (error) {
    return responderError(error, res, next);
  }
});

// PUT /api/v1/docente/actividades/:actividadId
router.put("/actividades/:actividadId", async (req, res, next) => {
  try {
    const actividadId = validarId(req.params.actividadId);
    const validacion = esquemaEditarActividad.safeParse(req.body);

    if (!validacion.success) {
      return res.status(400).json({
        ok: false,
        error: "Revisá los datos de la actividad.",
        detalles: validacion.error.issues.map((issue) => ({
          campo: issue.path.join("."),
          mensaje: issue.message,
        })),
      });
    }

    const actividad = await actualizarActividad(
      req.usuario.id,
      actividadId,
      validacion.data
    );

    return res.status(200).json({
      ok: true,
      mensaje: "Actividad actualizada correctamente.",
      actividad,
    });
  } catch (error) {
    return responderError(error, res, next);
  }
});

// DELETE /api/v1/docente/actividades/:actividadId
router.delete("/actividades/:actividadId", async (req, res, next) => {
  try {
    const actividadId = validarId(req.params.actividadId);

    const resultado = await eliminarActividad(
      req.usuario.id,
      actividadId
    );

    return res.status(200).json(resultado);
  } catch (error) {
    return responderError(error, res, next);
  }
});

export default router;
