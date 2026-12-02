/**
 * CONTROL DE HORARIOS SUPERPUESTOS DEL DOCENTE
 * -----------------------------------------------------------------------------
 * Hay dos controles de horarios:
 *   1. Por CURSO: un curso no puede tener dos materias a la misma hora
 *      (institucion.service.js → agregarHorario). Ya existía.
 *   2. Por DOCENTE (este archivo): una persona no puede dar dos clases a la
 *      misma hora, aunque sean en cursos o instituciones distintas.
 *
 * El control por docente se aplica en los tres momentos en que puede aparecer
 * el choque:
 *   - la institución agrega un horario a una materia que ya tiene docente;
 *   - la institución acepta el pedido de un docente;
 *   - el docente acepta una invitación.
 *
 * Solo se comparan materias del MISMO año lectivo: el horario que tuvo el año
 * pasado no choca con el de este año.
 *
 * Dos bloques se superponen cuando cada uno empieza antes de que termine el
 * otro: inicioA < finB  y  finA > inicioB.
 */

const NOMBRE_DIA = { lunes: "lunes", martes: "martes", miercoles: "miércoles", jueves: "jueves", viernes: "viernes", sabado: "sábado" };

/** Date de una columna TIME (1/1/1970 en UTC) → "08:00". */
const aHora = (fecha) => fecha.toISOString().slice(11, 16);

/**
 * Busca la primera clase de `profesorId` (titular o suplente) que se superpone
 * con alguno de los `bloques`.
 *   cliente          prisma o la transacción (tx)
 *   bloques          [{ dia: "lunes", inicio: Date, fin: Date }]
 *   anioLectivo      solo se miran materias de ese año
 *   excluirCursadaId la materia que se está cargando (no choca consigo misma)
 * Devuelve null si no hay choque, o:
 *   { dia, horaInicio, horaFin, materia, curso, institucion, institucionId }
 */
export async function choqueDelDocente(cliente, { profesorId, bloques, anioLectivo, excluirCursadaId = null }) {
  if (!profesorId || bloques.length === 0) return null;

  const choque = await cliente.horarios.findFirst({
    where: {
      cursadas: {
        ...(excluirCursadaId ? { id: { not: excluirCursadaId } } : {}),
        OR: [{ profesor_id: profesorId }, { profesor_suplente_id: profesorId }],
        aulas: { anio_lectivo: anioLectivo },
      },
      OR: bloques.map((b) => ({ dia_semana: b.dia, hora_inicio: { lt: b.fin }, hora_fin: { gt: b.inicio } })),
    },
    orderBy: [{ dia_semana: "asc" }, { hora_inicio: "asc" }],
    select: {
      dia_semana: true,
      hora_inicio: true,
      hora_fin: true,
      cursadas: {
        select: {
          institucion_id: true,
          materias: { select: { nombre: true } },
          aulas: { select: { nombre: true, instituciones: { select: { nombre: true } } } },
        },
      },
    },
  });
  if (!choque) return null;

  return {
    dia: choque.dia_semana,
    horaInicio: aHora(choque.hora_inicio),
    horaFin: aHora(choque.hora_fin),
    materia: choque.cursadas.materias.nombre,
    curso: choque.cursadas.aulas.nombre,
    institucion: choque.cursadas.aulas.instituciones.nombre,
    institucionId: choque.cursadas.institucion_id,
  };
}

/**
 * ¿Los horarios de una materia chocan con las clases que ya da `profesorId`?
 * Se usa antes de asignarle la materia. Devuelve el choque (o null).
 */
export async function choqueAlAsignar(cliente, { cursadaId, profesorId }) {
  const cursada = await cliente.cursadas.findUnique({
    where: { id: cursadaId },
    select: {
      aulas: { select: { anio_lectivo: true } },
      horarios: { select: { dia_semana: true, hora_inicio: true, hora_fin: true } },
    },
  });
  if (!cursada) return null;

  return choqueDelDocente(cliente, {
    profesorId,
    anioLectivo: cursada.aulas.anio_lectivo,
    excluirCursadaId: cursadaId,
    bloques: cursada.horarios.map((h) => ({ dia: h.dia_semana, inicio: h.hora_inicio, fin: h.hora_fin })),
  });
}

/** "el lunes de 08:00 a 09:00" */
export const cuandoEsElChoque = (choque) => `el ${NOMBRE_DIA[choque.dia] ?? choque.dia} de ${choque.horaInicio} a ${choque.horaFin}`;

/**
 * Dónde es la otra clase, dicho para la INSTITUCIÓN que está mirando: de su
 * propia escuela se muestra la materia y el curso; de otra escuela, solo que
 * es en otra institución (los horarios ajenos no son un dato suyo).
 */
export const dondeEsElChoque = (choque, institucionId) =>
  choque.institucionId === institucionId ? `${choque.materia} en ${choque.curso}` : "una clase en otra institución";
