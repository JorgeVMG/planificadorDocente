/**
 * SERVICIO: AUSENCIAS DEL DOCENTE
 * -----------------------------------------------------------------------------
 * El docente anota qué día no va a dar (o no dio) una materia, el motivo y qué
 * contenidos quedan pendientes. Sirve para:
 *   - su historial personal (cuántas veces faltó a cada materia),
 *   - el seguimiento de lo pendiente (marca "recuperada" cuando lo dio),
 *   - avisarle al curso: opcionalmente publica un aviso en el mural.
 *
 * Privacidad: el MOTIVO y el detalle son de uso personal. El aviso del mural
 * solo dice que no habrá clase; nunca publica por qué.
 *
 * No reemplaza la justificación oficial ante la institución (lo dice el
 * requisito): la institución no ve esta tabla.
 */

import { avisarAInstitucion } from "../notificaciones/avisar.js";
import { prisma } from "../../config/prisma.js";
import { cursadaDelDocente, idDeProfesor, ErrorDelAula } from "./acceso.js";
import { textoAFecha, fechaATexto, finDelDiaArgentina } from "../../utils/fechas.js";

const SELECCION = {
  id: true,
  fecha: true,
  motivo: true,
  detalle: true,
  contenidos_pendientes: true,
  recuperada: true,
  publicacion_id: true,
  cursadas: {
    select: {
      id: true,
      materias: { select: { nombre: true } },
      aulas: { select: { nombre: true, instituciones: { select: { nombre: true } } } },
    },
  },
};

const aForma = (fila) => ({
  id: fila.id,
  fecha: fechaATexto(fila.fecha),
  motivo: fila.motivo,
  detalle: fila.detalle,
  contenidosPendientes: fila.contenidos_pendientes,
  recuperada: fila.recuperada,
  avisoPublicado: fila.publicacion_id !== null,
  cursadaId: fila.cursadas.id,
  materia: fila.cursadas.materias.nombre,
  aula: fila.cursadas.aulas.nombre,
  institucion: fila.cursadas.aulas.instituciones.nombre,
});

/** GET /docente/ausencias?cursadaId= — historial (más reciente primero) y un resumen. */
export async function listarAusencias(usuarioId, { cursadaId } = {}) {
  const profesorId = await idDeProfesor(usuarioId);

  const filas = await prisma.ausencias_docente.findMany({
    where: { profesor_id: profesorId, ...(cursadaId ? { cursada_id: cursadaId } : {}) },
    orderBy: [{ fecha: "desc" }, { id: "desc" }],
    select: SELECCION,
  });
  const ausencias = filas.map(aForma);

  return {
    ausencias,
    resumen: {
      total: ausencias.length,
      // pendientes = ausencias con contenidos anotados que todavía no se recuperaron
      pendientes: ausencias.filter((a) => a.contenidosPendientes && !a.recuperada).length,
    },
  };
}

/** "2026-10-22" → "jueves 22/10", para el texto del aviso. */
function fechaLegible(texto) {
  const diaDeLaSemana = new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    timeZone: "UTC", // es un día (columna DATE), no un instante: no se corre de zona
  }).format(textoAFecha(texto));
  const [, mes, dia] = texto.split("-");
  return `${diaDeLaSemana} ${dia}/${mes}`;
}

/** POST /docente/ausencias */
export async function registrarAusencia(usuarioId, datos) {
  const { profesorId, cursada } = await cursadaDelDocente(usuarioId, datos.cursadaId);
  const fecha = textoAFecha(datos.fecha);

  // Una ausencia por materia y por día (la base también lo exige con uq_ausencia).
  const repetida = await prisma.ausencias_docente.findUnique({
    where: { profesor_id_cursada_id_fecha: { profesor_id: profesorId, cursada_id: cursada.id, fecha } },
    select: { id: true },
  });
  if (repetida) {
    throw new ErrorDelAula("Ya registraste una ausencia en esa materia ese día", { status: 409, campo: "fecha" });
  }

  // Transacción: si falla el registro, tampoco queda el aviso publicado.
  const ausencia = await prisma.$transaction(async (tx) => {
    let publicacionId = null;

    if (datos.avisarEnMural) {
      const aviso = await tx.publicaciones.create({
        data: {
          tipo: "aviso",
          autor_usuario_id: usuarioId,
          institucion_id: cursada.institucionId,
          titulo: `Sin clase de ${cursada.materia} el ${fechaLegible(datos.fecha)}`,
          contenido:
            `La clase de ${cursada.materia} (${cursada.aula}) del ${fechaLegible(datos.fecha)} no se dicta ` +
            "por ausencia del docente. Los contenidos se retoman en la próxima clase.",
          // El aviso deja de mostrarse cuando termina ese día.
          fecha_expiracion: finDelDiaArgentina(datos.fecha),
          publicacion_aula: { create: [{ aula_id: cursada.aulaId }] },
        },
        select: { id: true },
      });
      publicacionId = aviso.id;
    }

    return tx.ausencias_docente.create({
      data: {
        profesor_id: profesorId,
        cursada_id: cursada.id,
        fecha,
        motivo: datos.motivo,
        detalle: datos.detalle ?? null,
        contenidos_pendientes: datos.contenidosPendientes ?? null,
        publicacion_id: publicacionId,
      },
      select: SELECCION,
    });
  });

  // Aviso importante a la institución. Sin motivo ni detalle (pueden ser
  // personales): la escuela ve el día, la materia y lo que queda pendiente.
  await avisarAInstitucion({
    cursadaId: cursada.id,
    profesorId,
    actorId: usuarioId,
    tipo: "ausencia",
    importancia: "alta",
    titulo: ({ docente, materia }) => `${docente} no da clase de ${materia} el ${fechaLegible(datos.fecha)}`,
    mensaje: datos.contenidosPendientes ? `Contenidos pendientes: ${datos.contenidosPendientes}` : null,
    enlace: "/institucion/docentes",
  });

  return aForma(ausencia);
}

/** Busca una ausencia del docente (si es de otro, para él "no existe"). */
async function ausenciaPropia(usuarioId, ausenciaId) {
  const profesorId = await idDeProfesor(usuarioId);
  const ausencia = await prisma.ausencias_docente.findFirst({
    where: { id: ausenciaId, profesor_id: profesorId },
    select: { id: true, publicacion_id: true, profesor_id: true, cursada_id: true, fecha: true, recuperada: true },
  });
  if (!ausencia) throw new ErrorDelAula("La ausencia no existe", { status: 404 });
  return ausencia;
}

/** PATCH /docente/ausencias/:id — seguimiento: ¿ya se dieron los contenidos pendientes? */
export async function marcarRecuperada(usuarioId, ausenciaId, recuperada) {
  const ausencia = await ausenciaPropia(usuarioId, ausenciaId);
  await prisma.ausencias_docente.update({ where: { id: ausencia.id }, data: { recuperada } });

  // Novedad menor (va al resumen diario): solo cuando pasa a recuperada.
  if (recuperada && !ausencia.recuperada) {
    await avisarAInstitucion({
      cursadaId: ausencia.cursada_id,
      profesorId: ausencia.profesor_id,
      actorId: usuarioId,
      tipo: "ausencia",
      importancia: "normal",
      titulo: ({ docente, materia }) =>
        `${docente} recuperó los contenidos de ${materia} del ${fechaLegible(fechaATexto(ausencia.fecha))}`,
      enlace: "/institucion/docentes",
    });
  }
}

/**
 * DELETE /docente/ausencias/:id — si se cargó por error. También se borra el
 * aviso que había publicado en el mural (ya no es cierto).
 */
export async function eliminarAusencia(usuarioId, ausenciaId) {
  const ausencia = await ausenciaPropia(usuarioId, ausenciaId);

  await prisma.$transaction(async (tx) => {
    await tx.ausencias_docente.delete({ where: { id: ausencia.id } });
    if (ausencia.publicacion_id) {
      await tx.publicaciones.deleteMany({ where: { id: ausencia.publicacion_id } });
    }
  });
}
