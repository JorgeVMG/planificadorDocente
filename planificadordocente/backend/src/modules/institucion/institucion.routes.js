/**
 * RUTAS DE INSTITUCIÓN — se montan en /api/v1/institucion
 * -----------------------------------------------------------------------------
 *   GET    /perfil                         → datos de la institución + resumen en números (Inicio)
 *   PUT    /perfil                         → guarda los datos de la institución ("Mi cuenta")
 *   GET    /aulas                          → aulas con materias y horarios + catálogo
 *   POST   /aulas                          → { nombre, turno, anioLectivo, nivel? }
 *   GET    /aulas/:aulaId/alumnos          → alumnos activos del curso (apellido, nombre, DNI)
 *   DELETE /aulas/:aulaId                  → solo si no tiene alumnos ni docentes
 *   POST   /materias                       → { materia }  (alta en el catálogo de la institución)
 *   DELETE /materias/:materiaId            → solo si ningún curso la tiene
 *   POST   /aulas/:aulaId/materias         → { materia }  (crea la cursada y su link)
 *   DELETE /cursadas/:cursadaId            → solo si no tiene docente
 *   POST   /cursadas/:cursadaId/horarios   → { dia, horaInicio, horaFin }
 *   DELETE /horarios/:horarioId
 */

import { Router } from "express";
import { authGuard } from "../../middlewares/authGuard.js";
import { rolGuard } from "../../middlewares/rolGuard.js";
import { institucionGuard } from "../../middlewares/institucionGuard.js";
import { esquemaAula, esquemaMateria, esquemaHorario, esquemaId, esquemaDatosInstitucion } from "./institucion.schemas.js";
import {
  obtenerPerfil,
  guardarPerfil,
  listarAulas,
  listarAlumnosDeAula,
  listarMaterias,
  renombrarMateria,
  crearAula,
  eliminarAula,
  crearMateria,
  eliminarMateria,
  agregarMateria,
  quitarMateria,
  agregarHorario,
  eliminarHorario,
  ErrorDeInstitucion,
} from "./institucion.service.js";

const router = Router();

// Cadena completa: token válido → es una institución → está habilitada.
// Después de esto, req.institucion.id está garantizado en todas las rutas.
router.use(authGuard, rolGuard("institucion"), institucionGuard);

const erroresDeZod = (error) =>
  error.issues.map((problema) => ({ campo: problema.path.join("."), mensaje: problema.message }));

/** Valida el body con un esquema; si falla, responde 400 y devuelve null. */
function validar(esquema, req, res) {
  const resultado = esquema.safeParse(req.body ?? {});
  if (resultado.success) return resultado.data;
  res.status(400).json({ ok: false, error: "Revisá los datos marcados", campos: erroresDeZod(resultado.error) });
  return null;
}

/** Valida un id de la URL; si es inválido, responde 404 (no existe) y devuelve null. */
function validarId(valor, res) {
  const resultado = esquemaId.safeParse(valor);
  if (resultado.success) return resultado.data;
  res.status(404).json({ ok: false, error: "No existe" });
  return null;
}

function responderError(res, error) {
  if (!(error instanceof ErrorDeInstitucion)) throw error; // 500: lo atrapa app.js
  return res.status(error.status).json({
    ok: false,
    error: error.message,
    campos: error.campo ? [{ campo: error.campo, mensaje: error.message }] : [],
  });
}

router.get("/perfil", async (req, res) => {
  try {
    const datos = await obtenerPerfil(req.institucion.id);
    return res.json({ ok: true, ...datos });
  } catch (error) {
    return responderError(res, error);
  }
});

router.put("/perfil", async (req, res) => {
  const datos = validar(esquemaDatosInstitucion, req, res);
  if (!datos) return;
  try {
    const perfil = await guardarPerfil(req.institucion.id, datos);
    return res.json({ ok: true, perfil });
  } catch (error) {
    return responderError(res, error);
  }
});

router.get("/aulas", async (req, res) => {
  const datos = await listarAulas(req.institucion.id);
  // nivelInstitucion: valor por defecto del desplegable "Nivel" del curso nuevo.
  return res.json({ ok: true, ...datos, nivelInstitucion: req.institucion.nivel });
});

router.post("/aulas", async (req, res) => {
  const datos = validar(esquemaAula, req, res);
  if (!datos) return;
  try {
    const aula = await crearAula(req.institucion.id, datos);
    return res.status(201).json({ ok: true, aula });
  } catch (error) {
    return responderError(res, error);
  }
});

// Alumnos activos de un curso (ficha del curso): apellido, nombre y DNI.
router.get("/aulas/:aulaId/alumnos", async (req, res) => {
  const aulaId = validarId(req.params.aulaId, res);
  if (!aulaId) return;
  try {
    return res.json({ ok: true, alumnos: await listarAlumnosDeAula(req.institucion.id, aulaId) });
  } catch (error) {
    return responderError(res, error);
  }
});

router.delete("/aulas/:aulaId", async (req, res) => {
  const aulaId = validarId(req.params.aulaId, res);
  if (!aulaId) return;
  try {
    await eliminarAula(req.institucion.id, aulaId);
    return res.json({ ok: true });
  } catch (error) {
    return responderError(res, error);
  }
});

// Sección "Materias": las de la institución con sus cursos y docentes a cargo.
router.get("/materias", async (req, res) => {
  return res.json({ ok: true, ...(await listarMaterias(req.institucion.id)) });
});

router.patch("/materias/:materiaId", async (req, res) => {
  const materiaId = validarId(req.params.materiaId, res);
  if (!materiaId) return;
  const datos = validar(esquemaMateria, req, res);
  if (!datos) return;
  try {
    const materia = await renombrarMateria(req.institucion.id, materiaId, datos.materia);
    return res.json({ ok: true, materia });
  } catch (error) {
    return responderError(res, error);
  }
});

router.post("/materias", async (req, res) => {
  const datos = validar(esquemaMateria, req, res);
  if (!datos) return;
  try {
    const materia = await crearMateria(req.institucion.id, datos.materia);
    return res.status(201).json({ ok: true, materia });
  } catch (error) {
    return responderError(res, error);
  }
});

router.delete("/materias/:materiaId", async (req, res) => {
  const materiaId = validarId(req.params.materiaId, res);
  if (!materiaId) return;
  try {
    await eliminarMateria(req.institucion.id, materiaId);
    return res.json({ ok: true });
  } catch (error) {
    return responderError(res, error);
  }
});

router.post("/aulas/:aulaId/materias", async (req, res) => {
  const aulaId = validarId(req.params.aulaId, res);
  if (!aulaId) return;
  const datos = validar(esquemaMateria, req, res);
  if (!datos) return;
  try {
    const materia = await agregarMateria(req.institucion.id, aulaId, datos.materia);
    return res.status(201).json({ ok: true, materia });
  } catch (error) {
    return responderError(res, error);
  }
});

router.delete("/cursadas/:cursadaId", async (req, res) => {
  const cursadaId = validarId(req.params.cursadaId, res);
  if (!cursadaId) return;
  try {
    await quitarMateria(req.institucion.id, cursadaId);
    return res.json({ ok: true });
  } catch (error) {
    return responderError(res, error);
  }
});

router.post("/cursadas/:cursadaId/horarios", async (req, res) => {
  const cursadaId = validarId(req.params.cursadaId, res);
  if (!cursadaId) return;
  const datos = validar(esquemaHorario, req, res);
  if (!datos) return;
  try {
    const horario = await agregarHorario(req.institucion.id, cursadaId, datos);
    return res.status(201).json({ ok: true, horario });
  } catch (error) {
    return responderError(res, error);
  }
});

router.delete("/horarios/:horarioId", async (req, res) => {
  const horarioId = validarId(req.params.horarioId, res);
  if (!horarioId) return;
  try {
    await eliminarHorario(req.institucion.id, horarioId);
    return res.json({ ok: true });
  } catch (error) {
    return responderError(res, error);
  }
});

export default router;