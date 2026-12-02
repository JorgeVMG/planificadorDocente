/**
 * SERVICIO DE DOCENTES (lado institución)
 * -----------------------------------------------------------------------------
 * Los docentes de una institución son las filas de institucion_profesor: se
 * crean al aceptar una solicitud (o desde el seeder). Acá la institución:
 *   - ve quiénes son, qué materias dictan y cuántas horas por semana;
 *   - saca a un docente de una materia (la materia vuelve a quedar libre y su
 *     link de invitación vuelve a servir);
 *   - desvincula a un docente que ya no dicta nada en la institución.
 *
 * Regla de oro (igual que el resto del módulo): todo se filtra por
 * institucion_id. Una institución no ve ni toca docentes de otra.
 */

import { prisma } from "../../config/prisma.js";
import { ErrorDeInstitucion } from "./institucion.service.js";

// TIME llega como Date del 1/1/1970 UTC (ver institucion.service.js).
const dateAHora = (fecha) => fecha.toISOString().slice(11, 16);
const minutosEntre = (inicio, fin) => (fin.getTime() - inicio.getTime()) / 60000;

/** GET /institucion/docentes */
export async function listarDocentes(institucionId) {
  const vinculos = await prisma.institucion_profesor.findMany({
    where: { institucion_id: institucionId },
    select: {
      fecha_inicio: true,
      profesores: {
        select: {
          id: true,
          nombre: true,
          apellido: true,
          dni: true,
          telefono: true,
          usuarios: { select: { email: true } },
        },
      },
      // Las materias donde es TITULAR en esta institución. El nombre largo lo
      // generó `prisma db pull` a partir de la FK compuesta fk_cur_titular.
      cursadas_cursadas_institucion_id_profesor_idToinstitucion_profesor: {
        select: {
          id: true,
          materias: { select: { nombre: true } },
          aulas: { select: { nombre: true, turno: true, anio_lectivo: true } },
          horarios: {
            select: { id: true, dia_semana: true, hora_inicio: true, hora_fin: true },
            orderBy: [{ dia_semana: "asc" }, { hora_inicio: "asc" }],
          },
        },
      },
    },
    orderBy: [{ profesores: { apellido: "asc" } }, { profesores: { nombre: "asc" } }],
  });

  return vinculos.map((v) => {
    const materias = v.cursadas_cursadas_institucion_id_profesor_idToinstitucion_profesor.map((c) => ({
      cursadaId: c.id,
      materia: c.materias.nombre,
      aula: c.aulas.nombre,
      turno: c.aulas.turno,
      anioLectivo: c.aulas.anio_lectivo,
      horarios: c.horarios.map((h) => ({
        id: h.id,
        dia: h.dia_semana,
        horaInicio: dateAHora(h.hora_inicio),
        horaFin: dateAHora(h.hora_fin),
      })),
      // Sumamos los minutos de cada bloque: 08:00–09:20 son 80 minutos.
      minutosSemanales: c.horarios.reduce((total, h) => total + minutosEntre(h.hora_inicio, h.hora_fin), 0),
    }));

    return {
      id: v.profesores.id,
      nombre: `${v.profesores.nombre} ${v.profesores.apellido}`,
      dni: v.profesores.dni,
      email: v.profesores.usuarios.email,
      telefono: v.profesores.telefono,
      desde: v.fecha_inicio,
      minutosSemanales: materias.reduce((total, m) => total + m.minutosSemanales, 0),
      materias,
    };
  });
}

/** Máximo de resultados del autocompletado. */
const MAXIMO_RESULTADOS = 10;

/**
 * GET /institucion/docentes/buscar?q=texto — autocompletado de "Invitar docente".
 *
 * Busca entre TODOS los docentes registrados y activos de la plataforma, para
 * que cualquier institución pueda encontrar a quién invitar. Hasta 10.
 *   - Sin texto: los primeros 10 en orden alfabético (al tocar el campo).
 *   - Con texto: cada palabra tiene que coincidir con el nombre o el apellido
 *     ("ana gom" encuentra a "Ana Gómez"; contains no distingue tildes).
 *
 * El DNI es un dato personal, así que se cuida:
 *   - de los docentes de ESTA institución se muestra completo y se puede
 *     buscar por sus primeros números;
 *   - de los demás se muestra solo el final ("•••456") y se los encuentra por
 *     DNI únicamente si se escribe completo. Así nadie puede adivinar DNI
 *     ajenos probando números de a uno.
 */
export async function buscarDocentes(institucionId, texto) {
  // Se separa por espacios y comas: así "Gómez, Ana" (como se muestra la
  // sugerencia elegida) se vuelve a encontrar si el usuario lo edita.
  const palabras = texto.split(/[\s,]+/).filter(Boolean);
  const trabajaAca = { institucion_profesor: { some: { institucion_id: institucionId } } };

  const filas = await prisma.profesores.findMany({
    where: {
      usuarios: { activo: true },
      AND: palabras.map((palabra) => ({
        OR: [
          { nombre: { contains: palabra } },
          { apellido: { contains: palabra } },
          { dni: { startsWith: palabra }, ...trabajaAca }, // DNI parcial: solo los propios
          { dni: palabra }, // DNI completo: cualquiera
        ],
      })),
    },
    select: {
      id: true,
      nombre: true,
      apellido: true,
      dni: true,
      // ¿Ya trabaja en esta institución? (la lista viene vacía si no)
      institucion_profesor: { where: { institucion_id: institucionId }, select: { id: true } },
    },
    orderBy: [{ apellido: "asc" }, { nombre: "asc" }],
    take: MAXIMO_RESULTADOS,
  });

  return filas.map((p) => {
    const deLaInstitucion = p.institucion_profesor.length > 0;
    return {
      id: p.id,
      nombre: `${p.apellido}, ${p.nombre}`,
      dni: deLaInstitucion ? p.dni : `•••${p.dni.slice(-3)}`,
      deLaInstitucion,
    };
  });
}

/** DELETE /institucion/docentes/:profesorId/cursadas/:cursadaId */
export async function quitarDeMateria(institucionId, profesorId, cursadaId) {
  // updateMany con las TRES condiciones: la cursada es de esta institución y
  // el titular es justamente ese docente. Si algo no coincide, 0 filas.
  const { count } = await prisma.cursadas.updateMany({
    where: { id: cursadaId, institucion_id: institucionId, profesor_id: profesorId },
    data: { profesor_id: null },
  });
  if (count === 0) {
    throw new ErrorDeInstitucion("Ese docente no dicta esa materia", { status: 404 });
  }
  // Las asistencias, notas y actividades de la cursada NO se tocan: son
  // registros del curso, y siguen ahí para el próximo docente.
}

/** DELETE /institucion/docentes/:profesorId */
export async function desvincularDocente(institucionId, profesorId) {
  return prisma.$transaction(async (tx) => {
    const vinculo = await tx.institucion_profesor.findUnique({
      where: { institucion_id_profesor_id: { institucion_id: institucionId, profesor_id: profesorId } },
      select: { id: true },
    });
    if (!vinculo) throw new ErrorDeInstitucion("Ese docente no trabaja en la institución", { status: 404 });

    // La FK compuesta de cursadas no deja borrar el vínculo si el docente
    // sigue siendo titular o suplente de alguna materia. Lo avisamos antes,
    // con un mensaje claro, en vez de dejar que MariaDB tire un error.
    const materias = await tx.cursadas.count({
      where: {
        institucion_id: institucionId,
        OR: [{ profesor_id: profesorId }, { profesor_suplente_id: profesorId }],
      },
    });
    if (materias > 0) {
      throw new ErrorDeInstitucion("Primero sacalo de las materias que dicta");
    }

    await tx.institucion_profesor.delete({ where: { id: vinculo.id } });
  });
}