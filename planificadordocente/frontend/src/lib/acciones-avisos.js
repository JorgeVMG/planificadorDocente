"use server";
/**
 * SERVER ACTIONS DE AVISOS (las usan la institución y el docente)
 * -----------------------------------------------------------------------------
 * guardarAviso sirve para crear Y para editar: si el formulario trae un id
 * (input hidden), es una edición (PUT); si no, es un aviso nuevo (POST).
 *
 * rutaBase dice desde qué panel se usó ("/institucion/avisos" o
 * "/docente/avisos"). Solo se aceptan esas dos: nunca se redirige a una
 * dirección que venga escrita en el formulario sin controlarla.
 */

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { pedirApi, erroresPorCampo } from "@/lib/api";

const RUTAS_DE_AVISOS = ["/institucion/avisos", "/docente/avisos"];

function redibujar(rutaBase) {
  revalidatePath(rutaBase);
  // Los murales de los cursos también muestran estos avisos.
  revalidatePath("/docente/cursadas/[id]/mural", "page");
}

export async function guardarAviso(estadoAnterior, datosFormulario) {
  const intento = (estadoAnterior?.intento ?? 0) + 1;
  const id = String(datosFormulario.get("id") ?? "");
  const rutaPedida = String(datosFormulario.get("rutaBase") ?? "");
  const rutaBase = RUTAS_DE_AVISOS.includes(rutaPedida) ? rutaPedida : "/docente/avisos";

  const valores = {
    titulo: String(datosFormulario.get("titulo") ?? "").trim(),
    contenido: String(datosFormulario.get("contenido") ?? "").trim(),
    vigenteHasta: String(datosFormulario.get("vigenteHasta") ?? ""),
    // getAll: los checkbox marcados con el mismo name llegan como varios valores.
    aulas: datosFormulario.getAll("aulas").map(Number),
  };

  const { ok, datos } = await pedirApi(id ? `/avisos/${id}` : "/avisos", {
    metodo: id ? "PUT" : "POST",
    cuerpo: valores,
  });

  if (!ok) {
    const errores = {};
    for (const [campo, mensaje] of Object.entries(erroresPorCampo(datos))) errores[campo.split(".")[0]] ??= mensaje;
    return { intento, valores, errores, mensaje: Object.keys(errores).length > 0 ? null : datos.error };
  }

  redibujar(rutaBase);
  // Después de editar se vuelve a la lista (sale del modo edición: ?editar=...).
  if (id) redirect(rutaBase);
  return { intento, valores: {}, errores: {}, mensaje: null, exito: "Aviso publicado." };
}

/** Para BotonConfirmar: rutaBase atada con .bind() desde la página. */
export async function eliminarAviso(rutaBase, estadoAnterior, datosFormulario) {
  const { ok, datos } = await pedirApi(`/avisos/${datosFormulario.get("id")}`, { metodo: "DELETE" });
  if (!ok) return { error: datos.error ?? "No se pudo eliminar" };
  redibujar(RUTAS_DE_AVISOS.includes(rutaBase) ? rutaBase : "/docente/avisos");
  return { error: null };
}
