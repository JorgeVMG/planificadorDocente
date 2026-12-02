import path from "node:path";
import { Router } from "express";
import express from "express";
import { authGuard } from "../../middlewares/authGuard.js";
import { rolGuard } from "../../middlewares/rolGuard.js";
import {
  esquemaIdAdjunto,
  TAMANO_MAXIMO_ADJUNTO,
} from "./adjuntos.schemas.js";
import {
  ErrorDeAdjunto,
  subirAdjuntoActividad,
  listarAdjuntosActividad,
  obtenerAdjuntoParaDescarga,
  eliminarAdjunto,
} from "./adjuntos.service.js";

const router = Router();

// Este módulo también exige un usuario autenticado con rol profesor.
router.use(authGuard, rolGuard("profesor"));

function validarId(valor, res) {
  const resultado = esquemaIdAdjunto.safeParse(valor);

  if (!resultado.success) {
    res.status(400).json({
      ok: false,
      error: "El identificador debe ser un entero positivo",
    });
    return null;
  }

  return resultado.data;
}

function responderError(res, error, next) {
  if (error instanceof ErrorDeAdjunto) {
    return res.status(error.status).json({
      ok: false,
      error: error.message,
    });
  }

  // Los errores inesperados llegan al manejador central de app.js.
  return next(error);
}

/**
 * POST /api/v1/docente/actividades/:id/adjuntos
 *
 * Recibe el archivo como cuerpo binario application/octet-stream.
 * El frontend debe enviar X-File-Name con el nombre codificado
 * mediante encodeURIComponent(nombreArchivo).
 */
router.post(
  "/actividades/:id/adjuntos",
  express.raw({
    type: "application/octet-stream",
    limit: TAMANO_MAXIMO_ADJUNTO,
  }),
  async (req, res, next) => {
    const actividadId = validarId(req.params.id, res);
    if (!actividadId) return;

    let nombreArchivo;

    try {
      const nombreCodificado = req.get("X-File-Name");

      if (!nombreCodificado) {
        return res.status(400).json({
          ok: false,
          error: "Falta el nombre del archivo",
        });
      }

      try {
        nombreArchivo = decodeURIComponent(nombreCodificado);
      } catch {
        return res.status(400).json({
          ok: false,
          error: "El nombre del archivo no tiene una codificación válida",
        });
      }

      const adjunto = await subirAdjuntoActividad(
        req.usuario.id,
        actividadId,
        nombreArchivo,
        req.body
      );

      return res.status(201).json({
        ok: true,
        mensaje: "Archivo adjuntado correctamente",
        adjunto,
      });
    } catch (error) {
      return responderError(res, error, next);
    }
  }
);

/** GET /api/v1/docente/actividades/:id/adjuntos */
router.get("/actividades/:id/adjuntos", async (req, res, next) => {
  const actividadId = validarId(req.params.id, res);
  if (!actividadId) return;

  try {
    const adjuntos = await listarAdjuntosActividad(
      req.usuario.id,
      actividadId
    );

    return res.json({ ok: true, adjuntos });
  } catch (error) {
    return responderError(res, error, next);
  }
});

/** GET /api/v1/docente/adjuntos/:id/descarga */
router.get("/adjuntos/:id/descarga", async (req, res, next) => {
  const adjuntoId = validarId(req.params.id, res);
  if (!adjuntoId) return;

  try {
    const adjunto = await obtenerAdjuntoParaDescarga(
      req.usuario.id,
      adjuntoId
    );

    res.setHeader("X-Content-Type-Options", "nosniff");

    return res.download(
      adjunto.rutaFisica,
      adjunto.nombreArchivo,
      (error) => {
        if (error && !res.headersSent) {
          next(error);
        }
      }
    );
  } catch (error) {
    return responderError(res, error, next);
  }
});

/**
 * DELETE /api/v1/docente/adjuntos/:id
 * Elimina el registro y su archivo físico.
 */
router.delete("/adjuntos/:id", async (req, res, next) => {
  const adjuntoId = validarId(req.params.id, res);
  if (!adjuntoId) return;

  try {
    const resultado = await eliminarAdjunto(
      req.usuario.id,
      adjuntoId
    );

    return res.status(200).json(resultado);
  } catch (error) {
    return responderError(res, error, next);
  }
});

/**
 * GET /api/v1/docente/adjuntos/:id/visualizar
 * Abre el archivo en el navegador cuando el formato es compatible.
 */
router.get("/adjuntos/:id/visualizar", async (req, res, next) => {
  const adjuntoId = validarId(req.params.id, res);
  if (!adjuntoId) return;

  try {
    const adjunto = await obtenerAdjuntoParaDescarga(
      req.usuario.id,
      adjuntoId
    );

    const extension = path.extname(adjunto.nombreArchivo).toLowerCase();

    const tiposPermitidos = {
      ".pdf": "application/pdf",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".png": "image/png",
      ".webp": "image/webp",
    };

    const tipo = tiposPermitidos[extension];

    if (!tipo) {
      return res.status(415).json({
        ok: false,
        error: "Este formato no se puede visualizar directamente en el navegador.",
      });
    }

    res.setHeader("Content-Type", tipo);
    res.setHeader("Content-Disposition", "inline");
    res.setHeader("X-Content-Type-Options", "nosniff");

    return res.sendFile(adjunto.rutaFisica, (error) => {
      if (error && !res.headersSent) {
        next(error);
      }
    });
  } catch (error) {
    return responderError(res, error, next);
  }
});

export default router;
