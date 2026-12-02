/**
 * ESQUEMAS DE VALIDACIÓN DE LA BANDEJA DE NOTIFICACIONES
 * El docente usa el mismo de siempre (docente/notificaciones.schemas.js);
 * la institución solo elige si recibe mails.
 */

import { z } from "zod";

export { esquemaId, esquemaPreferencias } from "../docente/notificaciones.schemas.js";

export const esquemaPreferenciasInstitucion = z.object({
  email: z.boolean({ error: "Indicá si querés recibir correos" }),
});

export const esquemaLimite = z.coerce.number().int().min(1).max(50).optional();

const tokenExpo = z.string().min(20).max(255).regex(/^(Exponent|Expo)PushToken\[.+\]$/, "El token push no es válido");

export const esquemaDispositivoPush = z.object({
  token: tokenExpo,
  plataforma: z.enum(["android", "ios"]),
});

export const esquemaEliminarDispositivoPush = z.object({ token: tokenExpo });
