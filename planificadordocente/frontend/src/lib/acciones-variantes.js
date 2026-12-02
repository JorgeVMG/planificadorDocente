"use server";
/**
 * SERVER ACTIONS DEL ASISTENTE DE IA (sección "Exámenes y TP")
 * -----------------------------------------------------------------------------
 * Las llaman ModalVariantes y ModalRevision desde sus botones (clics, nunca
 * durante el render).
 *   generarVariantes → pide variantes a la IA (NO guarda nada)
 *   aceptarVariante  → guarda la variante que el docente revisó y aprobó
 *   revisarConsigna  → pide a la IA que controle la consigna (NO guarda nada)
 *   aplicarRevision  → reemplaza la consigna por la versión que aprobó el docente
 */

import { revalidatePath } from "next/cache";
import { pedirApi } from "@/lib/api";

const primerError = (datos, porDefecto) => datos?.campos?.[0]?.mensaje ?? datos?.error ?? porDefecto;

const idValido = (valor) => Number.isSafeInteger(Number(valor)) && Number(valor) > 0;

/** Las dos pantallas que muestran exámenes y TP. */
function redibujar(cursadaId) {
  revalidatePath("/docente/evaluaciones");
  if (idValido(cursadaId)) revalidatePath(`/docente/cursadas/${Number(cursadaId)}`);
}

export async function generarVariantes(actividadId, cantidad, indicaciones) {
  if (!idValido(actividadId)) return { ok: false, mensaje: "La actividad no es válida." };
  const { ok, datos } = await pedirApi(`/docente/actividades/${Number(actividadId)}/variantes`, {
    metodo: "POST",
    cuerpo: { cantidad: Number(cantidad), indicaciones: String(indicaciones ?? "") },
  });
  if (!ok) return { ok: false, mensaje: primerError(datos, "No se pudieron generar las variantes.") };
  return { ok: true, proveedor: datos.proveedor, variantes: datos.variantes };
}

export async function aceptarVariante(actividadId, cursadaId, variante) {
  if (!idValido(actividadId)) return { ok: false, mensaje: "La actividad no es válida." };
  const { ok, datos } = await pedirApi(`/docente/actividades/${Number(actividadId)}/variantes/aceptar`, {
    metodo: "POST",
    cuerpo: { titulo: String(variante?.titulo ?? ""), consigna: String(variante?.consigna ?? "") },
  });
  if (!ok) return { ok: false, mensaje: primerError(datos, "No se pudo guardar la variante.") };
  redibujar(cursadaId);
  return { ok: true, actividad: datos.actividad };
}

export async function revisarConsigna(actividadId, indicaciones) {
  if (!idValido(actividadId)) return { ok: false, mensaje: "La actividad no es válida." };
  const { ok, datos } = await pedirApi(`/docente/actividades/${Number(actividadId)}/revision`, {
    metodo: "POST",
    cuerpo: { indicaciones: String(indicaciones ?? "") },
  });
  if (!ok) return { ok: false, mensaje: primerError(datos, "No se pudo revisar la consigna.") };
  const { proveedor, resumen, observaciones, consignaOriginal, consignaActualizada, sinCambios } = datos;
  return { ok: true, proveedor, resumen, observaciones, consignaOriginal, consignaActualizada, sinCambios };
}

export async function aplicarRevision(actividadId, cursadaId, consigna) {
  if (!idValido(actividadId)) return { ok: false, mensaje: "La actividad no es válida." };
  const { ok, datos } = await pedirApi(`/docente/actividades/${Number(actividadId)}/revision/aplicar`, {
    metodo: "POST",
    cuerpo: { consigna: String(consigna ?? "") },
  });
  if (!ok) return { ok: false, mensaje: primerError(datos, "No se pudo guardar la consigna.") };
  redibujar(cursadaId);
  return { ok: true };
}
