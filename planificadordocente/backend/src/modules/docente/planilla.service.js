/**
 * SERVICIO: PLANILLA COMPLETA DEL CURSO (pestaña "Planilla", solo lectura)
 * -----------------------------------------------------------------------------
 * Todo el seguimiento de una materia en una sola tabla: cada alumno en una
 * fila y, en columnas, la asistencia de cada día, la nota de cada evaluación,
 * el % de asistencia, el promedio y la última anotación del docente.
 *
 * Unifica la planilla que había armado Jorge (el módulo alumnos/, que se
 * eliminó) con las pestañas Alumnos, Asistencia y Notas:
 *   - usa el mismo control de acceso que el resto del aula (cursadaDelDocente);
 *   - arma las columnas de notas igual que la pestaña Notas (por evaluación,
 *     no por actividad: así se ven las notas que carga el docente);
 *   - respeta que las anotaciones son PRIVADAS de quien las escribe.
 * Para cargar o corregir datos están las otras pestañas.
 */

import { prisma } from "../../config/prisma.js";
import { cursadaDelDocente, ORDEN_ALUMNOS } from "./acceso.js";
import { resumirAsistencia, promediar } from "./alumnos.service.js";
import { claveEvaluacion, columnasDeEvaluaciones } from "./notas.service.js";
import { fechaATexto } from "../../utils/fechas.js";

/** GET /docente/cursadas/:id/planilla */
export async function verPlanilla(usuarioId, cursadaId) {
  const { profesorId, cursada } = await cursadaDelDocente(usuarioId, cursadaId);

  const matriculas = await prisma.matriculas.findMany({
    where: { aula_id: cursada.aulaId, fecha_baja: null }, // solo los que siguen en el curso
    orderBy: ORDEN_ALUMNOS,
    select: {
      id: true,
      estudiantes: { select: { nombre: true, apellido: true } },
      asistencias: { where: { cursada_id: cursada.id }, select: { fecha: true, estado: true } },
      notas: {
        where: { cursada_id: cursada.id },
        orderBy: [{ fecha: "asc" }, { id: "asc" }],
        select: { valor: true, tipo_evaluacion: true, periodo: true, fecha: true },
      },
      // Solo la más reciente, y solo las de este docente.
      observaciones: {
        where: { profesor_id: profesorId },
        orderBy: [{ fecha: "desc" }, { id: "desc" }],
        take: 1,
        select: { fecha: true, tipo: true, texto: true },
      },
    },
  });

  // Columnas de asistencia: los días en que se tomó, sin repetir y en orden.
  // ("AAAA-MM-DD" ordena bien como texto.)
  const dias = [...new Set(matriculas.flatMap((m) => m.asistencias.map((a) => fechaATexto(a.fecha))))].sort();

  const alumnos = matriculas.map((m) => {
    const ultima = m.observaciones[0];
    return {
      matriculaId: m.id,
      apellido: m.estudiantes.apellido,
      nombre: m.estudiantes.nombre,
      // { "2026-10-20": "presente", ... } → la celda de cada día
      asistencias: Object.fromEntries(m.asistencias.map((a) => [fechaATexto(a.fecha), a.estado])),
      asistencia: resumirAsistencia(m.asistencias),
      // { "TP 1|2026-10-20": 8.5, ... } → la celda de cada evaluación
      notas: Object.fromEntries(m.notas.map((n) => [claveEvaluacion(n), Number(n.valor)])),
      promedio: promediar(m.notas),
      ultimaObservacion: ultima ? { ...ultima, fecha: fechaATexto(ultima.fecha) } : null,
    };
  });

  return { cursada, dias, evaluaciones: columnasDeEvaluaciones(matriculas), alumnos };
}
