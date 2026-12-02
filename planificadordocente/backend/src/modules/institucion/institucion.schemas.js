/**
 * ESQUEMAS DE VALIDACIÓN DEL MÓDULO INSTITUCIÓN (aulas, materias, horarios)
 * -----------------------------------------------------------------------------
 * Los límites salen de las tablas aulas, materias y horarios de la v2.
 */

import { z } from "zod";

export const TURNOS = ["manana", "tarde", "noche"];
export const DIAS = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
// Mismos valores que el ENUM instituciones.nivel de la base. La columna
// aulas.nivel es VARCHAR(50), pero desde ahora solo acepta estos valores
// (nota de la cátedra: "hacer que sea desplegable el nivel").
// "superior" es el terciario (en pantalla se muestra "Terciario").
export const NIVELES = ["primario", "secundario", "tecnico", "superior", "universitario"];
export const GESTIONES = ["publica", "privada"];

// "08:00", "13:45"... (24 h). Dos dígitos para que se puedan comparar como texto.
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

const opcional = (esquema) =>
  z.preprocess(
    (valor) => (typeof valor === "string" && valor.trim() === "" ? undefined : valor),
    esquema.optional()
  );

export const esquemaAula = z.object({
  nombre: z
    .string({ error: "Ingresá el nombre del curso" })
    .trim()
    .min(1, { error: "Ingresá el nombre del curso (ej.: 3° B)" })
    .max(100, { error: "Puede tener hasta 100 caracteres" }),
  // Obligatorio: el aula se identifica por nombre + turno + año. Si el turno
  // pudiera quedar vacío, MariaDB permitiría dos "3° B" del mismo año.
  turno: z.enum(TURNOS, { error: "Elegí el turno" }),
  // z.coerce: del formulario llega "2026" (texto); lo convierte a número.
  anioLectivo: z.coerce
    .number({ error: "Ingresá el año lectivo" })
    .int({ error: "El año lectivo es un número entero" })
    .min(2000, { error: "Año lectivo inválido" })
    .max(2100, { error: "Año lectivo inválido" }),
  nivel: opcional(z.enum(NIVELES, { error: "Elegí un nivel de la lista" })),
});

export const esquemaMateria = z.object({
  materia: z
    .string({ error: "Ingresá el nombre de la materia" })
    .trim()
    .min(2, { error: "Ingresá el nombre de la materia" })
    .max(100, { error: "Puede tener hasta 100 caracteres" }),
});

export const esquemaHorario = z
  .object({
    dia: z.enum(DIAS, { error: "Elegí el día" }),
    horaInicio: z.string({ error: "Ingresá la hora de inicio" }).regex(HORA, { error: "Hora inválida (HH:MM)" }),
    horaFin: z.string({ error: "Ingresá la hora de fin" }).regex(HORA, { error: "Hora inválida (HH:MM)" }),
  })
  // refine = regla que mira VARIOS campos a la vez. Con formato HH:MM de dos
  // dígitos, comparar como texto ("08:00" < "09:20") ordena bien las horas.
  .refine((h) => h.horaFin > h.horaInicio, {
    error: "La hora de fin tiene que ser posterior a la de inicio",
    path: ["horaFin"],
  })
  .refine((h) => {
    const minutos = (hora) => {
      const [horas, resto] = hora.split(":").map(Number);
      return horas * 60 + resto;
    };
    return (minutos(h.horaFin) - minutos(h.horaInicio)) % 40 === 0;
  }, {
    error: "La duración debe ser un múltiplo de 40 minutos (horas cátedra)",
    path: ["horaFin"],
  });

/**
 * Invitar a un docente a una materia (POST /institucion/invitaciones).
 * Se elige de la lista de docentes de la institución (profesorId) O se escribe
 * el DNI de otro docente registrado. Tiene que venir exactamente uno de los dos.
 */
export const esquemaInvitacion = z
  .object({
    cursadaId: z.coerce.number({ error: "Falta la materia" }).int().positive({ error: "Falta la materia" }),
    profesorId: opcional(z.coerce.number().int().positive({ error: "Elegí un docente de la lista" })),
    dni: opcional(z.string().trim().regex(/^\d{7,8}$/, { error: "El DNI son 7 u 8 números, sin puntos" })),
  })
  // Ninguno → no sabemos a quién invitar. Los dos → no sabemos a cuál creerle.
  .refine((d) => (d.profesorId === undefined) !== (d.dni === undefined), {
    error: "Elegí un docente de la lista o escribí su DNI",
    path: ["profesorId"],
  });

/**
 * GET /institucion/docentes/buscar?q=gom — autocompletado de "Invitar docente".
 * q vacío = los primeros 10 docentes (la lista que aparece al tocar el campo).
 */
export const esquemaBusquedaDocente = z.object({
  q: z.string().trim().max(100, { error: "Puede tener hasta 100 caracteres" }).default(""),
});

/** Los id llegan en la URL como texto: se convierten y se validan. */
export const esquemaId = z.coerce.number().int().positive();

// ---------------------------------------------------------------------------
// DATOS DE LA INSTITUCIÓN ("Mi cuenta" → Datos de la institución)
// ---------------------------------------------------------------------------
// Salvo el nombre, todo es opcional. Un campo vacío ("" o ausente) se guarda
// como NULL: así "no cargado" se distingue de un texto vacío.
const vacioANull = (esquema) =>
  z.preprocess(
    (valor) => (valor === undefined || valor === null || (typeof valor === "string" && valor.trim() === "") ? null : valor),
    esquema.nullable()
  );

const textoONull = (maximo) =>
  vacioANull(z.string().trim().max(maximo, { error: `Puede tener hasta ${maximo} caracteres` }));

export const esquemaDatosInstitucion = z.object({
  nombre: z
    .string({ error: "Ingresá el nombre de la institución" })
    .trim()
    .min(2, { error: "Ingresá el nombre de la institución" })
    .max(150, { error: "Puede tener hasta 150 caracteres" }),
  // El CUE solo se puede cargar si todavía no tiene uno (lo controla el servicio).
  cue: vacioANull(z.string().trim().regex(/^\d{9}$/, { error: "El CUE son 9 números" })),
  gestion: vacioANull(z.enum(GESTIONES, { error: "Elegí pública o privada" })),
  nivel: vacioANull(z.enum(NIVELES, { error: "Elegí un nivel de la lista" })),
  modalidad: textoONull(150),
  turnos: z.array(z.enum(TURNOS, { error: "Turno inválido" })).max(TURNOS.length).default([]),
  anioFundacion: vacioANull(
    z.coerce
      .number({ error: "Ingresá el año con números" })
      .int({ error: "Ingresá el año con números" })
      .min(1600, { error: "Revisá el año de fundación" })
      // El tope se calcula en cada validación (no al arrancar el servidor):
      // si la API queda prendida al cambiar de año, el año nuevo sigue valiendo.
      .refine((anio) => anio <= new Date().getFullYear(), { error: "Revisá el año de fundación" })
  ),

  direccion: textoONull(255),
  localidad: textoONull(100),
  provincia: textoONull(100),
  codigoPostal: vacioANull(
    z.string().trim().regex(/^[A-Za-z0-9 ]{4,10}$/, { error: "Revisá el código postal (ej.: 8300 o Q8300)" })
  ),
  telefono: vacioANull(
    z
      .string()
      .trim()
      .max(30, { error: "Puede tener hasta 30 caracteres" })
      .regex(/^\+?[\d\s()-]{6,}$/, { error: "Ingresá un teléfono válido (solo números, espacios y guiones)" })
  ),
  emailContacto: vacioANull(z.email({ error: "Ingresá un email válido" }).max(150, { error: "El email es demasiado largo" })),
  sitioWeb: vacioANull(
    z
      .string()
      .trim()
      .max(255, { error: "Puede tener hasta 255 caracteres" })
      .regex(/^https?:\/\/[^\s.]+\.\S+$/i, { error: "Escribí la dirección completa, empezando con https://" })
  ),

  director: textoONull(150),
  vicedirector: textoONull(150),
  secretario: textoONull(150),

  resena: textoONull(2000),
});
