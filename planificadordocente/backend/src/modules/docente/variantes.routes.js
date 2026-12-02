/**
 * RUTAS DEL ASISTENTE DE IA (exámenes y TP) — se montan en /api/v1/docente
 * -----------------------------------------------------------------------------
 *   GET  /variantes/estado                    → { disponible, proveedor }
 *   POST /actividades/:id/variantes           → { cantidad, indicaciones? } → propuestas (no se guardan)
 *   POST /actividades/:id/variantes/aceptar   → { titulo, consigna } → guarda la variante aprobada
 *   POST /actividades/:id/revision            → { indicaciones? } → observaciones y versión corregida (no se guarda)
 *   POST /actividades/:id/revision/aplicar    → { consigna } → reemplaza la consigna por la aprobada
 */

import { Router } from "express";
import { authGuard } from "../../middlewares/authGuard.js";
import { rolGuard } from "../../middlewares/rolGuard.js";
import { ErrorDeActividad } from "./actividades.service.js";
import { ErrorDeIA } from "../../utils/ia.js";
import { esquemaId, esquemaPedido, esquemaVariante, esquemaPedidoRevision, esquemaAplicarRevision } from "./variantes.schemas.js";
import { generarVariantes, aceptarVariante, estadoIA, revisarConsigna, aplicarRevision } from "./variantes.service.js";

const router = Router();

router.use(authGuard, rolGuard("profesor"));

function validar(esquema, datos, res) {
  const resultado = esquema.safeParse(datos ?? {});
  if (resultado.success) return resultado.data;
  res.status(400).json({
    ok: false,
    error: "Revisá los datos marcados",
    campos: resultado.error.issues.map((p) => ({ campo: p.path.join("."), mensaje: p.message })),
  });
  return null;
}

function validarId(valor, res) {
  const resultado = esquemaId.safeParse(valor);
  if (resultado.success) return resultado.data;
  res.status(404).json({ ok: false, error: "No existe" });
  return null;
}

function responderError(res, error) {
  if (error instanceof ErrorDeActividad || error instanceof ErrorDeIA) {
    return res.status(error.status).json({ ok: false, error: error.message });
  }
  throw error; // 500: lo atrapa app.js
}

router.get("/variantes/estado", (req, res) => res.json({ ok: true, ...estadoIA() }));

router.post("/actividades/:id/variantes", async (req, res) => {
  const id = validarId(req.params.id, res);
  if (!id) return;
  const datos = validar(esquemaPedido, req.body, res);
  if (!datos) return;
  try {
    return res.json({ ok: true, ...(await generarVariantes(req.usuario.id, id, datos)) });
  } catch (error) {
    return responderError(res, error);
  }
});

router.post("/actividades/:id/variantes/aceptar", async (req, res) => {
  const id = validarId(req.params.id, res);
  if (!id) return;
  const datos = validar(esquemaVariante, req.body, res);
  if (!datos) return;
  try {
    return res.status(201).json({ ok: true, actividad: await aceptarVariante(req.usuario.id, id, datos) });
  } catch (error) {
    return responderError(res, error);
  }
});

router.post("/actividades/:id/revision", async (req, res) => {
  const id = validarId(req.params.id, res);
  if (!id) return;
  const datos = validar(esquemaPedidoRevision, req.body, res);
  if (!datos) return;
  try {
    return res.json({ ok: true, ...(await revisarConsigna(req.usuario.id, id, datos)) });
  } catch (error) {
    return responderError(res, error);
  }
});

router.post("/actividades/:id/revision/aplicar", async (req, res) => {
  const id = validarId(req.params.id, res);
  if (!id) return;
  const datos = validar(esquemaAplicarRevision, req.body, res);
  if (!datos) return;
  try {
    return res.json({ ok: true, actividad: await aplicarRevision(req.usuario.id, id, datos) });
  } catch (error) {
    return responderError(res, error);
  }
});

export default router;
