"use server";
/**
 * SERVER ACTIONS DE LA PLANILLA DEL AULA (alumnos, anotaciones, asistencia, notas)
 * -----------------------------------------------------------------------------
 * Mismo molde que acciones-institucion.js, para usarse con useActionState:
 *   (estadoAnterior, datosFormulario) → { intento, errores, mensaje, valores, exito }
 *
 * Las de borrar reciben el id de la materia "atado" con .bind() desde la página:
 *   accion={darDeBajaAlumno.bind(null, cursadaId)}
 * y el id de la fila en el <input type="hidden" name="id"> de BotonConfirmar.
 *
 * La seguridad la pone la API (que la materia sea del docente): acá solo se
 * traducen formularios a pedidos HTTP.
 */

import { revalidatePath } from "next/cache";
import { pedirApi, erroresPorCampo } from "@/lib/api";

/** Lee varios campos del formulario como texto, sin espacios en los bordes. */
function leer(datosFormulario, campos) {
  const valores = {};
  for (const campo of campos) valores[campo] = String(datosFormulario.get(campo) ?? "").trim();
  return valores;
}

/**
 * Los errores de los arreglos llegan como "notas.3.valor": para la pantalla
 * alcanza con saber que el problema está en "notas".
 */
function erroresSimples(datos) {
  const errores = {};
  for (const [campo, mensaje] of Object.entries(erroresPorCampo(datos))) {
    errores[campo.split(".")[0]] ??= mensaje;
  }
  return errores;
}

/** Redibuja todas las pestañas de la materia (planificación, alumnos, asistencia...). */
function redibujar(cursadaId) {
  revalidatePath(`/docente/cursadas/${cursadaId}`, "layout");
}

/** Hace el pedido y arma el estado que espera el formulario. */
async function enviar(estadoAnterior, { cursadaId, ruta, metodo, cuerpo, valores, exito }) {
  const intento = (estadoAnterior?.intento ?? 0) + 1;
  const { ok, datos } = await pedirApi(ruta, { metodo, cuerpo });

  if (!ok) {
    const errores = erroresSimples(datos);
    return {
      intento,
      valores, // se devuelve lo escrito para no perderlo
      errores,
      mensaje: Object.keys(errores).length > 0 ? null : datos.error,
    };
  }

  redibujar(cursadaId);
  return { intento, valores: {}, errores: {}, mensaje: null, exito };
}

/** Borrado genérico para BotonConfirmar: devuelve { error }. */
async function borrar(cursadaId, ruta) {
  const { ok, datos } = await pedirApi(ruta, { metodo: "DELETE" });
  if (!ok) return { error: datos.error ?? "No se pudo eliminar" };
  redibujar(cursadaId);
  return { error: null };
}

// --- Alumnos -------------------------------------------------------------------

export async function agregarAlumno(estadoAnterior, datosFormulario) {
  const { cursadaId, ...valores } = leer(datosFormulario, ["cursadaId", "apellido", "nombre", "dni", "contactoTutor"]);
  return enviar(estadoAnterior, {
    cursadaId,
    ruta: `/docente/cursadas/${cursadaId}/alumnos`,
    metodo: "POST",
    cuerpo: valores,
    valores,
    exito: `${valores.apellido}, ${valores.nombre} se agregó al curso.`,
  });
}

export async function darDeBajaAlumno(cursadaId, estadoAnterior, datosFormulario) {
  return borrar(cursadaId, `/docente/cursadas/${cursadaId}/alumnos/${datosFormulario.get("id")}`);
}

// --- Anotaciones ---------------------------------------------------------------

export async function agregarObservacion(estadoAnterior, datosFormulario) {
  const { cursadaId, ...valores } = leer(datosFormulario, ["cursadaId", "matriculaId", "tipo", "texto"]);
  return enviar(estadoAnterior, {
    cursadaId,
    ruta: `/docente/cursadas/${cursadaId}/observaciones`,
    metodo: "POST",
    cuerpo: valores,
    valores,
    exito: "Anotación guardada.",
  });
}

export async function eliminarObservacion(cursadaId, estadoAnterior, datosFormulario) {
  return borrar(cursadaId, `/docente/cursadas/${cursadaId}/observaciones/${datosFormulario.get("id")}`);
}

// --- Asistencia ----------------------------------------------------------------

/**
 * El formulario tiene un grupo de opciones por alumno: name="estado-<matriculaId>".
 * Se recorren todos los campos y se arma [{ matriculaId, estado }].
 */
export async function guardarAsistencia(estadoAnterior, datosFormulario) {
  const { cursadaId, fecha } = leer(datosFormulario, ["cursadaId", "fecha"]);

  const registros = [];
  for (const [campo, valor] of datosFormulario.entries()) {
    if (campo.startsWith("estado-")) {
      registros.push({ matriculaId: Number(campo.slice("estado-".length)), estado: String(valor) });
    }
  }

  return enviar(estadoAnterior, {
    cursadaId,
    ruta: `/docente/cursadas/${cursadaId}/asistencia`,
    metodo: "PUT",
    cuerpo: { fecha, registros },
    valores: {},
    exito: `Asistencia guardada (${registros.length} alumnos).`,
  });
}

// --- Notas ---------------------------------------------------------------------

/**
 * Una evaluación: nombre, fecha, período y un campo name="nota-<matriculaId>"
 * por alumno. Los que quedan vacíos no se mandan (ese alumno no tiene nota).
 */
export async function cargarEvaluacion(estadoAnterior, datosFormulario) {
  const { cursadaId, ...encabezado } = leer(datosFormulario, ["cursadaId", "tipoEvaluacion", "periodo", "fecha"]);

  const notas = [];
  const escritas = {}; // para devolverlas si hay un error
  for (const [campo, valor] of datosFormulario.entries()) {
    const texto = String(valor).trim().replace(",", "."); // "7,5" → "7.5"
    if (campo.startsWith("nota-") && texto !== "") {
      const matriculaId = Number(campo.slice("nota-".length));
      notas.push({ matriculaId, valor: texto });
      escritas[matriculaId] = String(valor);
    }
  }

  return enviar(estadoAnterior, {
    cursadaId,
    ruta: `/docente/cursadas/${cursadaId}/notas`,
    metodo: "POST",
    cuerpo: { ...encabezado, notas },
    valores: { ...encabezado, notas: escritas },
    exito: `Se guardaron ${notas.length} notas de "${encabezado.tipoEvaluacion}".`,
  });
}

export async function eliminarNota(cursadaId, estadoAnterior, datosFormulario) {
  return borrar(cursadaId, `/docente/cursadas/${cursadaId}/notas/${datosFormulario.get("id")}`);
}
