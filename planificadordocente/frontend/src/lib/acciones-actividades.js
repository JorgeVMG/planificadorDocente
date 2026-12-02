
"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { COOKIE_SESION } from "@/lib/rutas";
import { pedirApi } from "@/lib/api";

export async function crearActividad(formulario) {
  const almacenCookies = await cookies();
  const token = almacenCookies.get(COOKIE_SESION)?.value;

  if (!token) {
    return {
      ok: false,
      mensaje: "Tu sesión expiró. Iniciá sesión nuevamente.",
    };
  }

  const cursadaId = Number(formulario.get("cursadaId"));

  if (!Number.isSafeInteger(cursadaId) || cursadaId <= 0) {
    return {
      ok: false,
      mensaje: "El identificador del aula no es válido.",
    };
  }

  const datos = {
    tipo: formulario.get("tipo"),
    titulo: String(formulario.get("titulo") ?? "").trim(),
    descripcion: String(formulario.get("descripcion") ?? "").trim(),
    contenido: String(formulario.get("contenido") ?? "").trim(),
    fecha: formulario.get("fecha") || null,
    orden: formulario.get("orden") || null,
    duracion_clases: formulario.get("duracion_clases") || null,
    generado_por_ia: false,
    actividad_referencia_id: null,
  };

  if (!datos.titulo) {
    return {
      ok: false,
      mensaje: "El título de la actividad es obligatorio.",
    };
  }

  try {
    const respuesta = await fetch(
      `${process.env.API_URL}/docente/cursadas/${cursadaId}/actividades`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(datos),
        cache: "no-store",
      }
    );

    const resultado = await respuesta.json().catch(() => ({}));

    if (!respuesta.ok) {
      const errores = resultado.detalles
        ?.map((detalle) => detalle.mensaje)
        .filter(Boolean)
        .join(" ");

      return {
        ok: false,
        mensaje:
          errores ||
          resultado.error ||
          "No se pudo crear la actividad.",
      };
    }

    revalidatePath(`/docente/cursadas/${cursadaId}`);
    revalidatePath("/docente/evaluaciones");

    return {
      ok: true,
      mensaje: "Actividad creada correctamente.",
      actividad: resultado.actividad,
    };
  } catch {
    return {
      ok: false,
      mensaje: "No se pudo conectar con el servidor.",
    };
  }
}
/**
 * Edita una actividad: PUT /docente/actividades/:id con los mismos campos que
 * el alta. El formulario manda también cursadaId para refrescar la página.
 */
export async function editarActividad(formulario) {
  const actividadId = Number(formulario.get("actividadId"));
  const cursadaId = Number(formulario.get("cursadaId"));

  if (!Number.isSafeInteger(actividadId) || actividadId <= 0) {
    return { ok: false, mensaje: "El identificador de la actividad no es válido." };
  }

  const datos = {
    tipo: formulario.get("tipo"),
    titulo: String(formulario.get("titulo") ?? "").trim(),
    descripcion: String(formulario.get("descripcion") ?? "").trim(),
    contenido: String(formulario.get("contenido") ?? "").trim(),
    fecha: formulario.get("fecha") || null,
    orden: formulario.get("orden") || null,
    duracion_clases: formulario.get("duracion_clases") || null,
  };

  if (!datos.titulo) {
    return { ok: false, mensaje: "El título de la actividad es obligatorio." };
  }

  const { ok, datos: respuesta } = await pedirApi(`/docente/actividades/${actividadId}`, {
    metodo: "PUT",
    cuerpo: datos,
  });

  if (!ok) {
    const errores = respuesta.detalles?.map((detalle) => detalle.mensaje).filter(Boolean).join(" ");
    return { ok: false, mensaje: errores || respuesta.error || "No se pudo guardar la actividad." };
  }

  if (Number.isSafeInteger(cursadaId) && cursadaId > 0) {
    revalidatePath(`/docente/cursadas/${cursadaId}`);
  }
  revalidatePath("/docente/evaluaciones");

  return { ok: true, mensaje: "Actividad actualizada correctamente.", actividad: respuesta.actividad };
}

export async function eliminarActividadAction(actividadId) {
  try {
    // Validar el identificador antes de llamar a la API.
    const id = Number(actividadId);

    if (!Number.isInteger(id) || id <= 0) {
      return {
        ok: false,
        error: "El identificador de la actividad no es válido.",
      };
    }

    // Obtener el token de la sesión actual.
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_SESION)?.value;

    if (!token) {
      return {
        ok: false,
        error: "Tu sesión expiró. Iniciá sesión nuevamente.",
      };
    }

    // Verificar que la URL de la API esté configurada.
    if (!process.env.API_URL) {
      return {
        ok: false,
        error: "No está configurada la URL de la API.",
      };
    }

    // Solicitar al backend que elimine la actividad.
    const respuesta = await fetch(
      `${process.env.API_URL}/docente/actividades/${id}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      }
    );

    const datos = await respuesta.json().catch(() => null);

    if (!respuesta.ok || datos?.ok === false) {
      return {
        ok: false,
        error:
          datos?.error ??
          datos?.mensaje ??
          "No se pudo eliminar la actividad.",
      };
    }

    return {
      ok: true,
      mensaje:
        datos?.mensaje ?? "La actividad se eliminó correctamente.",
    };
  } catch (error) {
    console.error("Error al eliminar la actividad:", error);

    return {
      ok: false,
      error:
        "No se pudo conectar con el servidor. Intentá nuevamente.",
    };
  }
}