"use server";
/**
 * SERVER ACTION: GUARDAR LA PLANIFICACIÓN ANUAL DE UNA MATERIA
 * -----------------------------------------------------------------------------
 * PUT /docente/cursadas/:id/planificacion. Se usa con useActionState y la
 * página "ata" el id de la materia con .bind(null, cursadaId).
 */

import { revalidatePath } from "next/cache";
import { pedirApi, erroresPorCampo } from "@/lib/api";

const CAMPOS = ["fundamentacion", "objetivos", "criteriosAcreditacion", "bibliografia"];

export async function guardarPlanificacion(cursadaId, estadoAnterior, datosFormulario) {
  const intento = (estadoAnterior?.intento ?? 0) + 1;
  const valores = {};
  for (const campo of CAMPOS) valores[campo] = String(datosFormulario.get(campo) ?? "").trim();

  const id = Number(cursadaId);
  const { ok, datos } = await pedirApi(`/docente/cursadas/${id}/planificacion`, { metodo: "PUT", cuerpo: valores });

  if (!ok) {
    const errores = erroresPorCampo(datos);
    return {
      intento,
      guardado: estadoAnterior?.guardado ?? {}, // no cambió nada en la base
      valores, // lo que escribió, para no perderlo
      errores,
      editando: true,
      mensaje: Object.keys(errores).length > 0 ? null : datos.error,
    };
  }

  revalidatePath(`/docente/cursadas/${id}`);
  return { intento, guardado: datos.planificacion, valores: datos.planificacion, errores: {}, editando: false, exito: true };
}
