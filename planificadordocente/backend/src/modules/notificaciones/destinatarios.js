/**
 * ¿A QUÉ CUENTA (usuario) LE LLEGA EL AVISO?
 * -----------------------------------------------------------------------------
 * Las notificaciones se guardan por usuario_id. La institución tiene UNA cuenta
 * (instituciones.usuario_id) y cada docente la suya (profesores.usuario_id).
 * Devuelven null si no la encuentran: notificar() descarta los null.
 */

import { prisma } from "../../config/prisma.js";

export async function usuarioDeInstitucion(institucionId) {
  if (!institucionId) return null;
  const fila = await prisma.instituciones.findUnique({ where: { id: institucionId }, select: { usuario_id: true } });
  return fila?.usuario_id ?? null;
}

export async function usuarioDeProfesor(profesorId) {
  if (!profesorId) return null;
  const fila = await prisma.profesores.findUnique({ where: { id: profesorId }, select: { usuario_id: true } });
  return fila?.usuario_id ?? null;
}

/** Nombre y apellido del docente, para el texto de los avisos ("Ana Gómez pidió…"). */
export async function nombreDeProfesor(profesorId) {
  if (!profesorId) return "Un docente";
  const fila = await prisma.profesores.findUnique({ where: { id: profesorId }, select: { nombre: true, apellido: true } });
  return fila ? `${fila.nombre} ${fila.apellido}` : "Un docente";
}

/** La materia y el curso de una cursada ("Matemática · 3° B") y su institución. */
export async function datosDeCursada(cursadaId) {
  const fila = await prisma.cursadas.findUnique({
    where: { id: cursadaId },
    select: { institucion_id: true, materias: { select: { nombre: true } }, aulas: { select: { nombre: true } } },
  });
  if (!fila) return null;
  return { institucionId: fila.institucion_id, materia: `${fila.materias.nombre} · ${fila.aulas.nombre}` };
}
