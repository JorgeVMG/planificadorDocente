/**
 * ESQUEMAS DE VALIDACIÓN DE NOTIFICACIONES (requisito "personalizar notificaciones")
 */

import { z } from "zod";
import { ANTICIPACION_MAXIMA } from "./recordatorios.service.js";

export const esquemaId = z.coerce.number().int().positive();

export const esquemaPreferencias = z.object({
  anticipacionDias: z.coerce
    .number({ error: "Elegí con cuántos días de anticipación" })
    .int()
    .min(1, { error: "Tiene que ser al menos 1 día" })
    .max(ANTICIPACION_MAXIMA, { error: `Puede ser hasta ${ANTICIPACION_MAXIMA} días` }),
  temas: z.boolean(),
  examenes: z.boolean(),
  email: z.boolean(),
});
