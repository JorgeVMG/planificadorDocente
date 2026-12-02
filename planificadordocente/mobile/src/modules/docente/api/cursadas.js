import { apiRequest } from "../../../lib/api.js";

export async function obtenerCursadas() {
  const respuesta = await apiRequest("/docente/cursadas");
  if (!Array.isArray(respuesta?.cursadas)) {
    throw new Error("La respuesta del servidor no contiene una lista de materias.");
  }
  return respuesta.cursadas;
}

export async function obtenerDetalleCursada(cursadaId) {
  const respuesta = await apiRequest(`/docente/cursadas/${encodeURIComponent(cursadaId)}`);
  if (!respuesta?.cursada) {
    throw new Error("La respuesta del servidor no contiene los datos de esta materia.");
  }
  return respuesta.cursada;
}

const rutaPlanilla = (cursadaId, seccion = "") =>
  `/docente/cursadas/${encodeURIComponent(cursadaId)}${seccion}`;

export async function obtenerAlumnos(cursadaId) {
  const datos = await apiRequest(rutaPlanilla(cursadaId, "/alumnos"));
  return datos.alumnos ?? [];
}

export async function obtenerAsistencia(cursadaId, fecha) {
  return apiRequest(`${rutaPlanilla(cursadaId, "/asistencia")}?fecha=${encodeURIComponent(fecha)}`);
}

export async function guardarAsistencia(cursadaId, fecha, registros) {
  return apiRequest(rutaPlanilla(cursadaId, "/asistencia"), {
    metodo: "PUT",
    cuerpo: { fecha, registros },
  });
}

export async function obtenerNotas(cursadaId) {
  return apiRequest(rutaPlanilla(cursadaId, "/notas"));
}

export async function guardarEvaluacion(cursadaId, evaluacion) {
  return apiRequest(rutaPlanilla(cursadaId, "/notas"), { metodo: "POST", cuerpo: evaluacion });
}

export async function guardarObservacion(cursadaId, observacion) {
  return apiRequest(rutaPlanilla(cursadaId, "/observaciones"), { metodo: "POST", cuerpo: observacion });
}
