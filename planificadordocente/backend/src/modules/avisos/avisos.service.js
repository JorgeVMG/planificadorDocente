/**
 * SERVICIO DE AVISOS Y MURAL DEL CURSO
 * -----------------------------------------------------------------------------
 * Requisito: "La institución o el profesor pueden publicar, editar y eliminar
 * avisos en una o más aulas cuando algo modifique el desarrollo normal de las
 * clases. Cada aviso tiene título, descripción, fecha y vigencia, y se muestra
 * en el mural del curso."
 *
 * Cómo se guarda (esquema v2, sin tablas nuevas):
 *   publicaciones     → el aviso (tipo = 'aviso'), con su autor y vigencia
 *                       (fecha_expiracion).
 *   publicacion_aula  → a qué cursos va dirigido (uno o más).
 *
 * Regla de la base (trigger trg_publicaciones_bi): todo aviso pertenece a UNA
 * institución. Si un docente elige cursos de dos escuelas distintas, se crea un
 * aviso por escuela (mismo texto).
 *
 * Quién publica dónde:
 *   institución → para TODA la institución: el aviso se guarda sin filas en
 *                 publicacion_aula y aparece en el mural de todos sus cursos.
 *   docente     → en los cursos donde dicta alguna materia (al menos uno).
 * Cada uno solo edita o borra los avisos que escribió.
 */

import { prisma } from "../../config/prisma.js";
import { filtroCursadasDelDocente } from "../docente/acceso.js";
import { notificar } from "../notificaciones/notificar.js";
import { usuarioDeInstitucion } from "../notificaciones/destinatarios.js";
import { finDelDiaArgentina, diaEnArgentina, hoyArgentina } from "../../utils/fechas.js";
import { resolverPeriodo, rangoDelMes } from "./avisos.periodo.js";

export class ErrorDeAviso extends Error {
  constructor(mensaje, { status = 400, campo = null } = {}) {
    super(mensaje);
    this.name = "ErrorDeAviso";
    this.status = status;
    this.campo = campo;
  }
}

// Columnas de un curso que se muestran al elegir destinatarios.
const SELECCION_AULA = {
  id: true,
  nombre: true,
  turno: true,
  anio_lectivo: true,
  institucion_id: true,
  instituciones: { select: { nombre: true } },
};

const aFormaAula = (a) => ({
  id: a.id,
  nombre: a.nombre,
  turno: a.turno,
  anioLectivo: a.anio_lectivo,
  institucionId: a.institucion_id,
  institucion: a.instituciones.nombre,
});

/**
 * Los cursos en los que este usuario puede publicar (y cuyo mural puede ver).
 * usuario = req.usuario → { id, tipo }.
 */
export async function cursosPermitidos(usuario) {
  let filtro;

  if (usuario.tipo === "institucion") {
    const institucion = await prisma.instituciones.findUnique({
      where: { usuario_id: usuario.id },
      select: { id: true, estado: true },
    });
    if (!institucion || institucion.estado !== "aprobada") {
      throw new ErrorDeAviso("Tu institución no está habilitada para operar", { status: 403 });
    }
    filtro = { institucion_id: institucion.id };
  } else {
    const profesor = await prisma.profesores.findUnique({
      where: { usuario_id: usuario.id },
      select: { id: true },
    });
    if (!profesor) throw new ErrorDeAviso("Tu cuenta no tiene perfil de docente", { status: 403 });
    // "some": el curso tiene AL MENOS una materia que dicta este docente.
    filtro = {
      instituciones: { estado: "aprobada" },
      cursadas: { some: filtroCursadasDelDocente(profesor.id) },
    };
  }

  const aulas = await prisma.aulas.findMany({
    where: filtro,
    select: SELECCION_AULA,
    orderBy: [{ anio_lectivo: "desc" }, { nombre: "asc" }, { turno: "asc" }],
  });
  return aulas.map(aFormaAula);
}

/** La institución del usuario, si está aprobada. Si no, no puede publicar. */
async function institucionHabilitada(usuario) {
  const institucion = await prisma.instituciones.findUnique({
    where: { usuario_id: usuario.id },
    select: { id: true, estado: true },
  });
  if (!institucion || institucion.estado !== "aprobada") {
    throw new ErrorDeAviso("Tu institución no está habilitada para operar", { status: 403 });
  }
  return institucion;
}

/** El docente tiene que elegir al menos un curso (la institución no elige). */
function exigirCursos(aulas) {
  if (aulas.length === 0) throw new ErrorDeAviso("Elegí al menos un curso", { campo: "aulas" });
}

/** Quién firmó el aviso, para mostrarlo en el mural. */
function nombreDelAutor(usuario) {
  if (usuario.profesores) return `Prof. ${usuario.profesores.nombre} ${usuario.profesores.apellido}`;
  if (usuario.instituciones_instituciones_usuario_idTousuarios) {
    return usuario.instituciones_instituciones_usuario_idTousuarios.nombre;
  }
  return "Institución";
}

// Columnas de un aviso que devuelve la API.
const SELECCION_AVISO = {
  id: true,
  titulo: true,
  contenido: true,
  fecha_publicacion: true,
  fecha_expiracion: true,
  publicacion_aula: { select: { aulas: { select: { id: true, nombre: true, turno: true } } } },
  usuarios: {
    select: {
      profesores: { select: { nombre: true, apellido: true } },
      instituciones_instituciones_usuario_idTousuarios: { select: { nombre: true } },
    },
  },
};

function aFormaAviso(fila) {
  const ahora = new Date();
  return {
    id: fila.id,
    titulo: fila.titulo,
    contenido: fila.contenido,
    fechaPublicacion: fila.fecha_publicacion.toISOString(),
    vigenteHasta: diaEnArgentina(fila.fecha_expiracion), // "AAAA-MM-DD" o null (sin vencimiento)
    vigente: fila.fecha_expiracion === null || fila.fecha_expiracion >= ahora,
    autor: nombreDelAutor(fila.usuarios),
    aulas: fila.publicacion_aula.map((pa) => pa.aulas),
  };
}

/**
 * Qué avisos entran según el origen pedido.
 *   propios  → los que escribió el usuario.
 *   docentes → (solo institución) los de su institución escritos por otros, es
 *              decir, por sus docentes. Si lo pide un docente, recibe los propios.
 */
async function filtroDeOrigen(usuario, origen) {
  if (origen === "docentes" && usuario.tipo === "institucion") {
    const institucion = await prisma.instituciones.findUnique({
      where: { usuario_id: usuario.id },
      select: { id: true },
    });
    if (institucion) {
      return {
        origen: "docentes",
        where: { tipo: "aviso", institucion_id: institucion.id, NOT: { autor_usuario_id: usuario.id } },
      };
    }
  }
  return { origen: "propios", where: { tipo: "aviso", autor_usuario_id: usuario.id } };
}

/**
 * GET /avisos — los avisos de UN mes (para que la lista no se acumule), el
 * resumen por mes para la fila de meses, y los cursos donde puede publicar.
 *   filtro = { anio?, mes?, origen } (ya validado con esquemaFiltroAvisos)
 * El cálculo de qué mes mostrar está en avisos.periodo.js (con tests).
 */
export async function listarMisAvisos(usuario, filtro = {}) {
  const { origen, where } = await filtroDeOrigen(usuario, filtro.origen);

  // Para el resumen alcanza con la fecha de cada aviso (una sola columna).
  const [aulas, fechas] = await Promise.all([
    cursosPermitidos(usuario),
    prisma.publicaciones.findMany({ where, select: { fecha_publicacion: true } }),
  ]);

  const { anio, mes, resumen } = resolverPeriodo(filtro, fechas.map((f) => f.fecha_publicacion));
  const { desde, hasta } = rangoDelMes(anio, mes);

  const avisos = await prisma.publicaciones.findMany({
    where: { ...where, fecha_publicacion: { gte: desde, lt: hasta } },
    orderBy: { fecha_publicacion: "desc" },
    select: SELECCION_AVISO,
  });

  return { aulas, avisos: avisos.map(aFormaAviso), periodo: { anio, mes, origen }, resumen };
}

/** La vigencia no puede ser un día que ya pasó. */
function exigirVigenciaFutura(vigenteHasta) {
  if (vigenteHasta && vigenteHasta < hoyArgentina()) {
    throw new ErrorDeAviso("La vigencia no puede ser un día que ya pasó", { campo: "vigenteHasta" });
  }
}

/** POST /avisos */
export async function crearAviso(usuario, datos) {
  exigirVigenciaFutura(datos.vigenteHasta);

  // La institución publica para toda la institución: sin cursos (se ignoran si vinieran).
  if (usuario.tipo === "institucion") {
    const institucion = await institucionHabilitada(usuario);
    const creado = await prisma.publicaciones.create({
      data: {
        tipo: "aviso",
        autor_usuario_id: usuario.id,
        institucion_id: institucion.id,
        titulo: datos.titulo,
        contenido: datos.contenido,
        fecha_expiracion: datos.vigenteHasta ? finDelDiaArgentina(datos.vigenteHasta) : null,
      },
      select: { id: true },
    });
    return [creado];
  }

  exigirCursos(datos.aulas);

  // Solo cursos permitidos para este usuario.
  const permitidos = await cursosPermitidos(usuario);
  const elegidos = permitidos.filter((a) => datos.aulas.includes(a.id));
  if (elegidos.length !== new Set(datos.aulas).size) {
    throw new ErrorDeAviso("Elegiste un curso en el que no podés publicar", { campo: "aulas" });
  }

  // Un aviso por institución (regla de la base, ver arriba).
  const porInstitucion = Object.groupBy(elegidos, (aula) => aula.institucionId);

  const creados = await prisma.$transaction(
    Object.entries(porInstitucion).map(([institucionId, aulas]) =>
      prisma.publicaciones.create({
        data: {
          tipo: "aviso",
          autor_usuario_id: usuario.id,
          institucion_id: Number(institucionId),
          titulo: datos.titulo,
          contenido: datos.contenido,
          fecha_expiracion: datos.vigenteHasta ? finDelDiaArgentina(datos.vigenteHasta) : null,
          // Escritura anidada: crea también las filas de publicacion_aula.
          publicacion_aula: { create: aulas.map((aula) => ({ aula_id: aula.id })) },
        },
        select: { id: true },
      })
    )
  );

  // Novedad menor para la institución (va al resumen diario) cuando publica un docente.
  if (usuario.tipo === "profesor") await avisarAvisoDeDocente(usuario, datos, porInstitucion);
  return creados;
}

/** "Ana Gómez publicó un aviso en el mural de 3° B: …" a cada institución involucrada. */
async function avisarAvisoDeDocente(usuario, datos, porInstitucion) {
  try {
    const profesor = await prisma.profesores.findUnique({
      where: { usuario_id: usuario.id },
      select: { nombre: true, apellido: true },
    });
    const docente = profesor ? `${profesor.nombre} ${profesor.apellido}` : "Un docente";
    for (const [institucionId, aulas] of Object.entries(porInstitucion)) {
      const cursos = aulas.map((a) => a.nombre).join(", ");
      await notificar({
        usuarios: [await usuarioDeInstitucion(Number(institucionId))],
        actorId: usuario.id,
        tipo: "mural",
        importancia: "normal",
        titulo: `${docente} publicó un aviso en el mural de ${cursos}: "${datos.titulo}"`,
        mensaje: datos.contenido,
        enlace: "/institucion/avisos?origen=docentes", // pestaña "Avisos de docentes"
      });
    }
  } catch (error) {
    console.error("[avisos] no se pudo avisar a la institución:", error.message);
  }
}

/** Busca un aviso del usuario (si no es suyo, para él "no existe"). */
async function avisoPropio(usuario, avisoId) {
  const aviso = await prisma.publicaciones.findFirst({
    where: { id: avisoId, tipo: "aviso", autor_usuario_id: usuario.id },
    select: { id: true, institucion_id: true },
  });
  if (!aviso) throw new ErrorDeAviso("El aviso no existe", { status: 404 });
  return aviso;
}

/** PUT /avisos/:id — cambia texto, vigencia y destinatarios. */
export async function editarAviso(usuario, avisoId, datos) {
  exigirVigenciaFutura(datos.vigenteHasta);
  const aviso = await avisoPropio(usuario, avisoId);

  // Institución: el aviso queda para toda la institución. Si era uno viejo con
  // cursos elegidos, se le quitan (pasa a verse en todos los cursos).
  if (usuario.tipo === "institucion") {
    await prisma.$transaction([
      prisma.publicacion_aula.deleteMany({ where: { publicacion_id: aviso.id } }),
      prisma.publicaciones.update({
        where: { id: aviso.id },
        data: {
          titulo: datos.titulo,
          contenido: datos.contenido,
          fecha_expiracion: datos.vigenteHasta ? finDelDiaArgentina(datos.vigenteHasta) : null,
        },
      }),
    ]);
    return;
  }

  exigirCursos(datos.aulas);

  // Al editar, los cursos tienen que ser de la misma institución del aviso.
  const permitidos = (await cursosPermitidos(usuario)).filter((a) => a.institucionId === aviso.institucion_id);
  const idsPermitidos = new Set(permitidos.map((a) => a.id));
  if (!datos.aulas.every((id) => idsPermitidos.has(id))) {
    throw new ErrorDeAviso("Elegí cursos de la misma institución del aviso", { campo: "aulas" });
  }

  // Se reemplazan los destinatarios: se borran los anteriores y se crean los nuevos.
  await prisma.$transaction([
    prisma.publicacion_aula.deleteMany({ where: { publicacion_id: aviso.id } }),
    prisma.publicaciones.update({
      where: { id: aviso.id },
      data: {
        titulo: datos.titulo,
        contenido: datos.contenido,
        fecha_expiracion: datos.vigenteHasta ? finDelDiaArgentina(datos.vigenteHasta) : null,
        publicacion_aula: { create: [...new Set(datos.aulas)].map((id) => ({ aula_id: id })) },
      },
    }),
  ]);
}

/** DELETE /avisos/:id — la base borra en cascada sus destinatarios. */
export async function eliminarAviso(usuario, avisoId) {
  const aviso = await avisoPropio(usuario, avisoId);
  await prisma.publicaciones.delete({ where: { id: aviso.id } });
}

/**
 * GET /avisos/mural/:aulaId — el mural de un curso: avisos VIGENTES dirigidos a
 * ese curso, o a toda la institución (un aviso sin cursos es para todos).
 */
export async function muralDelCurso(usuario, aulaId) {
  const aula = (await cursosPermitidos(usuario)).find((a) => a.id === aulaId);
  if (!aula) throw new ErrorDeAviso("El curso no existe o no tenés acceso", { status: 404 });

  return { aula, avisos: await avisosVigentesDelCurso(aula.id, aula.institucionId) };
}

/**
 * Avisos VIGENTES de un curso: los dirigidos a ese curso y los que van a toda la
 * institución (sin cursos). La usan el mural del docente y el mural público
 * (modules/publico), que no tiene usuario: por eso recibe ids, no el usuario.
 */
export async function avisosVigentesDelCurso(aulaId, institucionId) {
  const avisos = await prisma.publicaciones.findMany({
    where: {
      tipo: "aviso",
      AND: [
        // vigente: sin vencimiento o con vencimiento futuro
        { OR: [{ fecha_expiracion: null }, { fecha_expiracion: { gte: new Date() } }] },
        // destino: este curso, o toda la institución
        {
          OR: [
            { publicacion_aula: { some: { aula_id: aulaId } } },
            { institucion_id: institucionId, publicacion_aula: { none: {} } },
          ],
        },
      ],
    },
    orderBy: { fecha_publicacion: "desc" },
    select: SELECCION_AVISO,
  });

  return avisos.map(aFormaAviso);
}
