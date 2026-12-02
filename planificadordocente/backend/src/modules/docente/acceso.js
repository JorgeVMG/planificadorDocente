/**
 * ACCESO DEL DOCENTE A UNA MATERIA (cursada) — funciones compartidas
 * -----------------------------------------------------------------------------
 * La planilla de alumnos, la asistencia, las notas y las ausencias arrancan
 * siempre con las mismas dos preguntas:
 *
 *   1. ¿Cuál es el profesor de este usuario?  (usuarios.id → profesores.id)
 *   2. ¿Esta materia es suya?  (titular, suplente fijo o suplente de una licencia vigente)
 *
 * Si la respuesta es no, se lanza ErrorDelAula con el status HTTP que
 * corresponde y la ruta lo devuelve tal cual. Así ningún docente puede ver ni
 * tocar los alumnos de una materia que no dicta, aunque adivine el id.
 */

import { prisma } from "../../config/prisma.js";
import { hoyArgentina, textoAFecha } from "../../utils/fechas.js";

/** Error "esperado" (dato inválido, sin permiso, no existe). Lleva su status HTTP. */
export class ErrorDelAula extends Error {
  constructor(mensaje, { status = 400, campo = null } = {}) {
    super(mensaje);
    this.name = "ErrorDelAula";
    this.status = status;
    this.campo = campo; // si el error es de un campo puntual del formulario
  }
}

/** Devuelve el id de PROFESORES que corresponde a este usuario. */
export async function idDeProfesor(usuarioId) {
  const profesor = await prisma.profesores.findUnique({
    where: { usuario_id: usuarioId },
    select: { id: true },
  });
  if (!profesor) throw new ErrorDelAula("Tu cuenta no tiene perfil de docente", { status: 403 });
  return profesor.id;
}

/**
 * Las materias que dicta un docente HOY: titular, suplente fijo de la cursada
 * o suplente asignado en una licencia vigente (entre fecha_desde y fecha_hasta,
 * inclusive). Es una condición de Prisma para cursadas.findMany / findFirst.
 * El acceso del suplente de una licencia se termina solo al pasar la fecha.
 */
export function filtroCursadasDelDocente(profesorId, hoy = hoyArgentina()) {
  const dia = textoAFecha(hoy);
  return {
    OR: [
      { profesor_id: profesorId },
      { profesor_suplente_id: profesorId },
      {
        licencia_curso: {
          some: {
            suplente_profesor_id: profesorId,
            resolucion: "suplente",
            licencias: { fecha_desde: { lte: dia }, fecha_hasta: { gte: dia } },
          },
        },
      },
    ],
  };
}

/**
 * Busca la cursada SOLO entre las que dicta el docente (hoy).
 * Devuelve { profesorId, cursada } con los datos que muestran todas las
 * pantallas del aula (materia, curso, turno, institución).
 */
export async function cursadaDelDocente(usuarioId, cursadaId, hoy = hoyArgentina()) {
  const profesorId = await idDeProfesor(usuarioId);

  const fila = await prisma.cursadas.findFirst({
    where: { id: cursadaId, ...filtroCursadasDelDocente(profesorId, hoy) },
    select: {
      id: true,
      aula_id: true,
      institucion_id: true,
      materias: { select: { nombre: true } },
      aulas: {
        select: {
          nombre: true,
          turno: true,
          anio_lectivo: true,
          instituciones: { select: { nombre: true } },
        },
      },
    },
  });

  // Mismo mensaje si no existe o si es de otro docente: no confirmamos qué ids existen.
  if (!fila) throw new ErrorDelAula("La materia no existe o no la dictás vos", { status: 404 });

  return {
    profesorId,
    cursada: {
      id: fila.id,
      aulaId: fila.aula_id,
      institucionId: fila.institucion_id,
      materia: fila.materias.nombre,
      aula: fila.aulas.nombre,
      turno: fila.aulas.turno,
      anioLectivo: fila.aulas.anio_lectivo,
      institucion: fila.aulas.instituciones.nombre,
    },
  };
}

/** Orden alfabético de los alumnos en todas las planillas: apellido y nombre. */
export const ORDEN_ALUMNOS = [{ estudiantes: { apellido: "asc" } }, { estudiantes: { nombre: "asc" } }];
