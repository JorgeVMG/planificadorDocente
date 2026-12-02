/**
 * SERVICIO: PLANIFICACIÓN ANUAL DE UNA MATERIA
 * -----------------------------------------------------------------------------
 * La planificación tiene dos partes:
 *   - el ENCABEZADO (tabla planificaciones, migración 005): fundamentación,
 *     objetivos, criterios de evaluación y acreditación, bibliografía;
 *   - los TEMAS, exámenes y TP con su duración en clases (tabla actividades,
 *     ver actividades.service.js).
 * Este archivo maneja el encabezado: una fila por materia, que se crea la
 * primera vez que el docente guarda (upsert).
 */

import { prisma } from "../../config/prisma.js";
import { cursadaDelDocente } from "./acceso.js";
import { avisarAInstitucion } from "../notificaciones/avisar.js";
import { usuarioDeInstitucion } from "../notificaciones/destinatarios.js";

export const SELECCION_PLANIFICACION = {
  fundamentacion: true,
  objetivos: true,
  criterios_acreditacion: true,
  bibliografia: true,
  fecha_actualizacion: true,
};

/** Fila de la base → forma de la API (camelCase). null si todavía no se cargó. */
export function aFormaPlanificacion(fila) {
  if (!fila) return null;
  return {
    fundamentacion: fila.fundamentacion,
    objetivos: fila.objetivos,
    criteriosAcreditacion: fila.criterios_acreditacion,
    bibliografia: fila.bibliografia,
    fechaActualizacion: fila.fecha_actualizacion,
  };
}

/** PUT /docente/cursadas/:id/planificacion */
export async function guardarPlanificacion(usuarioId, cursadaId, datos) {
  const { profesorId, cursada } = await cursadaDelDocente(usuarioId, cursadaId);

  const valores = {
    fundamentacion: datos.fundamentacion,
    objetivos: datos.objetivos,
    criterios_acreditacion: datos.criteriosAcreditacion,
    bibliografia: datos.bibliografia,
  };

  const fila = await prisma.planificaciones.upsert({
    where: { cursada_id: cursada.id },
    create: { cursada_id: cursada.id, ...valores },
    update: { ...valores, fecha_actualizacion: new Date() },
    select: SELECCION_PLANIFICACION,
  });

  await avisarPlanificacion(usuarioId, profesorId, cursada);
  return aFormaPlanificacion(fila);
}

/**
 * Aviso importante a la institución: "X actualizó la planificación de …".
 * Para no llenarle la bandeja si el docente guarda varias veces seguidas, no
 * se repite mientras haya uno SIN LEER de la misma materia de las últimas 24 h.
 */
async function avisarPlanificacion(usuarioId, profesorId, cursada) {
  try {
    const materia = `${cursada.materia} · ${cursada.aula}`;
    const institucion = await usuarioDeInstitucion(cursada.institucionId);
    if (!institucion) return;
    const yaAvisado = await prisma.notificaciones.findFirst({
      where: {
        usuario_id: institucion,
        tipo: "planificacion",
        leido: false,
        titulo: { contains: materia },
        fecha_creacion: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
      select: { id: true },
    });
    if (yaAvisado) return;
    await avisarAInstitucion({
      cursadaId: cursada.id,
      profesorId,
      actorId: usuarioId,
      tipo: "planificacion",
      importancia: "alta",
      titulo: ({ docente, materia: deLaMateria }) => `${docente} actualizó la planificación de ${deLaMateria}`,
      enlace: "/institucion/materias",
    });
  } catch (error) {
    console.error("[planificacion] no se pudo avisar a la institución:", error.message);
  }
}
