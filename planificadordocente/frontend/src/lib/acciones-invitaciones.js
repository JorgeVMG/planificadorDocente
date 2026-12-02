"use server";
/**
 * SERVER ACTIONS DE INVITACIONES (panel de institución)
 * -----------------------------------------------------------------------------
 * invitarDocente: desde la tarjeta de un curso, la institución elige a quién
 * invitar a una materia con el autocompletado (cualquier docente de la
 * plataforma). La sugerencia elegida deja su id en el campo oculto profesorId.
 *
 * cancelarInvitacion: mismo formato que los borrados ({ error }), para usarla
 * con BotonConfirmar.
 */

import { revalidatePath } from "next/cache";
import { pedirApi, erroresPorCampo } from "@/lib/api";

export async function invitarDocente(estadoAnterior, datosFormulario) {
  const intento = (estadoAnterior?.intento ?? 0) + 1;
  const cursadaId = Number(datosFormulario.get("cursadaId"));
  const profesorId = String(datosFormulario.get("profesorId") ?? "");
  const texto = String(datosFormulario.get("texto") ?? ""); // lo escrito en el buscador

  const cuerpo = { cursadaId, profesorId };
  const { ok, datos } = await pedirApi("/institucion/invitaciones", { metodo: "POST", cuerpo });

  if (!ok) {
    const errores = erroresPorCampo(datos);
    return {
      intento,
      valores: { profesorId, texto }, // el formulario vuelve a mostrar lo elegido
      errores,
      mensaje: Object.keys(errores).length > 0 ? null : datos.error,
    };
  }

  revalidatePath("/institucion");
  revalidatePath("/institucion/cursos");
  revalidatePath("/institucion/materias");
  return { intento, valores: {}, errores: {}, mensaje: null };
}

export async function cancelarInvitacion(estadoAnterior, datosFormulario) {
  const { ok, datos } = await pedirApi(`/institucion/invitaciones/${Number(datosFormulario.get("id"))}`, {
    metodo: "DELETE",
  });
  if (!ok) return { error: datos.error ?? "No se pudo cancelar la invitación" };
  revalidatePath("/institucion");
  revalidatePath("/institucion/cursos");
  revalidatePath("/institucion/materias");
  return { error: null };
}
