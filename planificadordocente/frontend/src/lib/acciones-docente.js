"use server";
/**
 * SERVER ACTIONS DEL PANEL DOCENTE
 * -----------------------------------------------------------------------------
 * solicitarAcceso: el docente pide que la institución lo asigne a una materia.
 *   Sirve para los dos caminos:
 *     - desde el link /unirse/<codigo>   → el formulario manda "codigo"
 *     - desde "Mis aulas → Explorar"     → el formulario manda "cursadaId"
 *       y "tipo": "titular" (o a futuro, si la materia tiene docente) o "suplente"
 *   Mismo molde que las demás acciones (useActionState).
 *
 * retirarSolicitud: borra un pedido propio pendiente (o uno rechazado) desde
 *   "Mis postulaciones" o desde Explorar. Devuelve { error } (BotonConfirmar).
 *
 * aceptarPropuesta / rechazarPropuesta: responde una invitación que le hizo
 *   una institución. Devuelven { error }, como los borrados, así sirven para
 *   un botón simple y para BotonConfirmar.
 */

import { revalidatePath } from "next/cache";
import { pedirApi, erroresPorCampo } from "@/lib/api";

/** Las páginas del docente que muestran materias, pedidos o invitaciones. */
function redibujarPanel() {
  revalidatePath("/docente");
  revalidatePath("/docente/cursadas");
  revalidatePath("/docente/agenda");
}

export async function solicitarAcceso(estadoAnterior, datosFormulario) {
  const intento = (estadoAnterior?.intento ?? 0) + 1;
  const codigo = String(datosFormulario.get("codigo") ?? "");
  const cursadaId = Number(datosFormulario.get("cursadaId") ?? 0);
  const mensaje = String(datosFormulario.get("mensaje") ?? "").trim();
  const tipo = datosFormulario.get("tipo") === "suplente" ? "suplente" : "titular";

  // encodeURIComponent: el código va dentro de la URL; si alguien manipula el
  // formulario y manda "../algo", no puede cambiar la ruta que pedimos.
  // El id pasa por Number(): "../algo" se vuelve NaN y la API responde 404.
  const ruta = codigo
    ? `/docente/invitaciones/${encodeURIComponent(codigo)}/solicitud`
    : `/docente/cursadas/${cursadaId}/solicitud`;
  const cuerpo = codigo ? { mensaje } : { mensaje, tipo };
  const { ok, datos } = await pedirApi(ruta, { metodo: "POST", cuerpo });

  if (!ok) {
    const errores = erroresPorCampo(datos);
    return {
      intento,
      valores: { mensaje },
      errores,
      mensaje: Object.keys(errores).length > 0 ? null : datos.error,
    };
  }

  // La página que corresponda vuelve a pedir los datos y ahora muestra "pendiente".
  if (codigo) revalidatePath(`/unirse/${codigo}`);
  redibujarPanel();
  return { intento, valores: {}, errores: {}, mensaje: null };
}

async function responderPropuesta(datosFormulario, accion) {
  const id = Number(datosFormulario.get("id"));
  const { ok, datos } = await pedirApi(`/docente/propuestas/${id}/${accion}`, { metodo: "POST" });
  if (!ok) return { error: datos.error ?? "No se pudo responder la invitación" };
  redibujarPanel();
  // /unirse/<codigo> también puede mostrar la invitación: se redibujan todas.
  revalidatePath("/unirse/[codigo]", "page");
  return { error: null };
}

export async function aceptarPropuesta(estadoAnterior, datosFormulario) {
  return responderPropuesta(datosFormulario, "aceptar");
}

export async function rechazarPropuesta(estadoAnterior, datosFormulario) {
  return responderPropuesta(datosFormulario, "rechazar");
}

export async function retirarSolicitud(estadoAnterior, datosFormulario) {
  const id = Number(datosFormulario.get("id"));
  const { ok, datos } = await pedirApi(`/docente/solicitudes/${id}`, { metodo: "DELETE" });
  if (!ok) return { error: datos.error ?? "No se pudo retirar el pedido" };
  redibujarPanel();
  return { error: null };
}
