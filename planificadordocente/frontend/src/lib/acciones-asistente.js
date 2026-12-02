"use server";
/**
 * SERVER ACTIONS DEL CHAT DEL ASISTENTE DE IA (Exámenes y TP)
 * -----------------------------------------------------------------------------
 * Las llama AsistenteExamenes desde sus botones (nunca durante el render).
 *   conversar    → un turno del chat; puede traer una propuesta (NO guarda nada)
 *   guardarExamen → guarda el examen o TP con los ejercicios que aprobó el docente
 */

import { revalidatePath } from "next/cache";
import { pedirApi } from "@/lib/api";

const primerError = (datos, porDefecto) => datos?.error ?? datos?.campos?.[0]?.mensaje ?? porDefecto;

export async function conversar(cursadaId, mensajes, borrador) {
  const { ok, datos } = await pedirApi("/docente/asistente/chat", {
    metodo: "POST",
    cuerpo: { cursadaId: Number(cursadaId), mensajes, borrador: borrador ?? null },
  });
  if (!ok) return { ok: false, mensaje: primerError(datos, "El asistente no pudo responder.") };
  const { proveedor, respuesta, propuesta, parecidos } = datos;
  return { ok: true, proveedor, respuesta, propuesta, parecidos };
}

export async function guardarExamen(examen) {
  const { ok, datos } = await pedirApi("/docente/asistente/guardar", { metodo: "POST", cuerpo: examen });
  if (!ok) return { ok: false, mensaje: primerError(datos, "No se pudo guardar.") };
  revalidatePath("/docente/evaluaciones");
  revalidatePath(`/docente/cursadas/${Number(examen.cursadaId)}`);
  return { ok: true, actividadId: datos.actividad.id, parecidos: datos.parecidos ?? [] };
}
