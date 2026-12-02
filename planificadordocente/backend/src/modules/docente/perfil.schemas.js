/**
 * ESQUEMA DEL PERFIL DEL DOCENTE ("Mis datos")
 * -----------------------------------------------------------------------------
 * Límites tomados de la tabla profesores. El DNI y el email NO están: no se
 * editan desde acá (el DNI identifica a la persona; el email es su usuario).
 */

import { z } from "zod";

// Vacío ("") o ausente → null: un campo opcional sin dato se guarda como NULL
// (se "borra"). Es la semántica de PUT: se manda el perfil completo.
const vacioANull = (esquema) =>
  z.preprocess(
    (valor) => (valor === undefined || (typeof valor === "string" && valor.trim() === "") ? null : valor),
    esquema.nullable()
  );

const texto = (maximo, mensajeVacio) =>
  z.string({ error: mensajeVacio }).trim().min(1, { error: mensajeVacio }).max(maximo, { error: `Puede tener hasta ${maximo} caracteres` });

const opcional = (maximo) => vacioANull(z.string().trim().max(maximo, { error: `Puede tener hasta ${maximo} caracteres` }));

export const esquemaPerfil = z.object({
  nombre: texto(100, "Ingresá tu nombre"),
  apellido: texto(100, "Ingresá tu apellido"),
  telefono: vacioANull(
    z.string().trim().max(30, { error: "Puede tener hasta 30 caracteres" })
      // Números, espacios, guiones, paréntesis y un + inicial: "+54 299 15-123-4567"
      .regex(/^\+?[\d\s()-]{6,}$/, { error: "Ingresá un teléfono válido (solo números, espacios y guiones)" })
  ),
  domicilio: opcional(255),
  domicilioNumero: opcional(20),
  localidad: opcional(100),
  provincia: opcional(100),
  numeroEmpleado: opcional(30),
  titulo: opcional(150),
  cargos: z.array(z.object({
    id: z.coerce.number().int().positive(),
    fechaInicio: vacioANull(z.iso.date({ error: "Ingresá una fecha válida" })),
    situacionRevista: vacioANull(z.enum(["titular", "interino", "suplente"], { error: "Elegí titular, interino o suplente" })),
  })),
  // z.iso.date() acepta "1990-05-04" y rechaza fechas imposibles como "2026-02-30".
  fechaNacimiento: vacioANull(
    z.iso.date({ error: "Ingresá una fecha válida" }).refine(
      (texto) => texto >= "1920-01-01" && texto <= new Date().toISOString().slice(0, 10),
      { error: "Revisá la fecha de nacimiento" }
    )
  ),
});
