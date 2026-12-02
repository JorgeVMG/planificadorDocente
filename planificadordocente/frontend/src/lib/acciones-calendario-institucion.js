"use server";
/**
 * SERVER ACTIONS DEL CALENDARIO DE LA INSTITUCIÓN
 * -----------------------------------------------------------------------------
 * Para MODIFICAR los eventos institucionales (actos, jornadas, salidas...):
 *
 *   guardarEventoInstitucion(formulario)  → alta (POST) o edición (PUT, si viene eventoId)
 *   eliminarEventoInstitucion(id)
 *
 * Para LEER el calendario se usa el Route Handler GET /api/calendario-institucion.
 * La seguridad la pone la API (authGuard → rolGuard → institucionGuard).
 */

import { pedirApi, erroresPorCampo } from "@/lib/api";

const CAMPOS = ["tipo", "titulo", "descripcion", "fecha", "fechaFin", "horaInicio", "horaFin"];
const RUTA = "/institucion/calendario/eventos";

export async function guardarEventoInstitucion(datosFormulario) {
  const cuerpo = {};
  for (const campo of CAMPOS) cuerpo[campo] = String(datosFormulario.get(campo) ?? "").trim();
  cuerpo.avisar = datosFormulario.get("avisar") === "on"; // casilla "Avisar a los docentes"

  const eventoId = Number(datosFormulario.get("eventoId")); // 0 si no vino → alta
  const { ok, datos } = await pedirApi(eventoId > 0 ? `${RUTA}/${eventoId}` : RUTA, {
    metodo: eventoId > 0 ? "PUT" : "POST",
    cuerpo,
  });

  if (!ok) {
    const errores = erroresPorCampo(datos);
    const mensaje = Object.keys(errores).length > 0 ? Object.values(errores)[0] : datos.error;
    return { ok: false, errores, mensaje };
  }
  return { ok: true, evento: datos.evento, avisados: datos.avisados ?? 0 };
}

export async function eliminarEventoInstitucion(eventoId) {
  const id = Number(eventoId);
  if (!Number.isSafeInteger(id) || id <= 0) return { ok: false, mensaje: "El evento no es válido" };
  const { ok, datos } = await pedirApi(`${RUTA}/${id}`, { metodo: "DELETE" });
  if (!ok) return { ok: false, mensaje: datos.error ?? "No se pudo eliminar el evento" };
  return { ok: true };
}
