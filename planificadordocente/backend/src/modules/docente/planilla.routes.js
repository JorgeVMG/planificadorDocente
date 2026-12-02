/**
 * RUTAS DE LA PLANILLA DEL AULA — se montan en /api/v1/docente/cursadas
 * -----------------------------------------------------------------------------
 * Requisito "crear planillas alumnos": en su materia el docente carga a sus
 * alumnos y con la planilla toma asistencia, hace anotaciones y registra notas.
 *
 *   Alumnos
 *   GET    /:id/alumnos                      → planilla: alumnos + asistencia % + promedio + anotaciones
 *   POST   /:id/alumnos                      → { apellido, nombre, dni?, contactoTutor? }
 *   DELETE /:id/alumnos/:matriculaId         → baja del curso (no borra el historial)
 *
 *   Anotaciones (privadas del docente)
 *   POST   /:id/observaciones                → { matriculaId, tipo?, texto }
 *   DELETE /:id/observaciones/:observacionId
 *
 *   Asistencia
 *   GET    /:id/asistencia?fecha=AAAA-MM-DD  → estado de cada alumno ese día
 *   PUT    /:id/asistencia                   → { fecha, registros: [{ matriculaId, estado }] }
 *
 *   Notas
 *   GET    /:id/notas                        → evaluaciones (columnas) + notas de cada alumno
 *   POST   /:id/notas                        → { tipoEvaluacion, periodo?, fecha, notas: [{ matriculaId, valor }] }
 *   DELETE /:id/notas/:notaId
 *
 *   Planilla completa (solo lectura)
 *   GET    /:id/planilla                     → asistencia por día + notas por evaluación + promedio + última anotación
 *
 * Cada servicio comprueba que la materia (:id) sea del docente logueado.
 */

import { Router } from "express";
import { authGuard } from "../../middlewares/authGuard.js";
import { rolGuard } from "../../middlewares/rolGuard.js";
import { ErrorDelAula } from "./acceso.js";
import {
  esquemaId,
  esquemaAlumno,
  esquemaObservacion,
  esquemaConsultaAsistencia,
  esquemaAsistencia,
  esquemaEvaluacion,
} from "./planilla.schemas.js";
import {
  listarAlumnos,
  agregarAlumno,
  darDeBaja,
  agregarObservacion,
  eliminarObservacion,
} from "./alumnos.service.js";
import { verAsistencia, guardarAsistencia } from "./asistencia.service.js";
import { verNotas, cargarEvaluacion, eliminarNota } from "./notas.service.js";
import { verPlanilla } from "./planilla.service.js";

const router = Router();

// Solo docentes con sesión válida.
router.use(authGuard, rolGuard("profesor"));

// --- Ayudantes (mismo molde que el resto de los módulos) -------------------------

const erroresDeZod = (error) =>
  error.issues.map((problema) => ({ campo: problema.path.join("."), mensaje: problema.message }));

/** Valida datos con un esquema; si fallan, responde 400 y devuelve null. */
function validar(esquema, datos, res) {
  const resultado = esquema.safeParse(datos ?? {});
  if (resultado.success) return resultado.data;
  res.status(400).json({ ok: false, error: "Revisá los datos marcados", campos: erroresDeZod(resultado.error) });
  return null;
}

/** Valida los ids de la URL; si alguno es inválido, responde 404 y devuelve null. */
function validarIds(req, res, ...nombres) {
  const ids = [];
  for (const nombre of nombres) {
    const resultado = esquemaId.safeParse(req.params[nombre]);
    if (!resultado.success) {
      res.status(404).json({ ok: false, error: "No existe" });
      return null;
    }
    ids.push(resultado.data);
  }
  return ids;
}

/** Errores esperados → su status. Cualquier otro → 500 (lo atrapa app.js). */
function responderError(res, error) {
  if (!(error instanceof ErrorDelAula)) throw error;
  return res.status(error.status).json({
    ok: false,
    error: error.message,
    campos: error.campo ? [{ campo: error.campo, mensaje: error.message }] : [],
  });
}

// --- Alumnos -------------------------------------------------------------------

router.get("/:id/alumnos", async (req, res) => {
  const ids = validarIds(req, res, "id");
  if (!ids) return;
  try {
    return res.json({ ok: true, ...(await listarAlumnos(req.usuario.id, ids[0])) });
  } catch (error) {
    return responderError(res, error);
  }
});

router.post("/:id/alumnos", async (req, res) => {
  const ids = validarIds(req, res, "id");
  if (!ids) return;
  const datos = validar(esquemaAlumno, req.body, res);
  if (!datos) return;
  try {
    const alumno = await agregarAlumno(req.usuario.id, ids[0], datos);
    return res.status(201).json({ ok: true, alumno });
  } catch (error) {
    return responderError(res, error);
  }
});

router.delete("/:id/alumnos/:matriculaId", async (req, res) => {
  const ids = validarIds(req, res, "id", "matriculaId");
  if (!ids) return;
  try {
    await darDeBaja(req.usuario.id, ids[0], ids[1]);
    return res.json({ ok: true });
  } catch (error) {
    return responderError(res, error);
  }
});

// --- Anotaciones ---------------------------------------------------------------

router.post("/:id/observaciones", async (req, res) => {
  const ids = validarIds(req, res, "id");
  if (!ids) return;
  const datos = validar(esquemaObservacion, req.body, res);
  if (!datos) return;
  try {
    const observacion = await agregarObservacion(req.usuario.id, ids[0], datos);
    return res.status(201).json({ ok: true, observacion });
  } catch (error) {
    return responderError(res, error);
  }
});

router.delete("/:id/observaciones/:observacionId", async (req, res) => {
  const ids = validarIds(req, res, "id", "observacionId");
  if (!ids) return;
  try {
    await eliminarObservacion(req.usuario.id, ids[0], ids[1]);
    return res.json({ ok: true });
  } catch (error) {
    return responderError(res, error);
  }
});

// --- Asistencia ----------------------------------------------------------------

router.get("/:id/asistencia", async (req, res) => {
  const ids = validarIds(req, res, "id");
  if (!ids) return;
  const consulta = validar(esquemaConsultaAsistencia, req.query, res);
  if (!consulta) return;
  try {
    return res.json({ ok: true, ...(await verAsistencia(req.usuario.id, ids[0], consulta.fecha)) });
  } catch (error) {
    return responderError(res, error);
  }
});

router.put("/:id/asistencia", async (req, res) => {
  const ids = validarIds(req, res, "id");
  if (!ids) return;
  const datos = validar(esquemaAsistencia, req.body, res);
  if (!datos) return;
  try {
    return res.json({ ok: true, ...(await guardarAsistencia(req.usuario.id, ids[0], datos)) });
  } catch (error) {
    return responderError(res, error);
  }
});

// --- Notas ---------------------------------------------------------------------

router.get("/:id/notas", async (req, res) => {
  const ids = validarIds(req, res, "id");
  if (!ids) return;
  try {
    return res.json({ ok: true, ...(await verNotas(req.usuario.id, ids[0])) });
  } catch (error) {
    return responderError(res, error);
  }
});

router.post("/:id/notas", async (req, res) => {
  const ids = validarIds(req, res, "id");
  if (!ids) return;
  const datos = validar(esquemaEvaluacion, req.body, res);
  if (!datos) return;
  try {
    return res.status(201).json({ ok: true, ...(await cargarEvaluacion(req.usuario.id, ids[0], datos)) });
  } catch (error) {
    return responderError(res, error);
  }
});

router.delete("/:id/notas/:notaId", async (req, res) => {
  const ids = validarIds(req, res, "id", "notaId");
  if (!ids) return;
  try {
    await eliminarNota(req.usuario.id, ids[0], ids[1]);
    return res.json({ ok: true });
  } catch (error) {
    return responderError(res, error);
  }
});

// --- Planilla completa (solo lectura) ------------------------------------------

router.get("/:id/planilla", async (req, res) => {
  const ids = validarIds(req, res, "id");
  if (!ids) return;
  try {
    return res.json({ ok: true, ...(await verPlanilla(req.usuario.id, ids[0])) });
  } catch (error) {
    return responderError(res, error);
  }
});

export default router;
