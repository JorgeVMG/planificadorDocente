"use server";
/**
 * SERVER ACTIONS DE NOTIFICACIONES (docente e institución)
 * -----------------------------------------------------------------------------
 * guardarPreferencias(estadoAnterior, formulario)     → formulario del docente
 * guardarMailInstitucion(estadoAnterior, formulario)  → interruptor de mail de la institución
 * marcarLeida(formulario) / marcarTodasLeidas()        → lista y campanita
 *
 * Todas usan /api/v1/notificaciones (común a las dos cuentas). Marcar como
 * leída refresca solo las páginas de notificaciones: el contador de la
 * campanita lo actualiza la conexión en vivo (así, tocar un aviso en la
 * campanita no demora la navegación esperando que se redibuje toda la página).
 */

import { revalidatePath } from "next/cache";
import { pedirApi, erroresPorCampo } from "@/lib/api";

export async function guardarPreferencias(estadoAnterior, formulario) {
  const intento = (estadoAnterior?.intento ?? 0) + 1;
  const valores = {
    anticipacionDias: Number(formulario.get("anticipacionDias")),
    temas: formulario.get("temas") === "on",
    examenes: formulario.get("examenes") === "on",
    email: formulario.get("email") === "on",
  };

  const { ok, datos } = await pedirApi("/notificaciones/preferencias", { metodo: "PUT", cuerpo: valores });
  if (!ok) {
    const errores = erroresPorCampo(datos);
    return { intento, valores, errores, mensaje: Object.keys(errores).length > 0 ? null : datos.error };
  }

  revalidatePath("/docente/notificaciones");
  return { intento, valores: datos.preferencias, errores: {}, exito: true, nuevos: datos.nuevos };
}

export async function guardarMailInstitucion(estadoAnterior, formulario) {
  const intento = (estadoAnterior?.intento ?? 0) + 1;
  const valores = { email: formulario.get("email") === "on" };

  const { ok, datos } = await pedirApi("/notificaciones/preferencias", { metodo: "PUT", cuerpo: valores });
  if (!ok) {
    const errores = erroresPorCampo(datos);
    return { intento, valores, errores, mensaje: Object.keys(errores).length > 0 ? null : datos.error };
  }

  revalidatePath("/institucion/notificaciones");
  return { intento, valores: { email: datos.preferencias.email }, errores: {}, exito: true };
}

export async function marcarLeida(formulario) {
  const id = Number(formulario.get("id"));
  if (Number.isSafeInteger(id) && id > 0) {
    await pedirApi(`/notificaciones/${id}/leida`, { metodo: "PATCH" });
  }
  revalidarPaginasDeNotificaciones();
}

export async function marcarTodasLeidas() {
  await pedirApi("/notificaciones/leer-todas", { metodo: "POST" });
  revalidarPaginasDeNotificaciones();
}

function revalidarPaginasDeNotificaciones() {
  revalidatePath("/docente/notificaciones");
  revalidatePath("/institucion/notificaciones");
}
