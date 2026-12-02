"use server";
/**
 * SERVER ACTION: CAMBIAR LA CONTRASEÑA (cualquier tipo de cuenta)
 * -----------------------------------------------------------------------------
 * Llama a POST /auth/cambiar-password. Si el cambio era OBLIGATORIO (contraseña
 * temporal), al terminar manda al usuario a su panel; si no, se queda en
 * /cuenta con un mensaje de éxito.
 */

import { redirect } from "next/navigation";
import { pedirApi, erroresPorCampo } from "@/lib/api";
import { PANEL_POR_TIPO } from "@/lib/rutas";

export async function cambiarPassword(estadoAnterior, datosFormulario) {
  const intento = (estadoAnterior?.intento ?? 0) + 1;
  const passwordActual = String(datosFormulario.get("passwordActual") ?? "");
  const passwordNueva = String(datosFormulario.get("passwordNueva") ?? "");
  const confirmacion = String(datosFormulario.get("confirmacion") ?? "");
  const obligatorio = datosFormulario.get("obligatorio") === "1";

  // "Repetí la contraseña" es una regla del formulario: la API no la conoce.
  if (passwordNueva !== confirmacion) {
    return { intento, errores: { confirmacion: "Las contraseñas no coinciden" } };
  }

  const { ok, datos } = await pedirApi("/auth/cambiar-password", {
    metodo: "POST",
    cuerpo: { passwordActual, passwordNueva },
  });

  if (!ok) {
    const errores = erroresPorCampo(datos);
    return { intento, errores, mensaje: Object.keys(errores).length > 0 ? null : datos.error };
  }

  // Fuera de cualquier try/catch, como siempre con redirect().
  if (obligatorio) redirect(PANEL_POR_TIPO[datos.usuario.tipo] ?? "/login");

  return { intento, errores: {}, exito: true };
}