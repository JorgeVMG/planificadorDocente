"use server";
/**
 * SERVER ACTIONS DEL PANEL DE PLATAFORMA (superadmin)
 * -----------------------------------------------------------------------------
 * Alta de instituciones y cambio de estado (habilitada / deshabilitada).
 *
 * La seguridad NO depende de esta capa: aunque alguien llamara a estas acciones
 * sin ser superadmin, la API responde 403 porque el router de plataforma tiene
 * authGuard + rolGuard("superadmin").
 */

import { revalidatePath } from "next/cache";
import { pedirApi, erroresPorCampo } from "@/lib/api";

const CAMPOS_INSTITUCION = ["nombre", "email", "cue", "gestion", "nivel", "direccion", "telefono"];

export async function crearInstitucion(estadoAnterior, datosFormulario) {
  const intento = (estadoAnterior?.intento ?? 0) + 1;

  // Lo que escribió el superadmin, para devolvérselo si hay errores.
  // La contraseña NO se devuelve.
  const valores = {};
  for (const campo of CAMPOS_INSTITUCION) {
    valores[campo] = String(datosFormulario.get(campo) ?? "").trim();
  }
  const password = String(datosFormulario.get("password") ?? "");

  const { ok, status, datos } = await pedirApi("/plataforma/instituciones", {
    metodo: "POST",
    cuerpo: { ...valores, password },
  });

  if (!ok) {
    return {
      intento,
      valores,
      errores: erroresPorCampo(datos),
      // 409 (email o CUE repetido): el mensaje ya aparece debajo del campo.
      mensaje: status === 409 ? null : datos.error,
    };
  }

  // revalidatePath le dice a Next: "los datos de /plataforma cambiaron, volvé a
  // dibujarla". Así la institución nueva aparece en la tabla sin recargar.
  revalidatePath("/plataforma");

  return {
    intento,
    valores: {}, // formulario en blanco para la próxima alta
    exito: `Se dio de alta "${datos.institucion.nombre}". Ya puede ingresar con ${datos.institucion.email}.`,
  };
}

export async function cambiarEstadoInstitucion(estadoAnterior, datosFormulario) {
  const id = String(datosFormulario.get("id") ?? "");
  // Los formularios solo mandan texto: "true" / "false" → booleano.
  const habilitada = datosFormulario.get("habilitada") === "true";

  const { ok, datos } = await pedirApi(`/plataforma/instituciones/${id}/estado`, {
    metodo: "PATCH",
    cuerpo: { habilitada },
  });

  if (!ok) return { error: datos.error ?? "No se pudo cambiar el estado" };

  revalidatePath("/plataforma");
  return { error: null };
}

export async function guardarMateriaCatalogo(_estado, form) {
  const nombre = String(form.get("nombre") ?? "").trim();
  const { ok, datos } = await pedirApi("/plataforma/materias", { metodo: "POST", cuerpo: { nombre } });
  if (!ok) return { error: datos.error ?? "No se pudo agregar la materia" };
  revalidatePath("/plataforma/materias");
  return { error: null, intento: Date.now() };
}

export async function cambiarEstadoMateriaCatalogo(_estado, form) {
  const id = String(form.get("id") ?? "");
  const activa = form.get("activa") === "true";
  const { ok, datos } = await pedirApi(`/plataforma/materias/${id}/estado`, { metodo: "PATCH", cuerpo: { activa } });
  if (!ok) return { error: datos.error ?? "No se pudo cambiar la materia" };
  revalidatePath("/plataforma/materias");
  return { error: null };
}
