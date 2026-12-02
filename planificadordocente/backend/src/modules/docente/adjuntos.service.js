import { randomUUID } from "node:crypto";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { prisma } from "../../config/prisma.js";
import {
  TAMANO_MAXIMO_ADJUNTO,
  EXTENSIONES_ADJUNTO_PERMITIDAS,
  esquemaNombreAdjunto,
} from "./adjuntos.schemas.js";

// Fuera de htdocs: los archivos no quedan expuestos como contenido público.
const DIRECTORIO_ADJUNTOS =
  process.env.ADJUNTOS_DIR || "C:\\xampp\\miagenda-adjuntos";

export class ErrorDeAdjunto extends Error {
  constructor(mensaje, { status = 400 } = {}) {
    super(mensaje);
    this.name = "ErrorDeAdjunto";
    this.status = status;
  }
}

const TIPOS_POR_EXTENSION = {
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".ppt": "application/vnd.ms-powerpoint",
  ".pptx":
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

function validarContenido(buffer, nombre) {
  const extension = path.extname(nombre).toLowerCase();

  if (!EXTENSIONES_ADJUNTO_PERMITIDAS.includes(extension)) {
    throw new ErrorDeAdjunto("La extensión del archivo no está permitida", {
      status: 415,
    });
  }

  // PDF: comienza con %PDF-
  if (extension === ".pdf") {
    if (buffer.subarray(0, 5).toString() !== "%PDF-") {
      throw new ErrorDeAdjunto("El contenido no parece ser un PDF", {
        status: 415,
      });
    }
  }

  // Imágenes JPEG.
  if ([".jpg", ".jpeg"].includes(extension)) {
    if (
      buffer.length < 3 ||
      buffer[0] !== 0xff ||
      buffer[1] !== 0xd8 ||
      buffer[2] !== 0xff
    ) {
      throw new ErrorDeAdjunto("La imagen JPEG no es válida", {
        status: 415,
      });
    }
  }

  // Imágenes PNG.
  if (extension === ".png") {
    const firmaPNG = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);

    if (
      buffer.length < 8 ||
      !buffer.subarray(0, 8).equals(firmaPNG)
    ) {
      throw new ErrorDeAdjunto("La imagen PNG no es válida", {
        status: 415,
      });
    }
  }

  // Imágenes WebP: RIFF....WEBP
  if (extension === ".webp") {
    if (
      buffer.length < 12 ||
      buffer.toString("ascii", 0, 4) !== "RIFF" ||
      buffer.toString("ascii", 8, 12) !== "WEBP"
    ) {
      throw new ErrorDeAdjunto("La imagen WebP no es válida", {
        status: 415,
      });
    }
  }

  // Word y PowerPoint antiguos: firma de documento OLE.
  if ([".doc", ".ppt"].includes(extension)) {
    const firmaOLE = Buffer.from([
      0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1,
    ]);

    if (
      buffer.length < 8 ||
      !buffer.subarray(0, 8).equals(firmaOLE)
    ) {
      throw new ErrorDeAdjunto(
        "El documento Word o PowerPoint no tiene una firma válida",
        { status: 415 }
      );
    }
  }

  // DOCX y PPTX son paquetes ZIP. Esta comprobación verifica su firma,
  // pero no sustituye el análisis completo de su estructura interna.
  if ([".docx", ".pptx"].includes(extension)) {
    const esZip =
      buffer.length >= 4 &&
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      buffer[2] === 0x03 &&
      buffer[3] === 0x04;

    if (!esZip) {
      throw new ErrorDeAdjunto(
        "El archivo Word o PowerPoint moderno no tiene una firma válida",
        { status: 415 }
      );
    }
  }

  return TIPOS_POR_EXTENSION[extension];
}

/**
 * Comprueba que la actividad pertenezca a una cursada del docente.
 * req.usuario.id es el id del usuario autenticado, no el id de profesores.
 */
async function comprobarAccesoActividad(usuarioId, actividadId) {
  const filas = await prisma.$queryRaw`
    SELECT a.id AS actividadId
    FROM actividades a
    INNER JOIN cursadas c ON c.id = a.cursada_id
    INNER JOIN profesores p
      ON p.id = c.profesor_id OR p.id = c.profesor_suplente_id
    WHERE a.id = ${actividadId}
      AND p.usuario_id = ${usuarioId}
    LIMIT 1
  `;

  if (filas.length === 0) {
    throw new ErrorDeAdjunto(
      "La actividad no existe o no tenés permiso para acceder",
      { status: 404 }
    );
  }
}

/**
 * Guarda un archivo y registra sus metadatos en adjuntos.
 * El archivo físico utiliza un nombre aleatorio, no el nombre del usuario.
 */
export async function subirAdjuntoActividad(
  usuarioId,
  actividadId,
  nombreOriginal,
  buffer
) {
  const resultadoNombre = esquemaNombreAdjunto.safeParse(nombreOriginal);

  if (!resultadoNombre.success) {
    throw new ErrorDeAdjunto(resultadoNombre.error.issues[0].message);
  }

  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new ErrorDeAdjunto("No se recibió un archivo válido");
  }

  if (buffer.length > TAMANO_MAXIMO_ADJUNTO) {
    throw new ErrorDeAdjunto("El archivo supera el límite de 10 MB", {
      status: 413,
    });
  }

  // No guardamos nada antes de comprobar los permisos.
  await comprobarAccesoActividad(usuarioId, actividadId);

  const nombre = resultadoNombre.data;
  const tipoArchivo = validarContenido(buffer, nombre);
  const extension = path.extname(nombre).toLowerCase();
  const nombreInterno = `${randomUUID()}${extension}`;

  await mkdir(DIRECTORIO_ADJUNTOS, { recursive: true });

  const rutaFisica = path.join(DIRECTORIO_ADJUNTOS, nombreInterno);

  // wx impide sobrescribir un archivo si ya existiera ese nombre.
  await writeFile(rutaFisica, buffer, { flag: "wx" });

  try {
    const idAdjunto = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        INSERT INTO adjuntos (
          actividad_id,
          publicacion_id,
          subido_por,
          nombre_archivo,
          url,
          tipo_archivo,
          tamanio_kb
        )
        VALUES (
          ${actividadId},
          NULL,
          ${usuarioId},
          ${nombre},
          ${nombreInterno},
          ${tipoArchivo},
          ${Math.ceil(buffer.length / 1024)}
        )
      `;

      const resultado = await tx.$queryRaw`
        SELECT LAST_INSERT_ID() AS id
      `;

      return Number(resultado[0].id);
    });

    return {
      id: idAdjunto,
      actividadId,
      nombreArchivo: nombre,
      tipoArchivo,
      tamanioKb: Math.ceil(buffer.length / 1024),
      url: `/api/v1/docente/adjuntos/${idAdjunto}/descarga`,
    };
  } catch (error) {
    // Si falla MariaDB, quitamos el archivo para no dejarlo huérfano.
    await unlink(rutaFisica).catch(() => { });
    throw error;
  }
}

/** Lista los archivos adjuntos de una actividad accesible para el docente. */
export async function listarAdjuntosActividad(usuarioId, actividadId) {
  await comprobarAccesoActividad(usuarioId, actividadId);

  const filas = await prisma.$queryRaw`
    SELECT
      id,
      actividad_id AS actividadId,
      nombre_archivo AS nombreArchivo,
      tipo_archivo AS tipoArchivo,
      tamanio_kb AS tamanioKb,
      fecha_subida AS fechaSubida
    FROM adjuntos
    WHERE actividad_id = ${actividadId}
    ORDER BY fecha_subida DESC, id DESC
  `;

  return filas.map((fila) => ({
    ...fila,
    id: Number(fila.id),
    actividadId: Number(fila.actividadId),
    url: `/api/v1/docente/adjuntos/${fila.id}/descarga`,
  }));
}

/** Devuelve la ruta privada solo si el docente tiene acceso a la actividad. */
export async function obtenerAdjuntoParaDescarga(usuarioId, adjuntoId) {
  const filas = await prisma.$queryRaw`
    SELECT
      ad.id,
      ad.nombre_archivo AS nombreArchivo,
      ad.url AS nombreInterno,
      ad.tipo_archivo AS tipoArchivo
    FROM adjuntos ad
    INNER JOIN actividades a ON a.id = ad.actividad_id
    INNER JOIN cursadas c ON c.id = a.cursada_id
    INNER JOIN profesores p
      ON p.id = c.profesor_id OR p.id = c.profesor_suplente_id
    WHERE ad.id = ${adjuntoId}
      AND p.usuario_id = ${usuarioId}
    LIMIT 1
  `;

  if (filas.length === 0) {
    throw new ErrorDeAdjunto("El archivo no existe o no tenés permiso", {
      status: 404,
    });
  }

  const adjunto = filas[0];

  // Nunca se permite que el valor de la BD introduzca otra carpeta.
  const nombreInterno = path.basename(adjunto.nombreInterno);
  const rutaFisica = path.resolve(DIRECTORIO_ADJUNTOS, nombreInterno);

  if (path.dirname(rutaFisica) !== path.resolve(DIRECTORIO_ADJUNTOS)) {
    throw new ErrorDeAdjunto("La ruta del archivo no es válida", {
      status: 400,
    });
  }

  return {
    rutaFisica,
    nombreArchivo: adjunto.nombreArchivo,
    tipoArchivo: adjunto.tipoArchivo,
  };
}

export async function eliminarAdjunto(usuarioId, adjuntoId) {
  const idUsuario = Number(usuarioId);
  const idAdjunto = Number(adjuntoId);

  if (!Number.isSafeInteger(idUsuario) || idUsuario <= 0) {
    throw new ErrorDeAdjunto("El usuario no es válido", {
      status: 401,
    });
  }

  if (!Number.isSafeInteger(idAdjunto) || idAdjunto <= 0) {
    throw new ErrorDeAdjunto("El identificador del adjunto no es válido", {
      status: 400,
    });
  }

  // Buscar el adjunto y comprobar que pertenezca a una actividad
  // de una cursada del docente autenticado.
  const filas = await prisma.$queryRaw`
    SELECT
      ad.id,
      ad.url AS nombreInterno
    FROM adjuntos ad
    INNER JOIN actividades a
      ON a.id = ad.actividad_id
    INNER JOIN cursadas c
      ON c.id = a.cursada_id
    INNER JOIN profesores p
      ON p.id = c.profesor_id
      OR p.id = c.profesor_suplente_id
    WHERE ad.id = ${idAdjunto}
      AND p.usuario_id = ${idUsuario}
    LIMIT 1
  `;

  if (filas.length === 0) {
    throw new ErrorDeAdjunto(
      "El adjunto no existe o no tenés permiso para eliminarlo",
      { status: 404 }
    );
  }

  // La columna url contiene el nombre interno, no la ruta completa.
  const nombreInterno = String(filas[0].nombreInterno ?? "");

  if (
    !nombreInterno ||
    nombreInterno !== path.basename(nombreInterno) ||
    nombreInterno === "." ||
    nombreInterno === ".."
  ) {
    throw new ErrorDeAdjunto(
      "La ruta del archivo no es válida",
      { status: 500 }
    );
  }

  const directorio = path.resolve(DIRECTORIO_ADJUNTOS);
  const rutaFisica = path.resolve(directorio, nombreInterno);

  // Evitar eliminar archivos fuera del directorio de adjuntos.
  if (path.dirname(rutaFisica) !== directorio) {
    throw new ErrorDeAdjunto(
      "La ruta del archivo no es válida",
      { status: 500 }
    );
  }

  // Eliminar el registro de la base de datos.
  await prisma.$executeRaw`
    DELETE FROM adjuntos
    WHERE id = ${idAdjunto}
  `;

  // Eliminar el archivo físico. unlink ya está importado al comienzo.
  try {
    await unlink(rutaFisica);
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error(
        "El registro se eliminó, pero falló la eliminación física:",
        error
      );

      throw new ErrorDeAdjunto(
        "El registro se eliminó, pero no se pudo borrar el archivo físico",
        { status: 500 }
      );
    }
  }

  return {
    ok: true,
    mensaje: "Adjunto eliminado correctamente",
    adjuntoId: idAdjunto,
  };
}
