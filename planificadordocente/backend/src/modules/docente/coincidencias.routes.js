/**
 * RUTA DEL AVISO DE EXÁMENES EL MISMO DÍA — se monta en /api/v1/docente
 * -----------------------------------------------------------------------------
 *   GET /cursadas/:id/examenes-del-dia?fecha=AAAA-MM-DD&excluir=<actividadId>
 *       → los exámenes que el curso ya tiene ese día (de otras materias) y
 *         fechas sugeridas. Lo consulta el formulario de actividad mientras el
 *         docente elige la fecha. Ver coincidencias.service.js.
 */

import { Router } from "express";
import { z } from "zod";
import { authGuard } from "../../middlewares/authGuard.js";
import { rolGuard } from "../../middlewares/rolGuard.js";
import { ErrorDelAula } from "./acceso.js";
import { esquemaFecha } from "../../utils/fechas.js";
import { examenesDelDia } from "./coincidencias.service.js";

const router = Router();

router.use(authGuard, rolGuard("profesor"));

const esquemaId = z.coerce.number().int().positive();
const esquemaConsulta = z.object({
  fecha: esquemaFecha,
  excluir: z.preprocess((valor) => (valor === "" || valor === undefined ? undefined : valor), esquemaId.optional()),
});

router.get("/cursadas/:id/examenes-del-dia", async (req, res, next) => {
  const id = esquemaId.safeParse(req.params.id);
  if (!id.success) return res.status(404).json({ ok: false, error: "No existe" });
  const consulta = esquemaConsulta.safeParse(req.query);
  if (!consulta.success) return res.status(400).json({ ok: false, error: consulta.error.issues[0].message });

  try {
    return res.json({ ok: true, ...(await examenesDelDia(req.usuario.id, id.data, consulta.data)) });
  } catch (error) {
    if (error instanceof ErrorDelAula) return res.status(error.status).json({ ok: false, error: error.message });
    return next(error);
  }
});

export default router;
