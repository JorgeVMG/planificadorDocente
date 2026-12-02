/**
 * SERVICIO DE INSTITUCIÓN: aulas, materias (cursadas) y horarios
 * -----------------------------------------------------------------------------
 * Requisito "Crear aula": la institución arma por curso y materia un espacio
 * con sus horarios, ANTES de saber qué docente lo va a dictar. Cada materia de
 * un aula es una CURSADA y tiene su link de invitación (codigo_invitacion).
 *
 * REGLA DE ORO DE ESTE ARCHIVO: toda consulta lleva `institucion_id`. Una
 * institución nunca puede leer ni tocar aulas de otra, aunque adivine un id.
 */

import { randomBytes } from "node:crypto";
import { prisma } from "../../config/prisma.js";
import { choqueDelDocente, cuandoEsElChoque, dondeEsElChoque } from "../../utils/choques.js";

export class ErrorDeInstitucion extends Error {
  constructor(mensaje, { campo = null, status = 409 } = {}) {
    super(mensaje);
    this.name = "ErrorDeInstitucion";
    this.campo = campo;
    this.status = status;
  }
}

const noExiste = (que) => new ErrorDeInstitucion(`${que} no existe`, { status: 404 });

// ---------------------------------------------------------------------------
// Horas: MariaDB guarda TIME ("08:00:00"); Prisma lo representa como un Date
// del 1/1/1970 en UTC. Estas dos funciones traducen entre "08:00" y ese Date.
// ---------------------------------------------------------------------------
const horaADate = (hhmm) => new Date(`1970-01-01T${hhmm}:00.000Z`);
const dateAHora = (fecha) => fecha.toISOString().slice(11, 16);

const NOMBRE_TURNO = { manana: "mañana", tarde: "tarde", noche: "noche" };

/** Código del link: 12 caracteres al azar, seguros para una URL. */
const generarCodigo = () => randomBytes(9).toString("base64url");

// Código del mural público del curso (link y QR): 10 caracteres hexadecimales al azar.
// Mismo formato que le pone la migración 006 a los cursos que ya existían.
export const generarCodigoPublico = () => randomBytes(5).toString("hex");

// Columnas que se piden de cada cursada (se reusa en listar y en agregar).
const SELECCION_CURSADA = {
  id: true,
  codigo_invitacion: true,
  materias: { select: { nombre: true } },
  profesores_cursadas_profesor_idToprofesores: { select: { id: true, nombre: true, apellido: true } },
  horarios: {
    select: { id: true, dia_semana: true, hora_inicio: true, hora_fin: true },
    // En MariaDB un ENUM se ordena por su posición: lunes, martes, ... sábado.
    orderBy: [{ dia_semana: "asc" }, { hora_inicio: "asc" }],
  },
  // Pedidos de docentes que esperan respuesta (el globito "2 solicitudes").
  _count: { select: { solicitudes_cursada: { where: { estado: "pendiente", origen: "docente" } } } },
  // La invitación de la institución a un docente: la pendiente o la que el
  // docente rechazó (para que la escuela se entere). Hay a lo sumo una
  // pendiente; take: 1 + la más reciente primero alcanza.
  solicitudes_cursada: {
    where: { origen: "institucion", estado: { in: ["pendiente", "rechazada"] } },
    select: { id: true, estado: true, profesores: { select: { nombre: true, apellido: true } } },
    orderBy: [{ estado: "asc" }, { fecha_solicitud: "desc" }], // ENUM: "pendiente" va antes que "rechazada"
    take: 1,
  },
};

function aFormaInvitacion(fila) {
  if (!fila) return null;
  return {
    id: fila.id,
    estado: fila.estado, // "pendiente" | "rechazada"
    docente: `${fila.profesores.nombre} ${fila.profesores.apellido}`,
  };
}

function aFormaCursada(fila) {
  const docente = fila.profesores_cursadas_profesor_idToprofesores;
  return {
    cursadaId: fila.id,
    materia: fila.materias.nombre,
    codigoInvitacion: fila.codigo_invitacion,
    docente: docente ? { id: docente.id, nombre: `${docente.nombre} ${docente.apellido}` } : null,
    solicitudesPendientes: fila._count?.solicitudes_cursada ?? 0,
    invitacion: aFormaInvitacion(fila.solicitudes_cursada?.[0]),
    horarios: fila.horarios.map((h) => ({
      id: h.id,
      dia: h.dia_semana,
      horaInicio: dateAHora(h.hora_inicio),
      horaFin: dateAHora(h.hora_fin),
    })),
  };
}

function aFormaAula(fila) {
  return {
    id: fila.id,
    nombre: fila.nombre,
    turno: fila.turno,
    nivel: fila.nivel,
    anioLectivo: fila.anio_lectivo,
    codigoPublico: fila.codigo_publico ?? null, // mural público: /murales/<codigo>
    alumnos: fila._count?.matriculas ?? 0, // alumnos activos (sin fecha de baja)
    materias: fila.cursadas.map(aFormaCursada),
  };
}

// ---------------------------------------------------------------------------
// DATOS DE LA INSTITUCIÓN (Inicio del panel y "Mi cuenta") — migración 007
// ---------------------------------------------------------------------------

const SELECCION_PERFIL = {
  nombre: true,
  cue: true,
  tipo: true, // gestión: pública o privada
  nivel: true,
  modalidad: true,
  turnos: true,
  anio_fundacion: true,
  direccion: true,
  localidad: true,
  provincia: true,
  codigo_postal: true,
  telefono: true,
  email_contacto: true,
  sitio_web: true,
  director: true,
  vicedirector: true,
  secretario: true,
  resena: true,
  // El email con el que la institución inicia sesión (no se edita acá).
  usuarios_instituciones_usuario_idTousuarios: { select: { email: true } },
};

/** De la fila de la base (snake_case) a lo que consume el frontend (camelCase). */
const aFormaPerfil = (fila) => ({
  nombre: fila.nombre,
  cue: fila.cue,
  gestion: fila.tipo,
  nivel: fila.nivel,
  modalidad: fila.modalidad,
  // En la base es "manana,tarde"; hacia afuera, una lista: ["manana", "tarde"].
  turnos: fila.turnos ? fila.turnos.split(",") : [],
  anioFundacion: fila.anio_fundacion,
  direccion: fila.direccion,
  localidad: fila.localidad,
  provincia: fila.provincia,
  codigoPostal: fila.codigo_postal,
  telefono: fila.telefono,
  emailContacto: fila.email_contacto,
  sitioWeb: fila.sitio_web,
  director: fila.director,
  vicedirector: fila.vicedirector,
  secretario: fila.secretario,
  resena: fila.resena,
  email: fila.usuarios_instituciones_usuario_idTousuarios.email,
});

/**
 * Datos de la institución + un resumen en números para el Inicio.
 * Las consultas son independientes: van en paralelo.
 */
export async function obtenerPerfil(institucionId) {
  const [institucion, cursos, materias, sinDocente, docentes, solicitudes] = await Promise.all([
    prisma.instituciones.findUnique({ where: { id: institucionId }, select: SELECCION_PERFIL }),
    prisma.aulas.count({ where: { institucion_id: institucionId } }),
    prisma.cursadas.count({ where: { institucion_id: institucionId } }),
    prisma.cursadas.count({ where: { institucion_id: institucionId, profesor_id: null } }),
    prisma.institucion_profesor.count({ where: { institucion_id: institucionId } }),
    // Pedidos de docentes que esperan respuesta de la institución.
    prisma.solicitudes_cursada.count({
      where: { estado: "pendiente", origen: "docente", cursadas: { institucion_id: institucionId } },
    }),
  ]);
  if (!institucion) throw noExiste("La institución");

  return {
    perfil: aFormaPerfil(institucion),
    resumen: { cursos, materias, sinDocente, docentes, solicitudes },
  };
}

/**
 * Guarda los datos que la institución edita en "Mi cuenta".
 * El CUE identifica al establecimiento: se puede cargar si estaba vacío, pero
 * una vez cargado no se cambia desde acá (se ignora lo que llegue).
 */
export async function guardarPerfil(institucionId, datos) {
  const actual = await prisma.instituciones.findUnique({
    where: { id: institucionId },
    select: { cue: true },
  });
  if (!actual) throw noExiste("La institución");

  try {
    const institucion = await prisma.instituciones.update({
      where: { id: institucionId },
      data: {
        nombre: datos.nombre,
        cue: actual.cue ?? datos.cue,
        tipo: datos.gestion,
        nivel: datos.nivel,
        modalidad: datos.modalidad,
        // Sin repetidos y siempre en el mismo orden (mañana, tarde, noche).
        turnos: Object.keys(NOMBRE_TURNO).filter((t) => datos.turnos.includes(t)).join(",") || null,
        anio_fundacion: datos.anioFundacion,
        direccion: datos.direccion,
        localidad: datos.localidad,
        provincia: datos.provincia,
        codigo_postal: datos.codigoPostal,
        telefono: datos.telefono,
        email_contacto: datos.emailContacto,
        sitio_web: datos.sitioWeb,
        director: datos.director,
        vicedirector: datos.vicedirector,
        secretario: datos.secretario,
        resena: datos.resena,
      },
      select: SELECCION_PERFIL,
    });
    return aFormaPerfil(institucion);
  } catch (error) {
    // El CUE es único en toda la plataforma.
    if (error?.code === "P2002") {
      throw new ErrorDeInstitucion("Ya hay otra institución con ese CUE", { campo: "cue" });
    }
    throw error;
  }
}

// ---------------------------------------------------------------------------
// AULAS
// ---------------------------------------------------------------------------

/** Aulas de la institución con sus materias y horarios + catálogo compartido. */
export async function listarAulas(institucionId) {
  const [aulas, materias] = await Promise.all([
    prisma.aulas.findMany({
      where: { institucion_id: institucionId },
      orderBy: [{ anio_lectivo: "desc" }, { nombre: "asc" }, { turno: "asc" }],
      select: {
        id: true,
        nombre: true,
        turno: true,
        nivel: true,
        anio_lectivo: true,
        codigo_publico: true,
        cursadas: { select: SELECCION_CURSADA, orderBy: { materias: { nombre: "asc" } } },
        _count: { select: { matriculas: { where: { fecha_baja: null } } } },
      },
    }),
    prisma.catalogo_materias.findMany({
      where: { activa: true },
      select: { id: true, nombre: true },
      orderBy: { nombre: "asc" },
    }),
  ]);

  return { aulas: aulas.map(aFormaAula), materias: materias.map((m) => ({ id: m.id, nombre: m.nombre })) };
}

/**
 * GET /institucion/aulas/:aulaId/alumnos — los alumnos activos de un curso,
 * para la ficha del curso. Solo identificación (apellido, nombre y DNI): las
 * notas, la asistencia y las anotaciones son del docente que las cargó y no
 * salen por acá.
 */
export async function listarAlumnosDeAula(institucionId, aulaId) {
  const aula = await prisma.aulas.findFirst({
    where: { id: aulaId, institucion_id: institucionId }, // solo cursos de ESTA institución
    select: { id: true },
  });
  if (!aula) throw noExiste("El curso");

  const matriculas = await prisma.matriculas.findMany({
    where: { aula_id: aulaId, institucion_id: institucionId, fecha_baja: null },
    orderBy: [{ estudiantes: { apellido: "asc" } }, { estudiantes: { nombre: "asc" } }],
    select: { id: true, estudiantes: { select: { apellido: true, nombre: true, dni: true } } },
  });

  return matriculas.map((m) => ({
    matriculaId: m.id,
    apellido: m.estudiantes.apellido,
    nombre: m.estudiantes.nombre,
    dni: m.estudiantes.dni,
  }));
}

export async function crearAula(institucionId, { nombre, turno, anioLectivo, nivel }) {
  const repetida = await prisma.aulas.findFirst({
    where: { institucion_id: institucionId, anio_lectivo: anioLectivo, nombre, turno },
    select: { id: true },
  });
  if (repetida) {
    throw new ErrorDeInstitucion(
      `Ya existe el curso ${nombre} del turno ${NOMBRE_TURNO[turno]} en ${anioLectivo}`,
      { campo: "nombre" }
    );
  }

  try {
    const aula = await prisma.aulas.create({
      data: {
        institucion_id: institucionId,
        nombre,
        turno,
        anio_lectivo: anioLectivo,
        nivel: nivel ?? null,
        codigo_publico: generarCodigoPublico(),
      },
      select: {
        id: true,
        nombre: true,
        turno: true,
        nivel: true,
        anio_lectivo: true,
        codigo_publico: true,
        cursadas: { select: SELECCION_CURSADA },
      },
    });
    return aFormaAula(aula);
  } catch (error) {
    if (error?.code === "P2002") {
      throw new ErrorDeInstitucion("Ya existe un curso con ese nombre, turno y año", { campo: "nombre" });
    }
    throw error;
  }
}

/**
 * Borra un aula SOLO si todavía está vacía de personas: sin alumnos
 * matriculados y sin docentes asignados. Sus materias y horarios se van con
 * ella (ON DELETE CASCADE en la base).
 */
export async function eliminarAula(institucionId, aulaId) {
  const aula = await prisma.aulas.findFirst({
    where: { id: aulaId, institucion_id: institucionId },
    select: { _count: { select: { matriculas: true } }, cursadas: { select: { profesor_id: true } } },
  });
  if (!aula) throw noExiste("El curso");

  if (aula._count.matriculas > 0 || aula.cursadas.some((c) => c.profesor_id !== null)) {
    throw new ErrorDeInstitucion(
      "El curso tiene alumnos o docentes asignados: no se puede eliminar"
    );
  }

  await prisma.aulas.delete({ where: { id: aulaId } });
}

// ---------------------------------------------------------------------------
// MATERIAS DE LA INSTITUCIÓN (catálogo propio)
// ---------------------------------------------------------------------------
// Además de las materias del catálogo de la plataforma (tabla catalogo_materias), la
// institución puede dar de alta las suyas ("Robótica", "Taller de Huerta").
// Después aparecen en el desplegable "Agregar materia" de todos sus cursos.

const aFormaMateria = (fila) => ({ id: fila.id, nombre: fila.nombre, cursos: fila._count.cursadas });

const SELECCION_MATERIA = { id: true, nombre: true, _count: { select: { cursadas: true } } };

/** Compara nombres como la base (utf8mb4_unicode_ci): sin mayúsculas ni tildes. */
const claveDeNombre = (texto) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/**
 * GET /institucion/materias — la sección "Materias" del panel.
 *   materias     las de la institución, por nombre; cada una con los cursos
 *                donde se dicta (su docente a cargo, horarios, invitación y
 *                link) → [{ id, nombre, cursos: [{ cursadaId, aulaId, curso,
 *                turno, anioLectivo, docente, horarios, ... }] }]
 *   aulas        todos los cursos, para el desplegable "Agregar a un curso"
 *   sugerencias  nombres del catálogo común (superadmin) que la institución
 *                todavía no tiene, para autocompletar el alta
 */
export async function listarMaterias(institucionId) {
  const [materias, aulas, catalogo] = await Promise.all([
    prisma.materias.findMany({
      where: { institucion_id: institucionId },
      orderBy: { nombre: "asc" },
      select: {
        id: true,
        nombre: true,
        cursadas: {
          select: { ...SELECCION_CURSADA, aulas: { select: { id: true, nombre: true, turno: true, anio_lectivo: true } } },
          orderBy: [{ aulas: { anio_lectivo: "desc" } }, { aulas: { nombre: "asc" } }, { aulas: { turno: "asc" } }],
        },
      },
    }),
    prisma.aulas.findMany({
      where: { institucion_id: institucionId },
      orderBy: [{ anio_lectivo: "desc" }, { nombre: "asc" }, { turno: "asc" }],
      select: { id: true, nombre: true, turno: true, anio_lectivo: true },
    }),
    prisma.catalogo_materias.findMany({ where: { activa: true }, select: { nombre: true }, orderBy: { nombre: "asc" } }),
  ]);

  const propias = new Set(materias.map((m) => claveDeNombre(m.nombre)));
  return {
    materias: materias.map((m) => ({
      id: m.id,
      nombre: m.nombre,
      cursos: m.cursadas.map((c) => ({
        ...aFormaCursada(c),
        aulaId: c.aulas.id,
        curso: c.aulas.nombre,
        turno: c.aulas.turno,
        anioLectivo: c.aulas.anio_lectivo,
      })),
    })),
    aulas: aulas.map((a) => ({ id: a.id, nombre: a.nombre, turno: a.turno, anioLectivo: a.anio_lectivo })),
    sugerencias: catalogo.map((c) => c.nombre).filter((nombre) => !propias.has(claveDeNombre(nombre))),
  };
}

/**
 * PATCH /institucion/materias/:materiaId — cambia el nombre de una materia.
 * El cambio se ve en todos los cursos donde se dicta (y en el aula de sus
 * docentes): la materia es una sola fila, las cursadas apuntan a ella.
 */
export async function renombrarMateria(institucionId, materiaId, nombre) {
  const yaExiste = () => new ErrorDeInstitucion("Ya hay otra materia con ese nombre", { campo: "materia" });

  const materia = await prisma.materias.findFirst({
    where: { id: materiaId, institucion_id: institucionId },
    select: { id: true },
  });
  if (!materia) throw noExiste("La materia");

  // La base compara sin mayúsculas ni tildes: "matematica" choca con "Matemática".
  const repetida = await prisma.materias.findFirst({
    where: { institucion_id: institucionId, nombre, id: { not: materiaId } },
    select: { id: true },
  });
  if (repetida) throw yaExiste();

  try {
    const fila = await prisma.materias.update({ where: { id: materiaId }, data: { nombre }, select: SELECCION_MATERIA });
    return aFormaMateria(fila);
  } catch (error) {
    if (error?.code === "P2002") throw yaExiste(); // dos cambios iguales al mismo tiempo
    throw error;
  }
}

/** Da de alta una materia en el catálogo de la institución (sin asignarla a ningún curso). */
export async function crearMateria(institucionId, nombre) {
  const yaExiste = () => new ErrorDeInstitucion("Esa materia ya está en la lista", { campo: "materia" });

  // La base compara sin mayúsculas ni tildes (utf8mb4_unicode_ci): si ya está
  // "Matemática", "matematica" también cuenta como repetida.
  const repetida = await prisma.materias.findUnique({
    where: { institucion_id_nombre: { institucion_id: institucionId, nombre } },
    select: { id: true },
  });
  if (repetida) throw yaExiste();

  try {
    const materia = await prisma.materias.create({
      data: { institucion_id: institucionId, nombre },
      select: SELECCION_MATERIA,
    });
    return aFormaMateria(materia);
  } catch (error) {
    if (error?.code === "P2002") throw yaExiste(); // dos altas iguales al mismo tiempo
    throw error;
  }
}

/**
 * Quita una materia del catálogo. Solo si ningún curso la tiene: las cursadas
 * apuntan a la materia y borrarla se llevaría sus horarios y su historial.
 */
export async function eliminarMateria(institucionId, materiaId) {
  const materia = await prisma.materias.findFirst({
    where: { id: materiaId, institucion_id: institucionId },
    select: SELECCION_MATERIA,
  });
  if (!materia) throw noExiste("La materia");

  const cursos = materia._count.cursadas;
  if (cursos > 0) {
    throw new ErrorDeInstitucion(
      `${materia.nombre} se dicta en ${cursos} ${cursos === 1 ? "curso" : "cursos"}: quitala primero de ahí`
    );
  }

  await prisma.materias.delete({ where: { id: materia.id } });
}

// ---------------------------------------------------------------------------
// MATERIAS DE UN AULA (cursadas)
// ---------------------------------------------------------------------------

/**
 * Agrega una materia a un aula (crea la cursada). La materia tiene que ser:
 *   - una de la institución (sección "Materias"), o
 *   - una del catálogo común del superadmin: en ese caso se suma sola a las
 *     materias de la institución.
 * No se aceptan nombres sueltos: las materias nuevas se dan de alta en
 * "Materias", no al asignarlas.
 */
export async function agregarMateria(institucionId, aulaId, nombreMateria) {
  const aula = await prisma.aulas.findFirst({
    where: { id: aulaId, institucion_id: institucionId },
    select: { id: true },
  });
  if (!aula) throw noExiste("El curso");

  const propia = await prisma.materias.findUnique({
    where: { institucion_id_nombre: { institucion_id: institucionId, nombre: nombreMateria } },
    select: { nombre: true },
  });
  const delCatalogo = propia
    ? null
    : await prisma.catalogo_materias.findFirst({ where: { nombre: nombreMateria, activa: true }, select: { nombre: true } });
  if (!propia && !delCatalogo) {
    throw new ErrorDeInstitucion("Elegí una materia de la lista. Las nuevas se agregan en la sección Materias.", { campo: "materia", status: 400 });
  }
  nombreMateria = (propia ?? delCatalogo).nombre;

  // upsert = "buscá por esta clave única; si no está, creala".
  // institucion_id_nombre es el nombre que Prisma le da al UNIQUE compuesto
  // (institucion_id, nombre) de la tabla materias.
  const materia = await prisma.materias.upsert({
    where: { institucion_id_nombre: { institucion_id: institucionId, nombre: nombreMateria } },
    update: {},
    create: { institucion_id: institucionId, nombre: nombreMateria },
    select: { id: true, nombre: true },
  });

  const yaEsta = await prisma.cursadas.findFirst({
    where: { aula_id: aulaId, materia_id: materia.id },
    select: { id: true },
  });
  if (yaEsta) {
    throw new ErrorDeInstitucion(`${materia.nombre} ya está en este curso`, { campo: "materia" });
  }

  try {
    // Se pasan los ids sueltos (no `connect`): cursadas tiene FK compuestas
    // (aula + institución, materia + institución) que MariaDB verifica sola.
    const cursada = await prisma.cursadas.create({
      data: {
        institucion_id: institucionId,
        aula_id: aulaId,
        materia_id: materia.id,
        codigo_invitacion: generarCodigo(),
      },
      select: SELECCION_CURSADA,
    });
    return aFormaCursada(cursada);
  } catch (error) {
    if (error?.code === "P2002") {
      throw new ErrorDeInstitucion(`${materia.nombre} ya está en este curso`, { campo: "materia" });
    }
    throw error;
  }
}

/**
 * Quita una materia del aula. Solo se puede si está "limpia":
 *   - sin docente titular ni suplente asignado;
 *   - sin historial: notas y asistencias tienen ON DELETE RESTRICT (MariaDB
 *     frenaría el borrado con un error 500) y las actividades se borrarían en
 *     cascada, perdiendo la planificación que dejó un docente anterior.
 */
export async function quitarMateria(institucionId, cursadaId) {
  const cursada = await prisma.cursadas.findFirst({
    where: { id: cursadaId, institucion_id: institucionId },
    select: {
      profesor_id: true,
      profesor_suplente_id: true,
      _count: { select: { notas: true, asistencias: true, actividades: true } },
    },
  });
  if (!cursada) throw noExiste("La materia");

  if (cursada.profesor_id !== null || cursada.profesor_suplente_id !== null) {
    throw new ErrorDeInstitucion("La materia ya tiene un docente asignado: no se puede quitar");
  }

  const { notas, asistencias, actividades } = cursada._count;
  if (notas + asistencias + actividades > 0) {
    throw new ErrorDeInstitucion(
      "La materia tiene notas, asistencias o planificación cargadas: no se puede quitar"
    );
  }

  await prisma.cursadas.delete({ where: { id: cursadaId } });
}

// ---------------------------------------------------------------------------
// HORARIOS
// ---------------------------------------------------------------------------

/**
 * Agrega un bloque horario a una materia. Dos controles de superposición:
 *   1. con otro bloque del MISMO AULA ese día: un curso no puede tener dos
 *      materias a la misma hora;
 *   2. con otra clase del DOCENTE de la materia (titular o suplente), en este
 *      u otro curso o institución: una persona no puede dar dos clases a la
 *      vez (ver utils/choques.js).
 *
 * Dos bloques se superponen cuando cada uno empieza antes de que termine el
 * otro: inicioA < finB  y  finA > inicioB.
 */
export async function agregarHorario(institucionId, cursadaId, { dia, horaInicio, horaFin }) {
  const cursada = await prisma.cursadas.findFirst({
    where: { id: cursadaId, institucion_id: institucionId },
    select: {
      aula_id: true,
      aulas: { select: { anio_lectivo: true } },
      profesores_cursadas_profesor_idToprofesores: { select: { id: true, nombre: true, apellido: true } },
      profesores_cursadas_profesor_suplente_idToprofesores: { select: { id: true, nombre: true, apellido: true } },
    },
  });
  if (!cursada) throw noExiste("La materia");

  const inicio = horaADate(horaInicio);
  const fin = horaADate(horaFin);

  const choque = await prisma.horarios.findFirst({
    where: {
      dia_semana: dia,
      cursadas: { aula_id: cursada.aula_id },
      hora_inicio: { lt: fin },
      hora_fin: { gt: inicio },
    },
    select: { hora_inicio: true, hora_fin: true, cursadas: { select: { materias: { select: { nombre: true } } } } },
  });
  if (choque) {
    throw new ErrorDeInstitucion(
      `Se superpone con ${choque.cursadas.materias.nombre} (${dateAHora(choque.hora_inicio)} a ${dateAHora(choque.hora_fin)})`,
      { campo: "horaInicio" }
    );
  }

  // 2) El docente de la materia (y su suplente, si tiene) no puede estar dando
  //    otra clase a esa hora.
  const docentes = [
    cursada.profesores_cursadas_profesor_idToprofesores,
    cursada.profesores_cursadas_profesor_suplente_idToprofesores,
  ].filter(Boolean);
  for (const docente of docentes) {
    const ocupado = await choqueDelDocente(prisma, {
      profesorId: docente.id,
      anioLectivo: cursada.aulas.anio_lectivo,
      excluirCursadaId: cursadaId,
      bloques: [{ dia, inicio, fin }],
    });
    if (ocupado) {
      throw new ErrorDeInstitucion(
        `${docente.nombre} ${docente.apellido} ya da ${dondeEsElChoque(ocupado, institucionId)} ${cuandoEsElChoque(ocupado)}`,
        { campo: "horaInicio" }
      );
    }
  }

  const horario = await prisma.horarios.create({
    data: { cursada_id: cursadaId, dia_semana: dia, hora_inicio: inicio, hora_fin: fin },
    select: { id: true, dia_semana: true, hora_inicio: true, hora_fin: true },
  });

  return { id: horario.id, dia: horario.dia_semana, horaInicio: horaInicio, horaFin: horaFin };
}

export async function eliminarHorario(institucionId, horarioId) {
  // El horario se busca A TRAVÉS de su cursada: así se comprueba que sea de
  // esta institución sin guardar institucion_id en la tabla horarios.
  const horario = await prisma.horarios.findFirst({
    where: { id: horarioId, cursadas: { institucion_id: institucionId } },
    select: { id: true },
  });
  if (!horario) throw noExiste("El horario");

  await prisma.horarios.delete({ where: { id: horarioId } });
}
