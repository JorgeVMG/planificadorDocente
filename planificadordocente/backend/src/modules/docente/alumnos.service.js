/**
 * SERVICIO: ALUMNOS DEL CURSO Y ANOTACIONES DEL DOCENTE
 * -----------------------------------------------------------------------------
 * Cómo está guardado un alumno en la base (esquema v2):
 *
 *   estudiantes  → la PERSONA (nombre, DNI). Pertenece a una institución.
 *   matriculas   → su inscripción en un CURSO (aula), con fecha de alta y baja.
 *
 * Las materias de un mismo curso comparten a los alumnos: si el docente de
 * Matemática de 3° B agrega a un alumno, también lo ve el de Lengua de 3° B.
 * Es lo mismo que pasa en una escuela real (el curso es uno solo).
 *
 * Asistencias y notas se atan a la MATRÍCULA, no a la persona: si un alumno se
 * cambia de curso, sus registros anteriores no se mezclan con los nuevos.
 *
 * Las anotaciones (tabla observaciones) son PRIVADAS del docente que las
 * escribe: cada docente ve solo las suyas.
 */

import { prisma } from "../../config/prisma.js";
import { cursadaDelDocente, ErrorDelAula, ORDEN_ALUMNOS } from "./acceso.js";
import { hoyArgentina, textoAFecha, fechaATexto } from "../../utils/fechas.js";

/** Resumen de asistencia de un alumno en ESTA materia. (Lo usa también la pestaña Planilla.) */
export function resumirAsistencia(asistencias) {
  const cuenta = { presente: 0, ausente: 0, tarde: 0, justificado: 0 };
  for (const { estado } of asistencias) cuenta[estado] += 1;
  const total = asistencias.length;
  // Llegar tarde cuenta como asistencia; la falta justificada no (pero se ve aparte).
  const porcentaje = total === 0 ? null : Math.round(((cuenta.presente + cuenta.tarde) / total) * 100);
  return { ...cuenta, total, porcentaje };
}

/** Promedio de las notas de ESTA materia, con dos decimales (o null si no hay notas). */
export function promediar(notas) {
  if (notas.length === 0) return null;
  // valor es DECIMAL en la base: Prisma lo devuelve como objeto Decimal → Number().
  const suma = notas.reduce((total, nota) => total + Number(nota.valor), 0);
  return Math.round((suma / notas.length) * 100) / 100;
}

/**
 * GET /docente/cursadas/:id/alumnos
 * La planilla completa: cada alumno activo del curso con su asistencia,
 * su promedio y las anotaciones de este docente.
 */
export async function listarAlumnos(usuarioId, cursadaId) {
  const { profesorId, cursada } = await cursadaDelDocente(usuarioId, cursadaId);

  const matriculas = await prisma.matriculas.findMany({
    where: { aula_id: cursada.aulaId, fecha_baja: null }, // solo los que siguen en el curso
    orderBy: ORDEN_ALUMNOS,
    select: {
      id: true,
      estudiantes: { select: { nombre: true, apellido: true, dni: true, contacto_tutor: true } },
      asistencias: { where: { cursada_id: cursada.id }, select: { estado: true } },
      notas: { where: { cursada_id: cursada.id }, select: { valor: true } },
      observaciones: {
        where: { profesor_id: profesorId },
        orderBy: [{ fecha: "desc" }, { id: "desc" }],
        select: { id: true, fecha: true, tipo: true, texto: true },
      },
    },
  });

  const alumnos = matriculas.map((m) => ({
    matriculaId: m.id,
    apellido: m.estudiantes.apellido,
    nombre: m.estudiantes.nombre,
    dni: m.estudiantes.dni,
    contactoTutor: m.estudiantes.contacto_tutor,
    asistencia: resumirAsistencia(m.asistencias),
    promedio: promediar(m.notas),
    observaciones: m.observaciones.map((o) => ({ ...o, fecha: fechaATexto(o.fecha) })),
  }));

  return { cursada, alumnos };
}

/**
 * POST /docente/cursadas/:id/alumnos
 * Agrega un alumno al curso. Si vino DNI y ese alumno ya existe en la
 * institución (por ejemplo, lo cargó otro docente), se reutiliza la persona y
 * solo se crea la matrícula. Todo va en una transacción: o se hacen los dos
 * pasos o ninguno.
 */
export async function agregarAlumno(usuarioId, cursadaId, datos) {
  const { cursada } = await cursadaDelDocente(usuarioId, cursadaId);

  return prisma.$transaction(async (tx) => {
    // 1) La persona: ¿ya existe en esta institución?
    let estudiante = null;
    if (datos.dni) {
      estudiante = await tx.estudiantes.findUnique({
        where: { institucion_id_dni: { institucion_id: cursada.institucionId, dni: datos.dni } },
      });
    }
    if (!estudiante) {
      estudiante = await tx.estudiantes.create({
        data: {
          institucion_id: cursada.institucionId,
          apellido: datos.apellido,
          nombre: datos.nombre,
          dni: datos.dni ?? null,
          contacto_tutor: datos.contactoTutor ?? null,
        },
      });
    }

    // 2) La inscripción en el curso.
    const matricula = await tx.matriculas.findUnique({
      where: { estudiante_id_aula_id: { estudiante_id: estudiante.id, aula_id: cursada.aulaId } },
    });

    if (matricula && matricula.fecha_baja === null) {
      throw new ErrorDelAula("Ese alumno ya está en el curso", { status: 409, campo: "dni" });
    }

    if (matricula) {
      // Había sido dado de baja: se reincorpora (conserva su historial).
      await tx.matriculas.update({ where: { id: matricula.id }, data: { fecha_baja: null } });
      return { matriculaId: matricula.id, reincorporado: true };
    }

    const nueva = await tx.matriculas.create({
      data: {
        institucion_id: cursada.institucionId,
        estudiante_id: estudiante.id,
        aula_id: cursada.aulaId,
        fecha_alta: textoAFecha(hoyArgentina()),
      },
    });
    return { matriculaId: nueva.id, reincorporado: false };
  });
}

/**
 * DELETE /docente/cursadas/:id/alumnos/:matriculaId
 * No se borra: se le pone fecha de baja. Sus notas y asistencias quedan
 * guardadas (la base además no deja borrar una matrícula con historial).
 */
export async function darDeBaja(usuarioId, cursadaId, matriculaId) {
  const { cursada } = await cursadaDelDocente(usuarioId, cursadaId);

  const matricula = await prisma.matriculas.findFirst({
    where: { id: matriculaId, aula_id: cursada.aulaId, fecha_baja: null },
    select: { id: true },
  });
  if (!matricula) throw new ErrorDelAula("El alumno no está en este curso", { status: 404 });

  await prisma.matriculas.update({
    where: { id: matricula.id },
    data: { fecha_baja: textoAFecha(hoyArgentina()) },
  });
}

/** Comprueba que la matrícula sea de un alumno activo de este curso. */
export async function exigirMatriculaDelCurso(aulaId, matriculaId) {
  const matricula = await prisma.matriculas.findFirst({
    where: { id: matriculaId, aula_id: aulaId, fecha_baja: null },
    select: { id: true },
  });
  if (!matricula) throw new ErrorDelAula("El alumno no está en este curso", { status: 404, campo: "matriculaId" });
}

/** POST /docente/cursadas/:id/observaciones — anotación privada sobre un alumno. */
export async function agregarObservacion(usuarioId, cursadaId, datos) {
  const { profesorId, cursada } = await cursadaDelDocente(usuarioId, cursadaId);
  await exigirMatriculaDelCurso(cursada.aulaId, datos.matriculaId);

  const observacion = await prisma.observaciones.create({
    data: {
      matricula_id: datos.matriculaId,
      profesor_id: profesorId,
      fecha: textoAFecha(hoyArgentina()),
      tipo: datos.tipo ?? null,
      texto: datos.texto,
    },
    select: { id: true },
  });
  return observacion;
}

/** DELETE /docente/cursadas/:id/observaciones/:observacionId — solo las propias. */
export async function eliminarObservacion(usuarioId, cursadaId, observacionId) {
  const { profesorId, cursada } = await cursadaDelDocente(usuarioId, cursadaId);

  const observacion = await prisma.observaciones.findFirst({
    where: { id: observacionId, profesor_id: profesorId, matriculas: { aula_id: cursada.aulaId } },
    select: { id: true },
  });
  if (!observacion) throw new ErrorDelAula("La anotación no existe", { status: 404 });

  await prisma.observaciones.delete({ where: { id: observacion.id } });
}
