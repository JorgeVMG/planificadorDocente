/**
 * RUTAS DEL PERFIL DEL DOCENTE — se montan en /api/v1/docente/perfil
 * -----------------------------------------------------------------------------
 *   GET /  → sus datos personales
 *   PUT /  → datos personales y fechas/situación de revista de sus cursos
 *
 * PUT (y no PATCH) porque el formulario manda SIEMPRE todos los campos: un
 * campo vacío significa "borrarlo", no "dejarlo como estaba".
 */

import { Router } from "express";
import { authGuard } from "../../middlewares/authGuard.js";
import { rolGuard } from "../../middlewares/rolGuard.js";
import { esquemaPerfil } from "./perfil.schemas.js";
import { verPerfil, actualizarPerfil, ErrorDePerfil } from "./perfil.service.js";

const router = Router();

router.use(authGuard, rolGuard("profesor"));

function responderError(res, error) {
  if (!(error instanceof ErrorDePerfil)) throw error; // 500: lo atrapa app.js
  return res.status(error.status).json({ ok: false, error: error.message, campos: [] });
}

router.get("/", async (req, res) => {
  try {
    return res.json({ ok: true, perfil: await verPerfil(req.usuario.id) });
  } catch (error) {
    return responderError(res, error);
  }
});

router.put("/", async (req, res) => {
  const resultado = esquemaPerfil.safeParse(req.body ?? {});
  if (!resultado.success) {
    return res.status(400).json({
      ok: false,
      error: "Revisá los datos marcados",
      campos: resultado.error.issues.map((p) => ({ campo: p.path.join("."), mensaje: p.message })),
    });
  }
  try {
    return res.json({ ok: true, perfil: await actualizarPerfil(req.usuario.id, resultado.data) });
  } catch (error) {
    return responderError(res, error);
  }
});

export default router;
