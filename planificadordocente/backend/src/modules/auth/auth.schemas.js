/**
 * ESQUEMAS DE VALIDACIÓN DEL MÓDULO AUTH (Zod 4)
 * -----------------------------------------------------------------------------
 * Describen la forma EXACTA que tiene que tener cada body. Viven separados de
 * las rutas para que el archivo de rutas se lea como un índice de endpoints y
 * no como una pared de reglas.
 *
 * Los límites de largo salen de las columnas de docs/agenda_docente_schema.sql:
 * si la base acepta VARCHAR(100), acá también se corta en 100. Así un dato
 * demasiado largo da un 400 claro en vez de un error 500 de MariaDB.
 */

import { z } from "zod";

const email = z
  .email({ error: "Ingresá un email válido" })
  .max(150, { error: "El email es demasiado largo" });

// bcrypt solo usa los primeros 72 bytes de la clave: más largo sería engañoso.
const password = z
  .string({ error: "Ingresá una contraseña" })
  .min(8, { error: "La contraseña tiene que tener al menos 8 caracteres" })
  .max(72, { error: "La contraseña puede tener hasta 72 caracteres" });

const texto = (maximo, mensajeVacio) =>
  z
    .string({ error: mensajeVacio })
    .trim()
    .min(1, { error: mensajeVacio })
    .max(maximo, { error: `Puede tener hasta ${maximo} caracteres` });

export const esquemaLogin = z.object({
  email,
  password: z.string().min(1, { error: "Ingresá la contraseña" }).max(200),
});

/**
 * Registro público: SOLO docentes. Las instituciones son establecimientos
 * públicos y las da de alta el superadmin desde su panel (no se registran solas).
 *
 * z.object descarta cualquier campo que no esté declarado acá: si alguien manda
 * { tipo: "institucion" } o { tipo_usuario: "superadmin" }, se ignora. El tipo
 * de la cuenta lo decide el servidor, nunca el body.
 */
export const esquemaRegistro = z.object({
  email,
  password,
  nombre: texto(100, "Ingresá tu nombre"),
  apellido: texto(100, "Ingresá tu apellido"),
  // DNI argentino: 7 u 8 dígitos. Se guarda como texto (VARCHAR(20)) porque
  // es un identificador, no un número con el que se hagan cuentas.
  dni: z
    .string({ error: "Ingresá tu DNI" })
    .trim()
    .regex(/^\d{7,8}$/, { error: "El DNI son 7 u 8 números, sin puntos" }),
});

/**
 * Cambio de contraseña (cualquier tipo de cuenta, logueada).
 * Se pide la actual aunque ya tenga sesión: si alguien deja la compu abierta,
 * otra persona no puede cambiarle la clave y quedarse con la cuenta.
 *
 * .refine compara dos campos entre sí (Zod valida cada campo por separado;
 * una regla que mira a dos campos va en el objeto). `path` dice debajo de qué
 * input mostrar el error.
 */
export const esquemaCambioPassword = z
  .object({
    passwordActual: z.string({ error: "Ingresá tu contraseña actual" }).min(1, { error: "Ingresá tu contraseña actual" }).max(200),
    passwordNueva: password,
  })
  .refine((datos) => datos.passwordNueva !== datos.passwordActual, {
    error: "La nueva tiene que ser distinta de la actual",
    path: ["passwordNueva"],
  });

  /**
 * Pasa los errores de Zod a la forma que consume el frontend:
 *   [{ campo: "dni", mensaje: "El DNI son 7 u 8 números, sin puntos" }]
 */

export function erroresDeZod(error) {
  return error.issues.map((problema) => ({
    campo: problema.path.join("."),
    mensaje: problema.message,
  }));
}