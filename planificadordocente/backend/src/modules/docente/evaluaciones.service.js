/**
 * SERVICIO: EXÁMENES Y TRABAJOS PRÁCTICOS DEL DOCENTE (sección "Exámenes y TP")
 * -----------------------------------------------------------------------------
 * GET /docente/evaluaciones → todos los exámenes y TP de las materias que dicta
 * (como titular o suplente), de todas sus instituciones, en una sola lista.
 * Desde esa sección el docente los controla y actualiza con el asistente de IA
 * (variantes.service.js); la carga sigue estando en la planificación de cada
 * materia.
 *
 * Los campos de la actividad usan los mismos nombres que GET /docente/cursadas/:id
 * (duracion_clases, actividad_referencia_id...) para que el frontend use los
 * mismos componentes de edición en las dos pantallas.
 */

import { prisma } from "../../config/prisma.js";
import { fechaATexto } from "../../utils/fechas.js";

export class ErrorDeEvaluaciones extends Error {
  constructor(mensaje, status = 400) {
    super(mensaje);
    this.name = "ErrorDeEvaluaciones";
    this.status = status;
  }
}

export async function listarEvaluaciones(usuarioId) {
  const profesor = await prisma.profesores.findUnique({ where: { usuario_id: usuarioId }, select: { id: true } });
  if (!profesor) throw new ErrorDeEvaluaciones("Tu cuenta no tiene un perfil de docente", 403);

  const filas = await prisma.actividades.findMany({
    where: {
      tipo: { in: ["examen", "trabajo_practico"] },
      cursadas: { OR: [{ profesor_id: profesor.id }, { profesor_suplente_id: profesor.id }] },
    },
    select: {
      id: true,
      cursada_id: true,
      tipo: true,
      titulo: true,
      descripcion: true,
      contenido: true,
      fecha: true,
      orden: true,
      duracion_clases: true,
      generado_por_ia: true,
      actividad_referencia_id: true,
      _count: { select: { adjuntos: true } },
      cursadas: {
        select: {
          materias: { select: { nombre: true } },
          aulas: { select: { nombre: true, instituciones: { select: { nombre: true } } } },
        },
      },
    },
    // Sin fecha primero en MariaDB; la pantalla igual los agrupa por fecha.
    orderBy: [{ fecha: "asc" }, { id: "asc" }],
  });

  return filas.map((a) => ({
    id: a.id,
    cursadaId: a.cursada_id,
    tipo: a.tipo,
    titulo: a.titulo,
    descripcion: a.descripcion,
    contenido: a.contenido,
    fecha: a.fecha ? fechaATexto(a.fecha) : null,
    orden: a.orden,
    duracion_clases: a.duracion_clases,
    generado_por_ia: a.generado_por_ia,
    actividad_referencia_id: a.actividad_referencia_id,
    cantidadAdjuntos: a._count.adjuntos,
    materia: a.cursadas.materias.nombre,
    aula: a.cursadas.aulas.nombre,
    institucion: a.cursadas.aulas.instituciones.nombre,
  }));
}
