import { apiRequest } from "../../../lib/api.js";

export async function obtenerAgenda(desde, hasta) {
  const datos = await apiRequest(`/docente/agenda?desde=${desde}&hasta=${hasta}`);
  return {
    eventos: datos?.eventos ?? [],
    actividades: datos?.actividades ?? [],
    ausencias: datos?.ausencias ?? [],
  };
}
