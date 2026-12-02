"use server";
/**
 * SERVER ACTIONS DE SOLICITUDES (panel de institución)
 * -----------------------------------------------------------------------------
 * Aceptar o rechazar el pedido de un docente. Las dos reciben el id en un
 * <input type="hidden" name="id"> y devuelven { error } (mismo formato que los
 * borrados), así sirven tanto para un botón simple como para BotonConfirmar.
 *
 * Al terminar se redibujan las dos páginas afectadas: la lista de solicitudes
 * y las aulas (donde ahora la materia muestra a su docente).
 */

import { revalidatePath } from "next/cache";
import { pedirApi } from "@/lib/api";

async function responder(datosFormulario, accion) {
  const id = Number(datosFormulario.get("id"));
  const { ok, datos } = await pedirApi(`/institucion/solicitudes/${id}/${accion}`, { metodo: "POST" });
  if (!ok) return { error: datos.error ?? "No se pudo responder la solicitud" };
  revalidatePath("/institucion/solicitudes");
  revalidatePath("/institucion");
  revalidatePath("/institucion/cursos");
  revalidatePath("/institucion/materias");
  return { error: null };
}

export async function aceptarSolicitud(estadoAnterior, datosFormulario) {
  return responder(datosFormulario, "aceptar");
}

export async function rechazarSolicitud(estadoAnterior, datosFormulario) {
  return responder(datosFormulario, "rechazar");
}