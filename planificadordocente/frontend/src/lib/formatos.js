/**
 * TEXTOS Y FORMATOS DEL AULA (funciones puras, sirven en servidor y navegador)
 * -----------------------------------------------------------------------------
 * La API usa los valores de la base ("turno_medico", "2026-10-20"); la pantalla
 * los muestra en castellano y con formato argentino. Un solo lugar para esa
 * traducción, igual que components/institucion/textos.js.
 */

const ZONA_ARGENTINA = "America/Argentina/Buenos_Aires";

// --- Asistencia (ENUM asistencias.estado) -------------------------------------

export const ESTADOS_ASISTENCIA = [
  { valor: "presente", etiqueta: "Presente", corta: "P", color: "emerald" },
  { valor: "ausente", etiqueta: "Ausente", corta: "A", color: "red" },
  { valor: "tarde", etiqueta: "Tarde", corta: "T", color: "amber" },
  { valor: "justificado", etiqueta: "Justificado", corta: "J", color: "sky" },
];

// --- Licencias del docente (ENUM licencias.motivo, migración 010) --------------

export const NOMBRE_MOTIVO = {
  enfermedad: "Enfermedad",
  turno_medico: "Turno médico",
  tramite: "Trámite personal",
  capacitacion: "Capacitación",
  paro: "Paro / medida de fuerza",
  personal: "Razones Particulares",
  maternidad: "Licencia por maternidad",
  otro: "Otro",
};

/** ENUM licencias.justificacion → texto de la etiqueta de estado. */
export const NOMBRE_JUSTIFICACION = { pendiente: "En trámite", justificada: "Justificada", injustificada: "Injustificada" };

/** ENUM licencia_curso.resolucion → texto corto de cada curso. */
export const NOMBRE_RESOLUCION = { pendiente: "Sin resolver", suplente: "Con suplente", suspendida: "Clase suspendida" };

// --- Agenda (ENUM eventos.tipo) ----------------------------------------------

export const NOMBRE_TIPO_EVENTO = {
  feriado: "Feriado",
  acto: "Acto",
  jornada: "Jornada",
  salida: "Salida educativa",
  turno_medico: "Turno médico",
  licencia: "Licencia",
  evento: "Evento",
  otro: "Otro",
};

// Los que agenda el docente para sí mismo (mismos que TIPOS_EVENTO_PERSONAL del backend).
export const TIPOS_EVENTO_PERSONAL = ["salida", "turno_medico", "licencia", "evento", "otro"];

// --- Exámenes y TP (ENUM actividades.tipo, sin "tema") ------------------------

export const NOMBRE_EVALUACION = { examen: "Examen", trabajo_practico: "Trabajo práctico" };

// --- Anotaciones sobre alumnos (columna libre observaciones.tipo) -------------

export const TIPOS_OBSERVACION = ["General", "Académica", "Conducta", "Familia"];

// --- Notas: períodos sugeridos (columna libre notas.periodo) ------------------

export const PERIODOS = ["1° trimestre", "2° trimestre", "3° trimestre", "1° cuatrimestre", "2° cuatrimestre", "Final"];

// --- Fechas -------------------------------------------------------------------

/** Hoy en Argentina como "AAAA-MM-DD" (el valor que espera un <input type="date">). */
export function hoyArgentina() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA_ARGENTINA }).format(new Date());
}

/** Nombres de mes escritos a mano (no con Intl) para que servidor y navegador den el mismo texto. */
export const NOMBRES_MES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
export const NOMBRES_MES_CORTO = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

/**
 * Instante ISO de la API (UTC) → { dia: "05", mes: "Nov" } en hora argentina.
 * Para el bloque de fecha de las tarjetas de avisos.
 */
export function diaYMesArgentina(iso) {
  if (!iso) return { dia: "", mes: "" };
  const [dia, mes] = formatoFechaHora(iso).split("/");
  return { dia, mes: NOMBRES_MES_CORTO[Number(mes) - 1] };
}

/** "2026-10-20" → "20/10/2026". Es un día, no un instante: no hay zona horaria que aplicar. */
export function formatoFecha(texto) {
  if (!texto) return "";
  const [anio, mes, dia] = texto.split("-");
  return `${dia}/${mes}/${anio}`;
}

/** "2026-10-20" → "mar 20/10" (para encabezados cortos). */
export function formatoFechaCorta(texto) {
  if (!texto) return "";
  // Solo el día de la semana sale de Intl; el "20/10" se arma a mano para que
  // tenga siempre barra (según el navegador, Intl puede poner guion).
  const diaDeLaSemana = new Intl.DateTimeFormat("es-AR", { weekday: "short", timeZone: "UTC" })
    .format(new Date(`${texto}T00:00:00Z`))
    .replace(".", "");
  const [, mes, dia] = texto.split("-");
  return `${diaDeLaSemana} ${dia}/${mes}`;
}

/**
 * Instante ISO de la API (UTC) → "20/10/2026 14:30" en hora argentina.
 * Se arma a mano con las partes numéricas: el texto de Intl ("p. m.", espacios
 * especiales) cambia entre versiones de Node y navegadores, y si el servidor y
 * el navegador escriben distinto, React da error de hidratación.
 */
export function formatoFechaHora(iso) {
  if (!iso) return "";
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: ZONA_ARGENTINA,
    })
      .formatToParts(new Date(iso))
      .map((p) => [p.type, p.value])
  );
  return `${partes.day}/${partes.month}/${partes.year} ${partes.hour}:${partes.minute}`;
}
