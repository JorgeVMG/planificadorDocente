/**
 * DATOS DEL CALENDARIO DEL DOCENTE → eventos de FullCalendar (funciones puras)
 * -----------------------------------------------------------------------------
 * FullCalendar (@fullcalendar/react v7, licencia MIT) dibuja el calendario;
 * acá se traduce lo que manda nuestra API a su formato de evento:
 *
 *   clases       → horarios de cada materia. Son RECURRENTES (todos los lunes
 *                  de 8 a 9:20...): FullCalendar las repite solo con
 *                  daysOfWeek + startTime/endTime, dentro del año lectivo.
 *   actividades  → temas, exámenes y TP con fecha (planificación). Todo el día.
 *   ausencias    → los días de clase de las licencias (propias o que cubre). Todo el día.
 *   eventos      → personales (salidas, turnos médicos, licencias...),
 *                  institucionales y nacionales. Solo los personales se
 *                  pueden arrastrar, estirar y editar.
 *   feriados     → los eventos nacionales (los carga backend/script/
 *                  cargar-feriados.js). Además de su cartel, el DÍA entero
 *                  queda marcado con un fondo de color (marcasDeFeriados).
 *
 * El calendario trabaja en hora argentina (timeZone), así que las fechas se
 * le pasan como texto sin zona: "2026-11-10" o "2026-11-10T14:30".
 * Cada evento lleva en extendedProps.clase qué es, para saber qué hacer al
 * hacerle clic.
 */

export const ZONA_ARGENTINA = "America/Argentina/Buenos_Aires";

// Colores (hex: FullCalendar los usa en estilos en línea, no son clases de Tailwind).
export const COLORES = {
  examen: "#dc2626", // red-600
  trabajo_practico: "#d97706", // amber-600
  tema: "#64748b", // slate-500
  ausencia: "#a1a1aa", // zinc-400
  personal: "#7c3aed", // violet-600
  institucional: "#0d9488", // teal-600
  nacional: "#9f1239", // rose-800: los feriados (más oscuro que el rojo de los exámenes)
};

// Fondo del día en los feriados (FullCalendar lo pinta detrás de los eventos).
const FONDO_FERIADO = "#f43f5e"; // rose-500 (el tema lo pinta translúcido: queda rosa claro)

// Un color por materia para las clases. Sin rojo, ámbar, violeta, verde azulado
// ni grises: esos ya identifican exámenes, TP, eventos personales e institucionales,
// temas y ausencias.
const COLORES_MATERIA = ["#0369a1", "#15803d", "#db2777", "#1e40af", "#4d7c0f", "#57534e", "#a16207", "#0e7490"];

const DIA_A_NUMERO = { lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6 }; // 0 = domingo

const NOMBRE_ACTIVIDAD = { examen: "Examen", trabajo_practico: "Entrega TP", tema: "Tema" };

/** "2026-11-10" + 1 → "2026-11-11" (en UTC: es un día del calendario, no un instante). */
export function sumarDias(texto, dias) {
  const fecha = new Date(`${texto}T00:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fecha.toISOString().slice(0, 10);
}

/** Color estable de cada materia, según su posición en la lista. */
export function colorDeMateria(indice) {
  return COLORES_MATERIA[indice % COLORES_MATERIA.length];
}

/** Clases semanales de todas las materias → eventos recurrentes. */
export function clasesAEventos(cursadas) {
  return cursadas.flatMap((c, i) =>
    c.horarios.map((h) => ({
      id: `clase-${h.id}`,
      groupId: `cursada-${c.cursadaId}`,
      title: `${c.materia} · ${c.aula}`,
      daysOfWeek: [DIA_A_NUMERO[h.dia]],
      startTime: h.horaInicio,
      endTime: h.horaFin,
      // Solo dentro de su año lectivo (endRecur no se incluye).
      ...(c.anioLectivo ? { startRecur: `${c.anioLectivo}-01-01`, endRecur: `${c.anioLectivo + 1}-01-01` } : {}),
      color: colorDeMateria(i),
      editable: false,
      extendedProps: { clase: "clase", cursadaId: c.cursadaId, detalle: c.institucion },
    }))
  );
}

/**
 * Los feriados (eventos nacionales) → un fondo de color en sus días, para que
 * se distingan de un vistazo en cualquier vista. Son eventos "de fondo" de
 * FullCalendar: no se pueden tocar ni mover, y no tapan lo demás.
 */
export function marcasDeFeriados(eventos) {
  return eventos
    .filter((ev) => ev.ambito === "nacional")
    .map((ev) => ({
      id: `feriado-${ev.id}`,
      display: "background",
      allDay: true,
      start: ev.fecha,
      end: sumarDias(ev.fechaFin, 1), // el fin es exclusivo: el día siguiente al último
      color: FONDO_FERIADO,
      extendedProps: { clase: "fondo" },
    }));
}

/** Respuesta de GET /docente/agenda → eventos de FullCalendar. */
export function agendaAEventos({ eventos = [], actividades = [], ausencias = [] }) {
  const deEventos = eventos.map((ev) => ({
    id: `evento-${ev.id}`,
    title: ev.titulo,
    allDay: ev.todoElDia,
    start: ev.todoElDia ? ev.fecha : `${ev.fecha}T${ev.horaInicio}`,
    // En los de todo el día, el fin de FullCalendar es EXCLUSIVO: el día siguiente al último.
    end: ev.todoElDia ? sumarDias(ev.fechaFin, 1) : `${ev.fechaFin}T${ev.horaFin}`,
    color: COLORES[ev.ambito],
    editable: ev.editable,
    // Personal: su descripción. Institucional: la escuela y lo que pide (el
    // docente planifica a partir de eso). Nacional: no hay más que el título.
    extendedProps: {
      clase: "evento",
      evento: ev,
      detalle: ev.ambito === "personal" ? ev.descripcion : [ev.institucion, ev.descripcion].filter(Boolean).join(": "),
    },
  }));

  const deActividades = actividades.map((a) => ({
    id: `actividad-${a.id}`,
    title: `${NOMBRE_ACTIVIDAD[a.tipo] ?? a.tipo}: ${a.titulo} (${a.materia} · ${a.aula})`,
    allDay: true,
    start: a.fecha,
    color: COLORES[a.tipo] ?? COLORES.tema,
    editable: false,
    extendedProps: { clase: "actividad", cursadaId: a.cursadaId, detalle: a.institucion },
  }));

  // Días de licencia: los propios (con su estado) y los que cubre como suplente.
  const deAusencias = ausencias.map((a) => ({
    id: `ausencia-${a.id}`,
    title: a.cubre
      ? `Cubrís: ${a.materia} · ${a.aula}`
      : `Licencia: ${a.materia} · ${a.aula}${a.resolucion === "suplente" ? ` (suplente ${a.suplente})` : a.resolucion === "pendiente" ? " (sin resolver)" : ""}`,
    allDay: true,
    start: a.fecha,
    color: COLORES.ausencia,
    editable: false,
    extendedProps: { clase: "ausencia", detalle: a.institucion },
  }));

  return [...marcasDeFeriados(eventos), ...deEventos, ...deActividades, ...deAusencias];
}

/**
 * Respuesta de GET /institucion/calendario → eventos de FullCalendar.
 * Lo usa el calendario de la INSTITUCIÓN: los eventos institucionales se
 * pueden editar y mover; lo que cargan los docentes (actividades y ausencias)
 * es de solo lectura. Cada uno lleva en extendedProps.ficha lo que se muestra
 * al hacerle clic.
 */
export function calendarioInstitucionAEventos({ eventos = [], actividades = [], ausencias = [] }) {
  const deEventos = eventos.map((ev) => ({
    id: `evento-${ev.id}`,
    title: ev.titulo,
    allDay: ev.todoElDia,
    start: ev.todoElDia ? ev.fecha : `${ev.fecha}T${ev.horaInicio}`,
    end: ev.todoElDia ? sumarDias(ev.fechaFin, 1) : `${ev.fechaFin}T${ev.horaFin}`,
    color: COLORES[ev.ambito],
    editable: ev.editable,
    extendedProps: { clase: "evento", evento: ev, detalle: ev.descripcion },
  }));

  const deActividades = actividades.map((a) => ({
    id: `actividad-${a.id}`,
    title: `${NOMBRE_ACTIVIDAD[a.tipo] ?? a.tipo}: ${a.materia} · ${a.curso}`,
    allDay: true,
    start: a.fecha,
    color: COLORES[a.tipo] ?? COLORES.tema,
    editable: false,
    extendedProps: {
      clase: "actividad",
      detalle: [a.titulo, a.docente ? `Prof. ${a.docente}` : null].filter(Boolean).join(" — "),
      ficha: { ...a, clase: "actividad", nombreTipo: NOMBRE_ACTIVIDAD[a.tipo] ?? a.tipo },
    },
  }));

  const deAusencias = ausencias.map((a) => ({
    id: `ausencia-${a.id}`,
    title: `Licencia: ${a.docente ?? "docente"} (${a.materia} · ${a.curso})`,
    allDay: true,
    start: a.fecha,
    color: COLORES.ausencia,
    editable: false,
    extendedProps: {
      clase: "ausencia",
      detalle: a.resolucion === "suplente" ? `Suplente: ${a.suplente}` : a.resolucion === "suspendida" ? "Clase suspendida" : "Sin resolver",
      ficha: { ...a, clase: "ausencia", nombreTipo: "Licencia docente" },
    },
  }));

  return [...marcasDeFeriados(eventos), ...deEventos, ...deActividades, ...deAusencias];
}

/** Rango que pide FullCalendar (fin exclusivo, con hora y zona) → { desde, hasta } inclusivos para la API. */
export function rangoParaApi(startStr, endStr) {
  return { desde: startStr.slice(0, 10), hasta: sumarDias(endStr.slice(0, 10), -1) };
}

/**
 * Un evento que el docente arrastró o estiró → los campos que espera la API.
 * startStr/endStr vienen en hora argentina: "2026-11-10" (todo el día) o
 * "2026-11-10T14:30:00-03:00".
 */
export function camposDesdeCalendario({ allDay, startStr, endStr }) {
  const fecha = startStr.slice(0, 10);
  if (allDay) {
    return { fecha, fechaFin: endStr ? sumarDias(endStr.slice(0, 10), -1) : fecha, horaInicio: "", horaFin: "" };
  }
  const horaInicio = startStr.slice(11, 16);
  if (endStr) {
    return { fecha, fechaFin: endStr.slice(0, 10), horaInicio, horaFin: endStr.slice(11, 16) };
  }
  // Pasó de "todo el día" a un horario y FullCalendar no le puso fin: una hora (sin pasar de las 23:59).
  const [h, m] = horaInicio.split(":").map(Number);
  const fin = Math.min(h * 60 + m + 60, 23 * 60 + 59);
  const horaFin = `${String(Math.floor(fin / 60)).padStart(2, "0")}:${String(fin % 60).padStart(2, "0")}`;
  return { fecha, fechaFin: fecha, horaInicio, horaFin };
}

/** Lo que el docente seleccionó en el calendario → valores iniciales del formulario. */
export function valoresDesdeSeleccion({ allDay, startStr, endStr }) {
  const campos = camposDesdeCalendario({ allDay, startStr, endStr });
  return { ...campos, fechaFin: campos.fechaFin === campos.fecha ? "" : campos.fechaFin };
}
