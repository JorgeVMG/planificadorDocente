/**
 * RUTAS DE PLATAFORMA (solo superadmin) — se montan en /api/v1/plataforma
 * -----------------------------------------------------------------------------
 *   GET   /api/v1/plataforma/instituciones             → listado
 *   POST  /api/v1/plataforma/instituciones             → alta (cuenta + establecimiento)
 *   PATCH /api/v1/plataforma/instituciones/:id/estado  → { habilitada: true | false }
 */

import { Router } from "express";
import { authGuard } from "../../middlewares/authGuard.js";
import { rolGuard } from "../../middlewares/rolGuard.js";
import {
  esquemaNuevaInstitucion,
  esquemaEstadoInstitucion,
  esquemaIdInstitucion,
  esquemaMateriaCatalogo,
  esquemaEstadoMateriaCatalogo,
  esquemaIdMateriaCatalogo,
} from "./plataforma.schemas.js";
import {
  listarInstituciones,
  crearInstitucion,
  cambiarEstadoInstitucion,
  ErrorDePlataforma,
  listarMateriasCatalogo,
  agregarMateriaCatalogo,
  cambiarEstadoMateriaCatalogo,
} from "./plataforma.service.js";

const router = Router();

// router.use(...) aplica los guards a TODAS las rutas de este archivo.
// Así es imposible agregar un endpoint nuevo y olvidarse de protegerlo.
router.use(authGuard, rolGuard("superadmin"));

/** Pasa los errores de Zod a [{ campo, mensaje }], igual que en auth. */
const erroresDeZod = (error) =>
  error.issues.map((problema) => ({
    campo: problema.path.join("."),
    mensaje: problema.message,
  }));

/** Traduce un ErrorDePlataforma a la respuesta HTTP; cualquier otro error sigue de largo. */
function responderError(res, error) {
  if (!(error instanceof ErrorDePlataforma)) throw error; // 500: lo atrapa app.js
  return res.status(error.status).json({
    ok: false,
    error: error.message,
    campos: error.campo ? [{ campo: error.campo, mensaje: error.message }] : [],
  });
}

router.get("/instituciones", async (req, res) => {
  const instituciones = await listarInstituciones();
  return res.json({ ok: true, instituciones });
});

router.get("/materias", async (_req, res) => res.json({ ok: true, materias: await listarMateriasCatalogo() }));
router.post("/materias", async (req, res) => {
  const parsed = esquemaMateriaCatalogo.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ ok: false, error: "Revisá el nombre", campos: erroresDeZod(parsed.error) });
  try { return res.status(201).json({ ok: true, materia: await agregarMateriaCatalogo(parsed.data.nombre) }); }
  catch (error) { return responderError(res, error); }
});
router.patch("/materias/:id/estado", async (req, res) => {
  const id = esquemaIdMateriaCatalogo.safeParse(req.params.id);
  const body = esquemaEstadoMateriaCatalogo.safeParse(req.body ?? {});
  if (!id.success || !body.success) return res.status(400).json({ ok: false, error: "Datos inválidos", campos: [...(id.success ? [] : [{ campo: "id", mensaje: "Id inválido" }]), ...(body.success ? [] : erroresDeZod(body.error))] });
  try { return res.json({ ok: true, materia: await cambiarEstadoMateriaCatalogo(id.data, body.data.activa) }); }
  catch (error) { return responderError(res, error); }
});

router.post("/instituciones", async (req, res) => {
  const resultado = esquemaNuevaInstitucion.safeParse(req.body ?? {});
  if (!resultado.success) {
    return res
      .status(400)
      .json({ ok: false, error: "Revisá los datos marcados", campos: erroresDeZod(resultado.error) });
  }

  try {
    // req.usuario.id lo dejó authGuard: es el superadmin que está haciendo el alta.
    const institucion = await crearInstitucion(resultado.data, req.usuario.id);
    return res.status(201).json({ ok: true, institucion });
  } catch (error) {
    return responderError(res, error);
  }
});

router.patch("/instituciones/:id/estado", async (req, res) => {
  const id = esquemaIdInstitucion.safeParse(req.params.id);
  const cuerpo = esquemaEstadoInstitucion.safeParse(req.body ?? {});

  if (!id.success || !cuerpo.success) {
    const campos = [
      // el id viene de la URL, no de un campo del body: le ponemos nombre a mano
      ...(id.success ? [] : [{ campo: "id", mensaje: id.error.issues[0].message }]),
      ...(cuerpo.success ? [] : erroresDeZod(cuerpo.error)),
    ];
    return res.status(400).json({ ok: false, error: campos[0]?.mensaje ?? "Datos inválidos", campos });
  }

  try {
    const institucion = await cambiarEstadoInstitucion(id.data, cuerpo.data.habilitada);
    return res.json({ ok: true, institucion });
  } catch (error) {
    return responderError(res, error);
  }
});

export default router;
