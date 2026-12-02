/**
 * INSTITUCIÓN GUARD — tercer eslabón: authGuard → rolGuard("institucion") → este
 * -----------------------------------------------------------------------------
 * El token dice QUIÉN es el usuario (req.usuario.id), pero las tablas de aulas,
 * materias y cursadas se filtran por institucion_id. Este middleware busca la
 * institución de ese usuario y la deja en req.institucion para que los
 * servicios trabajen SIEMPRE dentro de su propia escuela.
 *
 * También corta si el superadmin la deshabilitó después de emitir el token.
 */

import { prisma } from "../config/prisma.js";

export async function institucionGuard(req, res, next) {
  const institucion = await prisma.instituciones.findUnique({
    where: { usuario_id: req.usuario.id },
    select: { id: true, nombre: true, nivel: true, estado: true },
  });

  if (!institucion || institucion.estado !== "aprobada") {
    return res
      .status(403)
      .json({ ok: false, error: "Tu institución no está habilitada para operar" });
  }

  //nivel: lo usa "Nuevo curso" para preseleccionar el nivel del curso.
  req.institucion = { id: institucion.id, nombre: institucion.nombre, nivel: institucion.nivel };
  return next();
}