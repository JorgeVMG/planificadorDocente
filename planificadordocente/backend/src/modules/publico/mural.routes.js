/**
 * RUTAS PÚBLICAS DEL MURAL — se montan en /api/v1/publico (SIN login)
 * -----------------------------------------------------------------------------
 *   GET /murales?buscar=texto     → cursos que coinciden (hasta 30)
 *   GET /murales/:codigo          → mural del curso, solo lectura
 *   GET /murales/:codigo/qr       → { url, svg } QR del link del mural
 *
 * Ver mural.service.js: qué datos se muestran y cuáles nunca.
 */

import { Router } from "express";
import { esquemaBusqueda, esquemaCodigo } from "./mural.schemas.js";
import { buscarCursos, verMural, qrDelMural, ErrorPublico } from "./mural.service.js";

const router = Router();

function responderError(res, error) {
  if (!(error instanceof ErrorPublico)) throw error; // 500: lo atrapa app.js
  return res.status(error.status).json({ ok: false, error: error.message });
}

/** Un código con formato raro es directamente un mural que no existe. */
function validarCodigo(valor, res) {
  const resultado = esquemaCodigo.safeParse(valor);
  if (resultado.success) return resultado.data;
  res.status(404).json({ ok: false, error: "No encontramos ese mural. Revisá el link o buscá el curso de nuevo." });
  return null;
}

router.get("/murales", async (req, res) => {
  const consulta = esquemaBusqueda.safeParse(req.query);
  if (!consulta.success) {
    return res.status(400).json({ ok: false, error: consulta.error.issues[0].message });
  }
  return res.json({ ok: true, cursos: await buscarCursos(consulta.data.buscar) });
});

router.get("/murales/:codigo", async (req, res) => {
  const codigo = validarCodigo(req.params.codigo, res);
  if (!codigo) return;
  try {
    return res.json({ ok: true, ...(await verMural(codigo)) });
  } catch (error) {
    return responderError(res, error);
  }
});

router.get("/murales/:codigo/qr", async (req, res) => {
  const codigo = validarCodigo(req.params.codigo, res);
  if (!codigo) return;
  try {
    return res.json({ ok: true, ...(await qrDelMural(codigo)) });
  } catch (error) {
    return responderError(res, error);
  }
});

export default router;
