import { z } from "zod";

/**
 * Los formularios HTML mandan "" cuando un campo opcional queda vacío. Para la
 * base, vacío y "no informado" tienen que ser lo mismo (NULL), así que antes de
 * validar convertimos "" en undefined.
 */
const opcional = (esquema) =>
  z.preprocess(
    (valor) => (typeof valor === "string" && valor.trim() === "" ? undefined : valor),
    esquema.optional()
  );

/** Alta de una institución: su cuenta de acceso + los datos del establecimiento. */
export const esquemaNuevaInstitucion = z.object({
  // Cuenta con la que va a ingresar el departamento de la institución.
  email: z
    .email({ error: "Ingresá un email válido" })
    .max(150, { error: "El email es demasiado largo" }),
  password: z
    .string({ error: "Ingresá una contraseña inicial" })
    .min(8, { error: "La contraseña tiene que tener al menos 8 caracteres" })
    .max(72, { error: "La contraseña puede tener hasta 72 caracteres" }),

  // Datos del establecimiento.
  nombre: z
    .string({ error: "Ingresá el nombre de la institución" })
    .trim()
    .min(2, { error: "Ingresá el nombre de la institución" })
    .max(150, { error: "Puede tener hasta 150 caracteres" }),
  // CUE (Clave Única de Establecimiento): 9 dígitos.
  cue: opcional(z.string().trim().regex(/^\d{9}$/, { error: "El CUE son 9 números" })),
  direccion: opcional(z.string().trim().max(255, { error: "Puede tener hasta 255 caracteres" })),
  telefono: opcional(z.string().trim().max(30, { error: "Puede tener hasta 30 caracteres" })),
  // En la base la columna se llama `tipo`; acá `gestion` para no confundirla
  // con el tipo de cuenta (superadmin / institucion / profesor).
  gestion: opcional(z.enum(["publica", "privada"], { error: "Elegí pública o privada" })),
  nivel: opcional(
    z.enum(["primario", "secundario", "tecnico", "superior", "universitario"], { error: "Elegí un nivel válido" })
  ),
});

/** Habilitar o deshabilitar el acceso de una institución. */
export const esquemaEstadoInstitucion = z.object({
  habilitada: z.boolean({ error: "Indicá si la institución queda habilitada (true o false)" }),
});

/**
 * El id llega en la URL como texto ("/instituciones/7/estado").
 * z.coerce.number() lo convierte a número antes de validarlo.
 */
export const esquemaIdInstitucion = z.coerce
  .number({ error: "Id de institución inválido" })
  .int({ error: "Id de institución inválido" })
  .positive({ error: "Id de institución inválido" });

export const esquemaMateriaCatalogo = z.object({
  nombre: z.string().trim().min(2, { error: "Ingresá el nombre de la materia" }).max(100, { error: "Puede tener hasta 100 caracteres" }),
});
export const esquemaEstadoMateriaCatalogo = z.object({ activa: z.boolean() });
export const esquemaIdMateriaCatalogo = z.coerce.number().int().positive();
