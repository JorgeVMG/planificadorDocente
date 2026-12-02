"use server";
/**
 * SERVER ACTIONS DEL CALENDARIO DEL DOCENTE
 * -----------------------------------------------------------------------------
 * El calendario (FullCalendar) es un componente de cliente: no puede leer la
 * cookie de sesión, que es httpOnly. Para MODIFICAR datos usa estas acciones,
 * que corren en el servidor y llaman a la API con el token (pedirApi):
 *
 *   guardarEvento(formulario)   → alta (POST) o edición (PUT, si viene eventoId)
 *   eliminarEvento(id)
 *
 * Para LEER los eventos del rango visible usa el Route Handler GET /api/agenda
 * (app/api/agenda/route.js), no una acción: ahí está explicado por qué.
 *
 * Los temas, exámenes y TP no pasan por acá: son actividades de la
 * planificación (ver acciones-actividades.js).
 */

import { pedirApi, erroresPorCampo } from "@/lib/api";

const CAMPOS = ["tipo", "titulo", "descripcion", "fecha", "fechaFin", "horaInicio", "horaFin"];
export async function guardarEvento(datosFormulario) {
  const cuerpo = {};
  for (const campo of CAMPOS) cuerpo[campo] = String(datosFormulario.get(campo) ?? "").trim();

  const eventoId = Number(datosFormulario.get("eventoId")); // 0 si no vino → alta
  const { ok, datos } = await pedirApi(eventoId > 0 ? `/docente/eventos/${eventoId}` : "/docente/eventos", {
    metodo: eventoId > 0 ? "PUT" : "POST",
    cuerpo,
  });

  if (!ok) {
    const errores = erroresPorCampo(datos);
    const mensaje = Object.keys(errores).length > 0 ? Object.values(errores)[0] : datos.error;
    return { ok: false, errores, mensaje };
  }
  return { ok: true, evento: datos.evento };
}

export async function eliminarEvento(eventoId) {
  const id = Number(eventoId);
  if (!Number.isSafeInteger(id) || id <= 0) return { ok: false, mensaje: "El evento no es válido" };
  const { ok, datos } = await pedirApi(`/docente/eventos/${id}`, { metodo: "DELETE" });
  if (!ok) return { ok: false, mensaje: datos.error ?? "No se pudo eliminar el evento" };
  return { ok: true };
}
