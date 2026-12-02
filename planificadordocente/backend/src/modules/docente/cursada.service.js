import { prisma } from "../../config/prisma.js";
import { filtroCursadasDelDocente } from "./acceso.js";
import { SELECCION_PLANIFICACION, aFormaPlanificacion } from "./planificacion.service.js";

export class ErrorDeCursada extends Error {
  constructor(mensaje, status = 404) {
    super(mensaje);
    this.name = "ErrorDeCursada";
    this.status = status;
  }
}

export async function verDetalleCursada(usuarioId, cursadaId) {
  const profesor = await prisma.profesores.findUnique({
    where: { usuario_id: usuarioId },
    select: { id: true },
  });

  if (!profesor) {
    throw new ErrorDeCursada(
      "Tu cuenta no tiene un perfil de docente",
      403
    );
  }

  const cursada = await prisma.cursadas.findFirst({
    where: {
      id: cursadaId,
      ...filtroCursadasDelDocente(profesor.id),
    },
    select: {
      id: true,

      materias: {
        select: {
          id: true,
          nombre: true,
        },
      },

      aulas: {
        select: {
          id: true,
          nombre: true,
          turno: true,
          anio_lectivo: true,
          codigo_publico: true,
          instituciones: {
            select: {
              nombre: true,
            },
          },
        },
      },

      actividades: {
        include: {
          // Solo los datos públicos del archivo. La columna `url` es el nombre
          // interno en el disco del servidor: nunca sale de la API.
          adjuntos: {
            select: { id: true, nombre_archivo: true, tipo_archivo: true, tamanio_kb: true, fecha_subida: true },
            orderBy: [{ fecha_subida: "desc" }, { id: "desc" }],
          },
        },
        // Orden de la planificación: el número de orden que pone el docente,
        // después la fecha. (En MariaDB los NULL quedan primero.)
        orderBy: [{ orden: "asc" }, { fecha: "asc" }, { id: "asc" }],
      },

      // Encabezado de la planificación anual (migración 005). null si no se cargó.
      planificaciones: { select: SELECCION_PLANIFICACION },
    },
  });

  if (!cursada) {
    throw new ErrorDeCursada(
      "El aula no existe o no tenés acceso a ella"
    );
  }

  return {
    cursadaId: cursada.id,

    materia: {
      id: cursada.materias.id,
      nombre: cursada.materias.nombre,
    },

    aula: {
      id: cursada.aulas.id,
      nombre: cursada.aulas.nombre,
      turno: cursada.aulas.turno,
      anioLectivo: cursada.aulas.anio_lectivo,
      codigoPublico: cursada.aulas.codigo_publico ?? null,
      institucion: cursada.aulas.instituciones.nombre,
    },

    planificacion: aFormaPlanificacion(cursada.planificaciones),

    // Los adjuntos con la misma forma que GET /docente/actividades/:id/adjuntos.
    actividades: cursada.actividades.map((actividad) => ({
      ...actividad,
      adjuntos: actividad.adjuntos.map((a) => ({
        id: a.id,
        actividadId: actividad.id,
        nombreArchivo: a.nombre_archivo,
        tipoArchivo: a.tipo_archivo,
        tamanioKb: a.tamanio_kb,
        fechaSubida: a.fecha_subida,
        url: `/api/v1/docente/adjuntos/${a.id}/descarga`,
      })),
    })),
  };
}
