/**
 * SERVICIO: NOTAS (calificaciones)
 * -----------------------------------------------------------------------------
 * El docente carga las notas de a una "evaluación" por vez: le pone un nombre
 * ("TP 1", "Prueba de fracciones"), una fecha y la nota de cada alumno. En la
 * tabla notas eso queda como una fila por alumno con tipo_evaluacion y fecha.
 *
 * Para dibujar la planilla (alumnos en filas, evaluaciones en columnas) la API
 * ya devuelve las dos cosas armadas:
 *   evaluaciones → las columnas, ordenadas por fecha
 *   alumnos[].notas[clave] → la celda de cada alumno en cada columna
 */

import { prisma } from "../../config/prisma.js";
import { cursadaDelDocente, ErrorDelAula, ORDEN_ALUMNOS } from "./acceso.js";
import { promediar } from "./alumnos.service.js";
import { textoAFecha, fechaATexto, hoyArgentina } from "../../utils/fechas.js";

/** Identifica una evaluación (una columna): mismo nombre y misma fecha. */
export const claveEvaluacion = (nota) => `${nota.tipo_evaluacion ?? "Nota"}|${fechaATexto(nota.fecha) ?? ""}`;

/**
 * Las columnas de la planilla: una por evaluación, ordenadas por fecha.
 * Recibe las matrículas con sus notas; un Map evita repetir la misma
 * evaluación por cada alumno. La usan las pestañas Notas y Planilla.
 */
export function columnasDeEvaluaciones(matriculas) {
  const evaluaciones = new Map();
  for (const m of matriculas) {
    for (const nota of m.notas) {
      const clave = claveEvaluacion(nota);
      if (!evaluaciones.has(clave)) {
        evaluaciones.set(clave, {
          clave,
          tipoEvaluacion: nota.tipo_evaluacion ?? "Nota",
          fecha: fechaATexto(nota.fecha),
          periodo: nota.periodo,
        });
      }
    }
  }
  return [...evaluaciones.values()].sort((a, b) => (a.fecha ?? "").localeCompare(b.fecha ?? ""));
}

/** GET /docente/cursadas/:id/notas */
export async function verNotas(usuarioId, cursadaId) {
  const { cursada } = await cursadaDelDocente(usuarioId, cursadaId);

  const matriculas = await prisma.matriculas.findMany({
    where: { aula_id: cursada.aulaId, fecha_baja: null },
    orderBy: ORDEN_ALUMNOS,
    select: {
      id: true,
      estudiantes: { select: { nombre: true, apellido: true } },
      notas: {
        where: { cursada_id: cursada.id },
        orderBy: [{ fecha: "asc" }, { id: "asc" }],
        select: { id: true, valor: true, tipo_evaluacion: true, periodo: true, fecha: true },
      },
    },
  });

  const alumnos = matriculas.map((m) => ({
    matriculaId: m.id,
    apellido: m.estudiantes.apellido,
    nombre: m.estudiantes.nombre,
    // { "TP 1|2026-10-20": { id, valor } , ... }
    notas: Object.fromEntries(m.notas.map((n) => [claveEvaluacion(n), { id: n.id, valor: Number(n.valor) }])),
    promedio: promediar(m.notas),
  }));

  return { cursada, evaluaciones: columnasDeEvaluaciones(matriculas), alumnos };
}

/**
 * POST /docente/cursadas/:id/notas
 * { tipoEvaluacion, periodo?, fecha, notas: [{ matriculaId, valor }] }
 */
export async function cargarEvaluacion(usuarioId, cursadaId, datos) {
  const { cursada } = await cursadaDelDocente(usuarioId, cursadaId);
  const ids = datos.notas.map((n) => n.matriculaId);

  // Igual que la asistencia: no se califica una evaluación que todavía no se tomó.
  // (Comparar "AAAA-MM-DD" como texto ordena bien las fechas.)
  if (datos.fecha > hoyArgentina()) {
    throw new ErrorDelAula("La fecha de la evaluación no puede ser posterior a hoy", { status: 400, campo: "fecha" });
  }

  // Mismo control que en asistencia: alumnos activos del curso, sin repetir.
  const validas = await prisma.matriculas.count({
    where: { id: { in: ids }, aula_id: cursada.aulaId, fecha_baja: null },
  });
  if (validas !== ids.length || new Set(ids).size !== ids.length) {
    throw new ErrorDelAula("Hay alumnos repetidos o que no pertenecen a este curso", { status: 400 });
  }

  // Si ya existe esa evaluación (mismo nombre y fecha) para alguno, no se duplica.
  const fecha = textoAFecha(datos.fecha);
  const yaCargadas = await prisma.notas.count({
    where: { cursada_id: cursada.id, tipo_evaluacion: datos.tipoEvaluacion, fecha, matricula_id: { in: ids } },
  });
  if (yaCargadas > 0) {
    throw new ErrorDelAula(
      "Ya hay notas de esa evaluación en esa fecha. Borrá las anteriores o usá otro nombre.",
      { status: 409, campo: "tipoEvaluacion" }
    );
  }

  // createMany: un solo INSERT con todas las filas.
  const { count } = await prisma.notas.createMany({
    data: datos.notas.map((n) => ({
      matricula_id: n.matriculaId,
      cursada_id: cursada.id,
      aula_id: cursada.aulaId,
      tipo_evaluacion: datos.tipoEvaluacion,
      periodo: datos.periodo ?? null,
      fecha,
      valor: Math.round(n.valor * 100) / 100, // DECIMAL(4,2): dos decimales
    })),
  });

  return { guardadas: count };
}

/** DELETE /docente/cursadas/:id/notas/:notaId — para corregir una nota mal cargada. */
export async function eliminarNota(usuarioId, cursadaId, notaId) {
  const { cursada } = await cursadaDelDocente(usuarioId, cursadaId);

  const nota = await prisma.notas.findFirst({
    where: { id: notaId, cursada_id: cursada.id },
    select: { id: true },
  });
  if (!nota) throw new ErrorDelAula("La nota no existe", { status: 404 });

  await prisma.notas.delete({ where: { id: nota.id } });
}
