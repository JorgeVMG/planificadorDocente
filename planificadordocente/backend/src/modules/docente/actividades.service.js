import { unlink } from "node:fs/promises";
import path from "node:path";
import { prisma } from "../../config/prisma.js";
import { idDeProfesor } from "./acceso.js";
import { fechaATexto } from "../../utils/fechas.js";
import { avisarAInstitucion } from "../notificaciones/avisar.js";
import { cambioDeFecha } from "../notificaciones/reglas.js";

export class ErrorDeActividad extends Error {
    constructor(mensaje, status = 400) {
        super(mensaje);
        this.name = "ErrorDeActividad";
        this.status = status;
    }
}

// Comprueba que la cursada pertenezca al docente
// titular o suplente que inició sesión.
async function comprobarAccesoCursada(usuarioId, cursadaId) {
    const filas = await prisma.$queryRaw`
    SELECT c.id
    FROM cursadas c
    INNER JOIN profesores p
      ON p.id = c.profesor_id
      OR p.id = c.profesor_suplente_id
    WHERE c.id = ${cursadaId}
      AND p.usuario_id = ${usuarioId}
    LIMIT 1
  `;

    if (filas.length === 0) {
        throw new ErrorDeActividad(
            "El aula no existe o no tenés permiso para acceder.",
            404
        );
    }
}

// ---------------------------------------------------------------------------
// AVISOS A LA INSTITUCIÓN (docs/superpowers/specs/2026-11-17-notificaciones-design.md)
//   examen o TP creado, movido de fecha o borrado → importante (mail al momento)
//   tema creado o movido de fecha                → menor (resumen diario)
// Las variantes de IA (con actividad de referencia) no avisan: son versiones
// del mismo examen. Editar sin cambiar la fecha tampoco avisa.
// ---------------------------------------------------------------------------

const NOMBRE_ACTIVIDAD = { examen: "el examen", trabajo_practico: "la entrega de TP", tema: "el tema" };

const fechaEnTexto = (fecha) => (fecha instanceof Date ? fechaATexto(fecha) : fecha ? String(fecha).slice(0, 10) : null);
const fechaCorta = (texto) => (texto ? texto.split("-").reverse().slice(0, 2).join("/") : null);

async function avisarActividad(usuarioId, actividad, accion) {
  if (actividad.actividadReferenciaId != null) return;
  const esEvaluacion = actividad.tipo !== "tema";
  if (accion === "borrada" && !esEvaluacion) return;

  const que = `${NOMBRE_ACTIVIDAD[actividad.tipo] ?? "la actividad"} "${actividad.titulo}"`;
  const fecha = fechaCorta(fechaEnTexto(actividad.fecha));
  const textos = {
    creada: ({ docente, materia }) => `${docente} cargó ${que} en ${materia}${fecha ? ` para el ${fecha}` : ""}`,
    movida: ({ docente, materia }) => `${docente} movió ${que} de ${materia} ${fecha ? `al ${fecha}` : "(sin fecha)"}`,
    borrada: ({ docente, materia }) => `${docente} borró ${que} de ${materia}`,
  };

  try {
    await avisarAInstitucion({
      cursadaId: Number(actividad.cursadaId),
      profesorId: await idDeProfesor(usuarioId),
      actorId: usuarioId,
      tipo: esEvaluacion ? "evaluacion" : "tema",
      importancia: esEvaluacion ? "alta" : "normal",
      titulo: textos[accion],
      enlace: "/institucion/cursos",
    });
  } catch (error) {
    console.error("[actividades] no se pudo avisar a la institución:", error.message);
  }
}

// Crea una actividad dentro de una cursada.
export async function crearActividad(
    usuarioId,
    cursadaId,
    datos
) {
    await comprobarAccesoCursada(usuarioId, cursadaId);

    // Si se indica una actividad de referencia,
    // comprobamos que pertenezca a la misma cursada.
    if (datos.actividad_referencia_id !== null) {
        const referencias = await prisma.$queryRaw`
      SELECT id
      FROM actividades
      WHERE id = ${datos.actividad_referencia_id}
        AND cursada_id = ${cursadaId}
      LIMIT 1
    `;

        if (referencias.length === 0) {
            throw new ErrorDeActividad(
                "La actividad de referencia no existe en esta aula."
            );
        }
    }

    const idActividad = await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`
      INSERT INTO actividades (
        cursada_id,
        tipo,
        titulo,
        descripcion,
        contenido,
        fecha,
        orden,
        duracion_clases,
        generado_por_ia,
        actividad_referencia_id
      )
      VALUES (
        ${cursadaId},
        ${datos.tipo},
        ${datos.titulo},
        ${datos.descripcion},
        ${datos.contenido},
        ${datos.fecha},
        ${datos.orden},
        ${datos.duracion_clases},
        ${datos.generado_por_ia ? 1 : 0},
        ${datos.actividad_referencia_id}
      )
    `;

        const resultado = await tx.$queryRaw`
      SELECT LAST_INSERT_ID() AS id
    `;

        return Number(resultado[0].id);
    });

    const actividad = await obtenerActividad(usuarioId, idActividad);
    await avisarActividad(usuarioId, actividad, "creada");
    return actividad;
}

// Edita los datos de una actividad (PUT /docente/actividades/:id).
// obtenerActividad comprueba antes que sea de una materia del docente.
export async function actualizarActividad(usuarioId, actividadId, datos) {
  const anterior = await obtenerActividad(usuarioId, actividadId);

  await prisma.$executeRaw`
    UPDATE actividades
    SET
      tipo = ${datos.tipo},
      titulo = ${datos.titulo},
      descripcion = ${datos.descripcion},
      contenido = ${datos.contenido},
      fecha = ${datos.fecha},
      orden = ${datos.orden},
      duracion_clases = ${datos.duracion_clases}
    WHERE id = ${actividadId}
  `;

  const actividad = await obtenerActividad(usuarioId, actividadId);
  if (cambioDeFecha(fechaEnTexto(anterior.fecha), fechaEnTexto(actividad.fecha))) {
    await avisarActividad(usuarioId, actividad, "movida");
  }
  return actividad;
}

// Obtiene una actividad comprobando los permisos.
export async function obtenerActividad(usuarioId, actividadId) {
    const filas = await prisma.$queryRaw`
    SELECT
      a.id,
      a.cursada_id AS cursadaId,
      a.tipo,
      a.titulo,
      a.descripcion,
      a.contenido,
      a.fecha,
      a.orden,
      a.duracion_clases AS duracionClases,
      a.generado_por_ia AS generadoPorIa,
      a.actividad_referencia_id AS actividadReferenciaId,
      a.fecha_creacion AS fechaCreacion
    FROM actividades a
    INNER JOIN cursadas c ON c.id = a.cursada_id
    INNER JOIN profesores p
      ON p.id = c.profesor_id
      OR p.id = c.profesor_suplente_id
    WHERE a.id = ${actividadId}
      AND p.usuario_id = ${usuarioId}
    LIMIT 1
  `;

    if (filas.length === 0) {
        throw new ErrorDeActividad(
            "La actividad no existe o no tenés permiso para acceder.",
            404
        );
    }

    return filas[0];
}

// Lista las actividades de una cursada.
export async function listarActividades(usuarioId, cursadaId) {
    await comprobarAccesoCursada(usuarioId, cursadaId);

    return prisma.$queryRaw`
    SELECT
      id,
      cursada_id AS cursadaId,
      tipo,
      titulo,
      descripcion,
      contenido,
      fecha,
      orden,
      duracion_clases AS duracionClases,
      generado_por_ia AS generadoPorIa,
      actividad_referencia_id AS actividadReferenciaId,
      fecha_creacion AS fechaCreacion
    FROM actividades
    WHERE cursada_id = ${cursadaId}
    ORDER BY
      orden IS NULL ASC,
      orden ASC,
      fecha_creacion DESC,
      id DESC
  `;
}

/**
 * Elimina una actividad y sus adjuntos.
 * Comprueba que el docente tenga acceso antes de borrar.
 */
export async function eliminarActividad(usuarioId, actividadId) {
  // Comprueba que la actividad pertenezca al docente (y guarda sus datos para el aviso).
  const borrada = await obtenerActividad(usuarioId, actividadId);

  // No permitimos eliminar una actividad que otras actividades
  // estén utilizando como referencia.
  const referencias = await prisma.$queryRaw`
    SELECT id
    FROM actividades
    WHERE actividad_referencia_id = ${actividadId}
    LIMIT 1
  `;

  if (referencias.length > 0) {
    throw new ErrorDeActividad(
      "No se puede eliminar esta actividad porque otras actividades la utilizan como referencia.",
      409
    );
  }

  // Ruta de los archivos adjuntos.
  const directorio = path.resolve(
    process.env.ADJUNTOS_DIR || "C:\\xampp\\miagenda-adjuntos"
  );

  // Busca los nombres internos de los archivos asociados.
  const archivos = await prisma.$queryRaw`
    SELECT url AS nombreInterno
    FROM adjuntos
    WHERE actividad_id = ${actividadId}
  `;

  const nombresInternos = archivos.map((archivo) => {
    const nombre = String(archivo.nombreInterno ?? "");

    // Evita que una ruta inválida permita borrar archivos ajenos.
    if (
      !nombre ||
      nombre !== path.basename(nombre) ||
      nombre === "." ||
      nombre === ".."
    ) {
      throw new ErrorDeActividad(
        "Se encontró un nombre de archivo adjunto no válido.",
        500
      );
    }

    return nombre;
  });

  // Elimina los registros relacionados en una sola transacción.
  await prisma.$transaction(async (tx) => {
    // 1. Eliminar las notas asociadas a la actividad.
    await tx.$executeRaw`
      DELETE FROM notas
      WHERE actividad_id = ${actividadId}
    `;

    // 2. Eliminar los registros de los adjuntos.
    await tx.$executeRaw`
      DELETE FROM adjuntos
      WHERE actividad_id = ${actividadId}
    `;

    // 3. Eliminar la actividad.
    await tx.$executeRaw`
      DELETE FROM actividades
      WHERE id = ${actividadId}
    `;
  });

  await avisarActividad(usuarioId, borrada, "borrada");

  // Elimina los archivos físicos después de confirmar la transacción.
  let archivosPendientes = 0;

  for (const nombre of nombresInternos) {
    const rutaFisica = path.join(directorio, nombre);

    try {
      await unlink(rutaFisica);
    } catch (error) {
      // Si el archivo ya no existe, no hace falta hacer nada.
      if (error.code !== "ENOENT") {
        archivosPendientes++;
      }
    }
  }

  // Informa si quedaron archivos físicos pendientes de eliminar.
  if (archivosPendientes > 0) {
    return {
      ok: true,
      mensaje:
        "La actividad se eliminó, pero algunos archivos físicos no pudieron borrarse.",
      archivosPendientes,
    };
  }

  return {
    ok: true,
    mensaje: "La actividad y sus datos relacionados se eliminaron correctamente.",
  };
}
