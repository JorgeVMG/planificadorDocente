/**
 * RUTAS DE LA PLANIFICACIÓN ANUAL — se montan en /api/v1/docente/cursadas
 * -----------------------------------------------------------------------------
 *   PUT /:id/planificacion  → { fundamentacion?, objetivos?, criteriosAcreditacion?, bibliografia? }
 *
 * Para leerla no hace falta otra ruta: viene dentro del detalle de la materia
 * (GET /docente/cursadas/:id → cursada.planificacion).
 * Los temas y su duración en clases se cargan con las rutas de actividades.
 */

import { Router } from "express";
import { authGuard } from "../../middlewares/authGuard.js";
import { rolGuard } from "../../middlewares/rolGuard.js";
import { ErrorDelAula } from "./acceso.js";
import { esquemaId } from "./planilla.schemas.js";
import { esquemaPlanificacion } from "./planificacion.schemas.js";
import { guardarPlanificacion } from "./planificacion.service.js";

const router = Router();

router.use(authGuard, rolGuard("profesor"));

const erroresDeZod = (error) =>
  error.issues.map((problema) => ({ campo: problema.path.join("."), mensaje: problema.message }));

router.put("/:id/planificacion", async (req, res) => {
  const id = esquemaId.safeParse(req.params.id);
  if (!id.success) return res.status(404).json({ ok: false, error: "No existe" });

  const datos = esquemaPlanificacion.safeParse(req.body ?? {});
  if (!datos.success) {
    return res.status(400).json({ ok: false, error: "Revisá los datos marcados", campos: erroresDeZod(datos.error) });
  }

  try {
    const planificacion = await guardarPlanificacion(req.usuario.id, id.data, datos.data);
    return res.json({ ok: true, planificacion });
  } catch (error) {
    if (!(error instanceof ErrorDelAula)) throw error; // 500: lo atrapa app.js
    return res.status(error.status).json({ ok: false, error: error.message });
  }
});

export default router;
