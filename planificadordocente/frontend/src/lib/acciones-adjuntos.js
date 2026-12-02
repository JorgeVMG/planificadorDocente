"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { COOKIE_SESION } from "@/lib/rutas";

const TAMANO_MAXIMO = 10 * 1024 * 1024;

const EXTENSIONES_PERMITIDAS = [
  ".pdf",
  ".doc",
  ".docx",
  ".ppt",
  ".pptx",
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
];

async function obtenerToken() {
  const almacenCookies = await cookies();
  return almacenCookies.get(COOKIE_SESION)?.value;
}

async function pedirAdjuntos(ruta, opciones = {}) {
  const token = await obtenerToken();

  if (!token) {
    return {
      ok: false,
      mensaje: "Tu sesión expiró. Iniciá sesión nuevamente.",
    };
  }

  try {
    const respuesta = await fetch(
      `${process.env.API_URL}${ruta}`,
      {
        ...opciones,
        headers: {
          Authorization: `Bearer ${token}`,
          ...opciones.headers,
        },
        cache: "no-store",
      }
    );

    const datos = await respuesta.json().catch(() => ({}));

    return {
      ok: respuesta.ok,
      datos,
      mensaje: datos.error ?? null,
    };
  } catch {
    return {
      ok: false,
      mensaje: "No se pudo conectar con el servidor.",
    };
  }
}

function idValido(id) {
  return Number.isSafeInteger(Number(id)) && Number(id) > 0;
}

export async function listarAdjuntos(actividadId) {
  if (!idValido(actividadId)) {
    return { ok: false, adjuntos: [], mensaje: "Actividad no válida." };
  }

  const resultado = await pedirAdjuntos(
    `/docente/actividades/${Number(actividadId)}/adjuntos`
  );

  return {
    ok: resultado.ok,
    adjuntos: resultado.datos?.adjuntos ?? [],
    mensaje: resultado.mensaje,
  };
}

export async function subirAdjunto(formulario) {
  const actividadId = Number(formulario.get("actividadId"));
  const archivo = formulario.get("archivo");

  if (!idValido(actividadId)) {
    return { ok: false, mensaje: "La actividad no es válida." };
  }

  if (
    !archivo ||
    typeof archivo.arrayBuffer !== "function" ||
    archivo.size === 0
  ) {
    return { ok: false, mensaje: "Seleccioná un archivo." };
  }

  if (archivo.size > TAMANO_MAXIMO) {
    return {
      ok: false,
      mensaje: "El archivo supera el límite de 10 MB.",
    };
  }

  const nombre = archivo.name;
  const extension = nombre.slice(nombre.lastIndexOf(".")).toLowerCase();

  if (!EXTENSIONES_PERMITIDAS.includes(extension)) {
    return {
      ok: false,
      mensaje: "Formato no permitido. Usá PDF, Word, PowerPoint o una imagen.",
    };
  }

  const nombreCodificado = encodeURIComponent(nombre);
  const contenido = Buffer.from(await archivo.arrayBuffer());

  const resultado = await pedirAdjuntos(
    `/docente/actividades/${actividadId}/adjuntos`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/octet-stream",
        "X-File-Name": nombreCodificado,
      },
      body: contenido,
    }
  );

  if (!resultado.ok) {
    return {
      ok: false,
      mensaje: resultado.mensaje ?? "No se pudo subir el archivo.",
    };
  }

  revalidatePath("/docente");

  return {
    ok: true,
    mensaje: "Archivo subido correctamente.",
  };
}

export async function eliminarAdjunto(adjuntoId) {
  if (!idValido(adjuntoId)) {
    return {
      ok: false,
      mensaje: "El identificador del adjunto no es válido.",
    };
  }

  const resultado = await pedirAdjuntos(
    `/docente/adjuntos/${Number(adjuntoId)}`,
    {
      method: "DELETE",
    }
  );

  if (!resultado.ok) {
    return {
      ok: false,
      mensaje:
        resultado.mensaje ?? "No se pudo eliminar el archivo.",
    };
  }

  revalidatePath("/docente");

  return {
    ok: true,
    mensaje: resultado.datos?.mensaje ?? "Adjunto eliminado correctamente.",
  };
}
