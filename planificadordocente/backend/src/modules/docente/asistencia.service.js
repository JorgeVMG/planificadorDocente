/**
 * SERVICIO: TOMAR ASISTENCIA
 * -----------------------------------------------------------------------------
 * La asistencia es por MATERIA y por DÍA: una fila de la tabla asistencias =
 * un alumno (matrícula) + una materia (cursada) + una fecha + un estado
 * (presente, ausente, tarde, justificado).
 *
 * La base tiene una clave única (matricula_id, cursada_id, fecha). Por eso al
 * guardar se usa "upsert": si ese alumno ya tenía estado ese día se ACTUALIZA
 * (el docente corrige un error), y si no, se CREA. Guardar dos veces la misma
 * planilla nunca duplica filas.
 */

import { prisma } from "../../config/prisma.js";
import { cursadaDelDocente, ErrorDelAula, ORDEN_ALUMNOS } from "./acceso.js";
import { hoyArgentina, textoAFecha, fechaATexto } from "../../utils/fechas.js";

/**
 * GET /docente/cursadas/:id/asistencia?fecha=AAAA-MM-DD
 * Los alumnos activos con su estado en esa fecha (null = todavía no se tomó),
 * más las últimas fechas en que ya se tomó asistencia en esta materia.
 */
export async function verAsistencia(usuarioId, cursadaId, fecha = hoyArgentina()) {
  const { cursada } = await cursadaDelDocente(usuarioId, cursadaId);
  const dia = textoAFecha(fecha);

  const [matriculas, fechasTomadas] = await Promise.all([
    prisma.matriculas.findMany({
      where: { aula_id: cursada.aulaId, fecha_baja: null },
      orderBy: ORDEN_ALUMNOS,
      select: {
        id: true,
        estudiantes: { select: { nombre: true, apellido: true } },
        asistencias: { where: { cursada_id: cursada.id, fecha: dia }, select: { estado: true } },
      },
    }),
    // groupBy por fecha = "en qué días ya hay asistencia cargada" (las 15 más recientes).
    prisma.asistencias.groupBy({
      by: ["fecha"],
      where: { cursada_id: cursada.id },
      orderBy: { fecha: "desc" },
      take: 15,
    }),
  ]);

  const alumnos = matriculas.map((m) => ({
    matriculaId: m.id,
    apellido: m.estudiantes.apellido,
    nombre: m.estudiantes.nombre,
    estado: m.asistencias[0]?.estado ?? null,
  }));

  return {
    cursada,
    fecha,
    hoy: hoyArgentina(),
    tomada: alumnos.some((a) => a.estado !== null),
    alumnos,
    fechasTomadas: fechasTomadas.map((f) => fechaATexto(f.fecha)),
  };
}

/**
 * PUT /docente/cursadas/:id/asistencia  { fecha, registros: [{ matriculaId, estado }] }
 */
export async function guardarAsistencia(usuarioId, cursadaId, { fecha, registros }) {
  const { profesorId, cursada } = await cursadaDelDocente(usuarioId, cursadaId);

  // Comparar "AAAA-MM-DD" como texto ordena bien las fechas.
  if (fecha > hoyArgentina()) {
    throw new ErrorDelAula("No se puede tomar asistencia de un día que todavía no llegó", { status: 400, campo: "fecha" });
  }

  // Todos los alumnos tienen que ser del curso de esta materia (y sin repetir).
  const ids = registros.map((r) => r.matriculaId);
  const validas = await prisma.matriculas.count({
    where: { id: { in: ids }, aula_id: cursada.aulaId, fecha_baja: null },
  });
  if (validas !== ids.length || new Set(ids).size !== ids.length) {
    throw new ErrorDelAula("Hay alumnos repetidos o que no pertenecen a este curso", { status: 400 });
  }

  const dia = textoAFecha(fecha);

  // $transaction con un arreglo: se guardan TODOS los estados o ninguno.
  await prisma.$transaction(
    registros.map((r) =>
      prisma.asistencias.upsert({
        where: {
          matricula_id_cursada_id_fecha: { matricula_id: r.matriculaId, cursada_id: cursada.id, fecha: dia },
        },
        update: { estado: r.estado, registrado_por: profesorId },
        create: {
          matricula_id: r.matriculaId,
          cursada_id: cursada.id,
          aula_id: cursada.aulaId, // la base exige que alumno y materia sean del mismo curso
          fecha: dia,
          estado: r.estado,
          registrado_por: profesorId,
        },
      })
    )
  );

  return { guardados: registros.length };
}
