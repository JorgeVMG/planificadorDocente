"use server";
/**
 * SERVER ACTIONS DEL PANEL DE INSTITUCIÓN (aulas, materias, horarios)
 * -----------------------------------------------------------------------------
 * Todas siguen el mismo molde para usarse con useActionState:
 *   (estadoAnterior, datosFormulario) → { intento, errores, mensaje, valores }
 * Si la API acepta, se llama a revalidatePath para redibujar las páginas de
 * Cursos (/institucion/cursos) y Materias (/institucion/materias) y el Inicio
 * (/institucion), que muestra los totales.
 *
 * La seguridad la pone la API (authGuard → rolGuard → institucionGuard): acá
 * solo se traducen formularios a pedidos HTTP.
 */

import { revalidatePath } from "next/cache";
import { pedirApi, erroresPorCampo } from "@/lib/api";

/** Redibuja las páginas que muestran cursos y materias. */
function redibujar() {
  revalidatePath("/institucion");
  revalidatePath("/institucion/cursos");
  revalidatePath("/institucion/materias");
}

/** Lee varios campos del formulario como texto, sin espacios en los bordes. */
function leer(datosFormulario, campos) {
  const valores = {};
  for (const campo of campos) valores[campo] = String(datosFormulario.get(campo) ?? "").trim();
  return valores;
}

/**
 * Hace el pedido y arma el estado que espera el formulario.
 * - Con error: devuelve lo escrito (valores) y los errores por campo.
 * - Sin error: redibuja el panel y deja el formulario en blanco.
 */
async function enviar(estadoAnterior, ruta, metodo, valores) {
  const intento = (estadoAnterior?.intento ?? 0) + 1;
  const { ok, datos } = await pedirApi(ruta, { metodo, cuerpo: valores });

  if (!ok) {
    const errores = erroresPorCampo(datos);
    return {
      intento,
      valores,
      errores,
      // Si el error ya se ve debajo de un campo, no se repite arriba.
      mensaje: Object.keys(errores).length > 0 ? null : datos.error,
    };
  }

  redibujar();
  return { intento, valores: {}, errores: {}, mensaje: null };
}

/**
 * Guarda los datos de la institución (sección de "Mi cuenta").
 * Si cambió el nombre, el menú lateral tiene que mostrarlo:
 * revalidatePath("/", "layout") invalida TODAS las páginas y layouts.
 */
export async function guardarDatosInstitucion(estadoAnterior, datosFormulario) {
  const intento = (estadoAnterior?.intento ?? 0) + 1;
  const valores = leer(datosFormulario, [
    "nombre", "cue", "gestion", "nivel", "modalidad", "anioFundacion",
    "direccion", "localidad", "provincia", "codigoPostal", "telefono", "emailContacto", "sitioWeb",
    "director", "vicedirector", "secretario", "resena",
  ]);
  // Los turnos son casillas con el mismo name: getAll devuelve las tildadas.
  valores.turnos = datosFormulario.getAll("turnos").map(String);

  const { ok, datos } = await pedirApi("/institucion/perfil", { metodo: "PUT", cuerpo: valores });

  if (!ok) {
    const errores = erroresPorCampo(datos);
    return { intento, valores, errores, mensaje: Object.keys(errores).length > 0 ? null : datos.error };
  }

  revalidatePath("/", "layout");
  return { intento, valores: datos.perfil, errores: {}, exito: true };
}

export async function crearAula(estadoAnterior, datosFormulario) {
  const valores = leer(datosFormulario, ["nombre", "turno", "anioLectivo", "nivel"]);
  return enviar(estadoAnterior, "/institucion/aulas", "POST", valores);
}

/** Alta de una materia en el catálogo de la institución (sección "Materias de la institución"). */
export async function crearMateria(estadoAnterior, datosFormulario) {
  const valores = leer(datosFormulario, ["materia"]);
  return enviar(estadoAnterior, "/institucion/materias", "POST", valores);
}

/** Cambia el nombre de una materia de la institución (sección Materias). */
export async function renombrarMateria(estadoAnterior, datosFormulario) {
  const { id, materia } = leer(datosFormulario, ["id", "materia"]);
  return enviar(estadoAnterior, `/institucion/materias/${id}`, "PATCH", { materia });
}

export async function agregarMateria(estadoAnterior, datosFormulario) {
  const { aulaId, materia } = leer(datosFormulario, ["aulaId", "materia"]);
  // Sin curso elegido no hay a dónde mandar el pedido (la dirección quedaría rota).
  if (!/^[1-9]\d*$/.test(aulaId)) {
    return { intento: (estadoAnterior?.intento ?? 0) + 1, valores: { materia }, errores: { materia: "Elegí el curso" }, mensaje: null };
  }
  return enviar(estadoAnterior, `/institucion/aulas/${aulaId}/materias`, "POST", { materia });
}

export async function agregarHorario(estadoAnterior, datosFormulario) {
  const { cursadaId, ...horario } = leer(datosFormulario, ["cursadaId", "dia", "horaInicio", "horaFin"]);
  return enviar(estadoAnterior, `/institucion/cursadas/${cursadaId}/horarios`, "POST", horario);
}

// Los borrados reciben el id en un <input type="hidden" name="id">.
async function borrar(estadoAnterior, ruta) {
  const { ok, datos } = await pedirApi(ruta, { metodo: "DELETE" });
  if (!ok) return { error: datos.error ?? "No se pudo eliminar" };
  redibujar();
  return { error: null };
}

export async function eliminarAula(estadoAnterior, datosFormulario) {
  return borrar(estadoAnterior, `/institucion/aulas/${datosFormulario.get("id")}`);
}

/** Quita una materia del catálogo de la institución (solo si ningún curso la tiene). */
export async function eliminarMateria(estadoAnterior, datosFormulario) {
  return borrar(estadoAnterior, `/institucion/materias/${datosFormulario.get("id")}`);
}

export async function quitarMateria(estadoAnterior, datosFormulario) {
  return borrar(estadoAnterior, `/institucion/cursadas/${datosFormulario.get("id")}`);
}

export async function eliminarHorario(estadoAnterior, datosFormulario) {
  return borrar(estadoAnterior, `/institucion/horarios/${datosFormulario.get("id")}`);
}