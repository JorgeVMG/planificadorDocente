/**
 * RUTAS DEL DOCENTE — se montan en /api/v1/docente
 * -----------------------------------------------------------------------------
 *   GET  /invitaciones/:codigo            → qué materia es y en qué situación está el docente
 *   POST /invitaciones/:codigo/solicitud  → { mensaje? }  pide acceso a esa materia
 *   GET  /cursadas                        → las materias que dicta (con horarios)
 *   GET  /solicitudes                     → "Mis postulaciones": pedidos pendientes, rechazados y suplencias aceptadas
 *   DELETE /solicitudes/:id               → retira un pedido propio pendiente (o descarta uno rechazado)
 *   GET  /horarios?dia=lunes              → sus bloques horarios, en lista plana (aporte de Jorge)
 *
 *   "Mis aulas → Explorar" (postularse sin link):
 *   GET  /instituciones                   → TODAS las instituciones aprobadas (con cursos y materias libres)
 *   GET  /instituciones?buscar=texto      → hasta 10 que coinciden (autocompletado)
 *        &nivel=tecnico&libres=1          → filtros por nivel y "solo con materias libres"
 *   GET  /instituciones/:id/cursos        → sus cursos con materias y la situación del docente
 *   POST /cursadas/:id/solicitud          → { mensaje?, tipo? }  tipo "titular" (por defecto; si la
 *                                           materia tiene docente queda "a futuro") o "suplente"
 *
 *   Invitaciones de una institución ("propuestas"):
 *   GET  /propuestas                      → las que esperan su respuesta
 *   POST /propuestas/:id/aceptar          → queda como titular
 *   POST /propuestas/:id/rechazar
 */

import { Router } from "express";
import { authGuard } from "../../middlewares/authGuard.js";
import { rolGuard } from "../../middlewares/rolGuard.js";
import {
  esquemaCodigo,
  esquemaSolicitud,
  esquemaHorariosQuery,
  esquemaId,
  esquemaBusqueda,
} from "./docente.schemas.js";
import {
  verInvitacion,
  solicitarCursada,
  solicitarCursadaPorId,
  buscarInstituciones,
  cursosDeInstitucion,
  listarPropuestas,
  aceptarPropuesta,
  rechazarPropuesta,
  listarMisCursadas,
  listarMisSolicitudes,
  retirarSolicitud,
  listarHorariosDocente,
  ErrorDeDocente,
} from "./docente.service.js";

const router = Router();

// Solo cuentas de tipo "profesor" con token válido.
router.use(authGuard, rolGuard("profesor"));

function responderError(res, error) {
  if (!(error instanceof ErrorDeDocente)) throw error; // 500: lo atrapa app.js
  return res.status(error.status).json({
    ok: false,
    error: error.message,
    campos: error.campo ? [{ campo: error.campo, mensaje: error.message }] : [],
  });
}

/** Un código con formato raro es directamente un link que no existe: 404. */
function validarCodigo(valor, res) {
  const resultado = esquemaCodigo.safeParse(valor);
  if (resultado.success) return resultado.data;
  res.status(404).json({ ok: false, error: "El link no es válido o la materia ya no existe" });
  return null;
}

router.get("/invitaciones/:codigo", async (req, res) => {
  const codigo = validarCodigo(req.params.codigo, res);
  if (!codigo) return;
  try {
    const invitacion = await verInvitacion(req.usuario.id, codigo);
    return res.json({ ok: true, invitacion });
  } catch (error) {
    return responderError(res, error);
  }
});

/** Un id con formato raro es algo que no existe: 404 con el mensaje que corresponda. */
function validarId(valor, res, mensaje) {
  const resultado = esquemaId.safeParse(valor);
  if (resultado.success) return resultado.data;
  res.status(404).json({ ok: false, error: mensaje });
  return null;
}

/** Valida el { mensaje?, tipo? } del pedido; si está mal, responde 400 y devuelve null. */
function validarSolicitud(cuerpo, res) {
  const resultado = esquemaSolicitud.safeParse(cuerpo ?? {});
  if (resultado.success) return resultado.data;
  res.status(400).json({
    ok: false,
    error: "Revisá los datos marcados",
    campos: resultado.error.issues.map((p) => ({ campo: p.path.join("."), mensaje: p.message })),
  });
  return null;
}

router.post("/invitaciones/:codigo/solicitud", async (req, res) => {
  const codigo = validarCodigo(req.params.codigo, res);
  if (!codigo) return;
  const datos = validarSolicitud(req.body, res);
  if (!datos) return;
  try {
    const invitacion = await solicitarCursada(req.usuario.id, codigo, datos.mensaje);
    return res.status(201).json({ ok: true, invitacion });
  } catch (error) {
    return responderError(res, error);
  }
});

// --- "Mis aulas → Explorar" -------------------------------------------------

router.get("/instituciones", async (req, res) => {
  const resultado = esquemaBusqueda.safeParse(req.query);
  if (!resultado.success) {
    return res.status(400).json({
      ok: false,
      error: resultado.error.issues[0].message,
      campos: resultado.error.issues.map((p) => ({ campo: p.path.join("."), mensaje: p.message })),
    });
  }
  const { buscar, nivel, libres } = resultado.data;
  return res.json({ ok: true, instituciones: await buscarInstituciones(buscar, { nivel, libres }) });
});

router.get("/instituciones/:id/cursos", async (req, res) => {
  const id = validarId(req.params.id, res, "La institución no existe");
  if (!id) return;
  try {
    return res.json({ ok: true, ...(await cursosDeInstitucion(req.usuario.id, id)) });
  } catch (error) {
    return responderError(res, error);
  }
});

router.post("/cursadas/:id/solicitud", async (req, res) => {
  const id = validarId(req.params.id, res, "La materia no existe");
  if (!id) return;
  const datos = validarSolicitud(req.body, res);
  if (!datos) return;
  try {
    const cursada = await solicitarCursadaPorId(req.usuario.id, id, datos.mensaje, datos.tipo);
    return res.status(201).json({ ok: true, cursada });
  } catch (error) {
    return responderError(res, error);
  }
});

// --- Invitaciones de instituciones ("propuestas") ----------------------------

router.get("/propuestas", async (req, res) => {
  try {
    return res.json({ ok: true, propuestas: await listarPropuestas(req.usuario.id) });
  } catch (error) {
    return responderError(res, error);
  }
});

router.post("/propuestas/:id/aceptar", async (req, res) => {
  const id = validarId(req.params.id, res, "La invitación no existe");
  if (!id) return;
  try {
    return res.json({ ok: true, ...(await aceptarPropuesta(req.usuario.id, id)) });
  } catch (error) {
    return responderError(res, error);
  }
});

router.post("/propuestas/:id/rechazar", async (req, res) => {
  const id = validarId(req.params.id, res, "La invitación no existe");
  if (!id) return;
  try {
    await rechazarPropuesta(req.usuario.id, id);
    return res.json({ ok: true });
  } catch (error) {
    return responderError(res, error);
  }
});

router.get("/cursadas", async (req, res) => {
  try {
    return res.json({ ok: true, cursadas: await listarMisCursadas(req.usuario.id) });
  } catch (error) {
    return responderError(res, error);
  }
});

router.get("/solicitudes", async (req, res) => {
  try {
    return res.json({ ok: true, solicitudes: await listarMisSolicitudes(req.usuario.id) });
  } catch (error) {
    return responderError(res, error);
  }
});

router.delete("/solicitudes/:id", async (req, res) => {
  const id = validarId(req.params.id, res, "El pedido no existe");
  if (!id) return;
  try {
    await retirarSolicitud(req.usuario.id, id);
    return res.json({ ok: true });
  } catch (error) {
    return responderError(res, error);
  }
});

router.get("/horarios", async (req, res) => {
  const resultado = esquemaHorariosQuery.safeParse(req.query);
  if (!resultado.success) {
    return res.status(400).json({
      ok: false,
      error: "Día inválido",
      campos: resultado.error.issues.map((p) => ({ campo: p.path.join("."), mensaje: p.message })),
    });
  }
  try {
    const datos = await listarHorariosDocente(req.usuario.id, resultado.data.dia);
    return res.json({ ok: true, ...datos });
  } catch (error) {
    return responderError(res, error);
  }
});

export default router;