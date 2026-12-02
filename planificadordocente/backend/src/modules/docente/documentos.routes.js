/**
 * RUTAS DE LOS DOCUMENTOS EN PDF — se montan en /api/v1/docente
 * -----------------------------------------------------------------------------
 * Requisito "generar documentación" (entrega 100%): el profesor exporta a PDF
 * sus planillas, su planificación y sus datos personales.
 *
 *   GET /cursadas/:id/planilla/pdf       → planilla de alumnos de la materia
 *   GET /cursadas/:id/planificacion/pdf  → planificación anual + cronograma
 *   GET /perfil/pdf                      → datos personales + materias a cargo
 *
 * (El PDF de un examen o TP está en evaluaciones.routes.js.)
 * Cada servicio comprueba que la materia (:id) sea del docente logueado.
 */

import { Router } from "express";
import { authGuard } from "../../middlewares/authGuard.js";
import { rolGuard } from "../../middlewares/rolGuard.js";
import { ErrorDelAula } from "./acceso.js";
import { ErrorDeCursada } from "./cursada.service.js";
import { ErrorDePerfil } from "./perfil.service.js";
import { ErrorDePdf, cabecerasDePdf } from "../../utils/pdf.js";
import { generarPdfPlanilla, generarPdfPlanificacion, generarPdfDatosPersonales } from "./documentos.service.js";

const router = Router();

router.use(authGuard, rolGuard("profesor"));

const ERRORES_ESPERADOS = [ErrorDelAula, ErrorDeCursada, ErrorDePerfil, ErrorDePdf];

/** Arma la respuesta de un PDF; los errores esperados salen como JSON con su status. */
async function responderPdf(res, next, generar) {
  try {
    const { buffer, nombreArchivo } = await generar();
    res.set(cabecerasDePdf(nombreArchivo));
    return res.send(buffer);
  } catch (error) {
    if (ERRORES_ESPERADOS.some((Clase) => error instanceof Clase)) {
      return res.status(error.status).json({ ok: false, error: error.message });
    }
    return next(error); // 500: lo atrapa app.js
  }
}

/** Un id con formato raro es directamente una materia que no existe. */
function idDeCursada(req, res) {
  if (/^[1-9]\d{0,9}$/.test(req.params.id)) return Number(req.params.id);
  res.status(404).json({ ok: false, error: "La materia no existe o no la dictás vos" });
  return null;
}

router.get("/cursadas/:id/planilla/pdf", (req, res, next) => {
  const id = idDeCursada(req, res);
  if (id === null) return undefined;
  return responderPdf(res, next, () => generarPdfPlanilla(req.usuario.id, id));
});

router.get("/cursadas/:id/planificacion/pdf", (req, res, next) => {
  const id = idDeCursada(req, res);
  if (id === null) return undefined;
  return responderPdf(res, next, () => generarPdfPlanificacion(req.usuario.id, id));
});

router.get("/perfil/pdf", (req, res, next) => responderPdf(res, next, () => generarPdfDatosPersonales(req.usuario.id)));

export default router;
