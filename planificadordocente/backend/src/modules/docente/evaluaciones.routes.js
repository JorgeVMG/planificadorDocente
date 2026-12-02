/**
 * RUTAS DE LA SECCIÓN "EXÁMENES Y TP" — se montan en /api/v1/docente
 * -----------------------------------------------------------------------------
 *   GET /evaluaciones         → { evaluaciones: [...] } (exámenes y TP de todas sus materias)
 *   GET /evaluaciones/:id/pdf → el examen o TP en PDF, listo para imprimir
 * El asistente de IA de esta sección está en variantes.routes.js.
 */

import { Router } from "express";
import { authGuard } from "../../middlewares/authGuard.js";
import { rolGuard } from "../../middlewares/rolGuard.js";
import { listarEvaluaciones, ErrorDeEvaluaciones } from "./evaluaciones.service.js";
import { generarPdf } from "./pdf.service.js";
import { ErrorDeActividad } from "./actividades.service.js";

const router = Router();

router.use(authGuard, rolGuard("profesor"));

router.get("/evaluaciones", async (req, res, next) => {
  try {
    return res.json({ ok: true, evaluaciones: await listarEvaluaciones(req.usuario.id) });
  } catch (error) {
    if (error instanceof ErrorDeEvaluaciones) return res.status(error.status).json({ ok: false, error: error.message });
    return next(error);
  }
});

router.get("/evaluaciones/:id/pdf", async (req, res, next) => {
  const id = Number(req.params.id);
  if (!/^[1-9]\d{0,9}$/.test(req.params.id)) return res.status(404).json({ ok: false, error: "No existe" });
  try {
    const { buffer, nombreArchivo } = await generarPdf(req.usuario.id, id);
    // filename = versión ASCII para navegadores viejos; filename* = el nombre real con tildes.
    const ascii = nombreArchivo.normalize("NFD").replace(/[^\x20-\x7e]/g, "").replace(/"/g, "");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(nombreArchivo)}`);
    res.setHeader("Cache-Control", "private, no-store");
    return res.send(buffer);
  } catch (error) {
    if (error instanceof ErrorDeActividad) return res.status(error.status).json({ ok: false, error: error.message });
    return next(error);
  }
});

export default router;
