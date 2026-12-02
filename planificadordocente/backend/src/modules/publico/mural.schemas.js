/**
 * ESQUEMAS DE VALIDACIÓN DEL MURAL PÚBLICO
 * -----------------------------------------------------------------------------
 * Estas rutas no tienen login: todo lo que llega se valida con cuidado.
 */

import { z } from "zod";

/** ?buscar=texto (opcional; si viene, entre 2 y 80 caracteres). */
export const esquemaBusqueda = z.object({
  buscar: z.preprocess(
    (valor) => (typeof valor === "string" && valor.trim() === "" ? undefined : valor),
    z
      .string()
      .trim()
      .min(2, { error: "Escribí al menos 2 letras" })
      .max(80, { error: "Puede tener hasta 80 caracteres" })
      .optional()
  ),
});

/** Código público del curso: letras minúsculas y números (los de la migración 006 son hexadecimales). */
export const esquemaCodigo = z.string().regex(/^[a-z0-9]{6,50}$/);
