"use server";
/**
 * SERVER ACTIONS DE LICENCIAS
 * -----------------------------------------------------------------------------
 * Docente:      solicitarLicencia (useActionState) · cancelarLicencia (BotonConfirmar)
 * Institución:  resolverCursoLicencia · justificarLicencia (useActionState)
 *
 * Cada una redibuja las dos pantallas de licencias, la agenda y el mural
 * (una resolución publica o cambia un aviso del curso).
 */

import { revalidatePath } from "next/cache";
import { pedirApi, erroresPorCampo } from "@/lib/api";

function redibujar() {
  revalidatePath("/docente/licencias");
  revalidatePath("/institucion/licencias");
  revalidatePath("/docente/agenda");
  revalidatePath("/docente");
  revalidatePath("/docente/cursadas/[id]/mural", "page");
}

export async function solicitarLicencia(estadoAnterior, datosFormulario) {
  const intento = (estadoAnterior?.intento ?? 0) + 1;
  const leer = (campo) => String(datosFormulario.get(campo) ?? "").trim();
  const valores = {
    institucionId: leer("institucionId"),
    cursadaIds: datosFormulario.getAll("cursadaIds").map(String),
    fechaDesde: leer("fechaDesde"),
    fechaHasta: leer("fechaHasta"),
    motivo: leer("motivo"),
    detalle: leer("detalle"),
  };

  const { ok, datos } = await pedirApi("/docente/licencias", { metodo: "POST", cuerpo: valores });
  if (!ok) {
    const errores = erroresPorCampo(datos);
    return { intento, valores, errores, mensaje: Object.keys(errores).length > 0 ? null : datos.error, exito: null };
  }

  redibujar();
  return {
    intento,
    valores: {},
    errores: {},
    mensaje: null,
    exito: `Licencia enviada a ${datos.licencia.institucion.nombre}. Te avisamos cuando la resuelvan.`,
  };
}

/** BotonConfirmar: el id llega en el input hidden "id". */
export async function cancelarLicencia(estadoAnterior, datosFormulario) {
  const { ok, datos } = await pedirApi(`/docente/licencias/${datosFormulario.get("id")}`, { metodo: "DELETE" });
  if (!ok) return { error: datos.error ?? "No se pudo cancelar" };
  redibujar();
  return { error: null };
}

/**
 * Institución: resolver un curso. Uso: useActionState(resolverCursoLicencia.bind(null, licenciaId, cursoId), ...)
 * El formulario manda resolucion y, con suplente, suplenteProfesorId o suplenteNombre.
 */
export async function resolverCursoLicencia(licenciaId, cursoId, estadoAnterior, datosFormulario) {
  const leer = (campo) => String(datosFormulario.get(campo) ?? "").trim();
  const resolucion = leer("resolucion");
  const cuerpo = { resolucion };
  if (resolucion === "suplente") {
    if (leer("suplenteProfesorId")) cuerpo.suplenteProfesorId = leer("suplenteProfesorId");
    else cuerpo.suplenteNombre = leer("suplenteNombre");
  }

  const { ok, datos } = await pedirApi(`/institucion/licencias/${licenciaId}/cursos/${cursoId}`, { metodo: "PATCH", cuerpo });
  if (!ok) {
    const errores = erroresPorCampo(datos);
    return { error: errores.suplenteNombre ?? errores.suplenteProfesorId ?? datos.error ?? "No se pudo guardar" };
  }
  redibujar();
  return { error: null };
}

/** Institución: justificar. Uso: useActionState(justificarLicencia.bind(null, licenciaId), ...) */
export async function justificarLicencia(licenciaId, estadoAnterior, datosFormulario) {
  const cuerpo = {
    justificacion: String(datosFormulario.get("justificacion") ?? ""),
    observacion: String(datosFormulario.get("observacion") ?? "").trim(),
  };
  const { ok, datos } = await pedirApi(`/institucion/licencias/${licenciaId}`, { metodo: "PATCH", cuerpo });
  if (!ok) {
    const errores = erroresPorCampo(datos);
    return { error: errores.observacion ?? datos.error ?? "No se pudo guardar" };
  }
  redibujar();
  return { error: null };
}
