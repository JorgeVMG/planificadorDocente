/**
 * SERVICIO: CHAT DEL ASISTENTE DE IA PARA EXÁMENES Y TP
 * -----------------------------------------------------------------------------
 * El docente elige una materia y le pide al asistente, conversando, que arme
 * un examen o un trabajo práctico (o que lo cambie, o le pregunta por los que
 * ya tiene). El circuito:
 *
 *   1. conversar(): la IA contesta y, si se lo pidieron, devuelve una PROPUESTA
 *      con los ejercicios. No se guarda nada.
 *   2. El docente controla cada ejercicio en pantalla: lo aprueba, lo rechaza o
 *      lo modifica. Puede pedir reemplazos de los rechazados por el chat (la IA
 *      recibe el borrador con el estado de cada ejercicio).
 *   3. guardar(): se guardan SOLO los ejercicios aprobados, como un examen o TP
 *      de la materia (generado_por_ia = true). Después se descarga el PDF
 *      (pdf.service.js).
 *
 * HISTORIAL (para que no se repitan exámenes): la IA recibe los exámenes y TP
 * que el docente ya tomó en esa materia (de todos sus cursos y años) con la
 * orden de no repetirlos, y además cada ejercicio propuesto se compara con ese
 * historial sin IA (utils/similitud.js): si se parece, la pantalla lo avisa.
 *
 * Privacidad: a la IA va la materia, el curso, los temas y las consignas.
 * Nunca datos de alumnos.
 */

import { prisma } from "../../config/prisma.js";
import { crearActividad, ErrorDeActividad } from "./actividades.service.js";
import { generarJson, nombreDelProveedor, ErrorDeIA, controlarLimite } from "../../utils/ia.js";
import { fechaATexto, hoyArgentina } from "../../utils/fechas.js";
import { buscarParecidos } from "../../utils/similitud.js";
import { esquemaRespuestaChat, ESQUEMA_JSON_CHAT } from "./asistente.schemas.js";

const NOMBRE_TIPO = { examen: "Examen", trabajo_practico: "Trabajo práctico" };
const MENSAJES_POR_VENTANA = 40; // por docente cada 10 minutos (ver utils/ia.js)
const MAXIMO_HISTORIAL = 20; // exámenes/TP anteriores que se le mandan a la IA
const LARGO_POR_CONSIGNA = 700; // caracteres de cada consigna del historial

const INSTRUCCIONES = [
  "Sos el asistente de un docente de una escuela de Argentina, dentro de su agenda docente.",
  "Lo ayudás a crear exámenes y trabajos prácticos de una materia, a corregirlos y a controlar los que ya tomó.",
  "Cuando te pida crear o cambiar un examen o TP, devolvé en `propuesta` la versión COMPLETA, con cada ejercicio por separado en `ejercicios`, sin el número adelante.",
  "Los ejercicios tienen que ser adecuados al curso y al nivel, claros y resolubles, y cubrir los temas que pida (o los de la planificación).",
  "Si es un examen, proponé puntajes que sumen 10, salvo que el docente pida otra cosa. Si es un TP, el puntaje es opcional.",
  "No incluyas las respuestas ni las soluciones, salvo que el docente las pida.",
  "Si hay un BORRADOR: los ejercicios aprobados quedan EXACTAMENTE iguales, los rechazados se reemplazan por otros distintos (no los vuelvas a proponer) y los pendientes se pueden mejorar si el docente lo pide.",
  "Nunca repitas ni hagas muy parecido un ejercicio del HISTORIAL: cambiá el enfoque, el contexto o el tipo de actividad, no solo los números.",
  "Si el docente pregunta por sus exámenes o TP anteriores (control), contestá con lo que hay en el historial; no inventes.",
  "Si el pedido no tiene que ver con exámenes, trabajos prácticos o la materia, decilo amablemente.",
  "`respuesta` es breve (hasta tres párrafos cortos) y en castellano de Argentina. Si mandás una propuesta, no copies los ejercicios en `respuesta`: resumí qué armaste.",
  "Respondé solamente con el JSON pedido.",
].join(" ");

const recortar = (texto, largo) => (texto.length > largo ? `${texto.slice(0, largo)}…` : texto);

/** Puntaje para mostrar: 2 → "2 puntos", 1.5 → "1,5 puntos". */
export function textoPuntaje(puntaje) {
  const numero = String(Number(puntaje)).replace(".", ",");
  return `${numero} ${Number(puntaje) === 1 ? "punto" : "puntos"}`;
}

/** La materia (si el docente la dicta), sus temas y el historial de exámenes y TP de esa materia. */
async function contextoDeLaMateria(usuarioId, cursadaId) {
  const profesor = await prisma.profesores.findUnique({ where: { usuario_id: usuarioId }, select: { id: true } });
  if (!profesor) throw new ErrorDeActividad("Tu cuenta no tiene un perfil de docente", 403);
  const delDocente = [{ profesor_id: profesor.id }, { profesor_suplente_id: profesor.id }];

  const cursada = await prisma.cursadas.findFirst({
    where: { id: cursadaId, OR: delDocente },
    select: {
      materias: { select: { nombre: true } },
      aulas: { select: { nombre: true, nivel: true, anio_lectivo: true, instituciones: { select: { nombre: true } } } },
      actividades: { where: { tipo: "tema" }, select: { titulo: true }, orderBy: [{ orden: "asc" }, { fecha: "asc" }, { id: "asc" }] },
    },
  });
  if (!cursada) throw new ErrorDeActividad("La materia no existe o no tenés permiso para acceder.", 404);

  // Misma materia (por nombre) en cualquiera de sus cursos y años: así no se
  // repite el examen del año pasado ni el del otro curso.
  const filas = await prisma.actividades.findMany({
    where: {
      tipo: { in: ["examen", "trabajo_practico"] },
      cursadas: { OR: delDocente, materias: { nombre: cursada.materias.nombre } },
    },
    select: {
      id: true,
      tipo: true,
      titulo: true,
      fecha: true,
      contenido: true,
      descripcion: true,
      cursadas: { select: { aulas: { select: { nombre: true, anio_lectivo: true } } } },
    },
    orderBy: [{ fecha: "desc" }, { id: "desc" }],
    take: 60,
  });
  const historial = filas
    .map((a) => ({
      id: a.id,
      tipo: a.tipo,
      titulo: a.titulo,
      fecha: a.fecha ? fechaATexto(a.fecha) : null,
      curso: `${a.cursadas.aulas.nombre} (${a.cursadas.aulas.anio_lectivo})`,
      consigna: (a.contenido || a.descripcion || "").trim(),
    }))
    .filter((a) => a.consigna);

  return {
    materia: cursada.materias.nombre,
    aula: cursada.aulas.nombre,
    nivel: cursada.aulas.nivel,
    anioLectivo: cursada.aulas.anio_lectivo,
    institucion: cursada.aulas.instituciones.nombre,
    temas: cursada.actividades.map((t) => t.titulo),
    historial,
  };
}

/** El contexto que va en las instrucciones de la IA, en texto. */
function describirContexto(contexto, borrador) {
  const partes = [
    "CONTEXTO DE LA MATERIA",
    `Fecha de hoy: ${hoyArgentina()}.`,
    `Materia: ${contexto.materia}. Curso: ${contexto.aula}${contexto.nivel ? ` (nivel ${contexto.nivel})` : ""}, ciclo lectivo ${contexto.anioLectivo}. Institución: ${contexto.institucion}.`,
    `Temas de la planificación: ${contexto.temas.length ? contexto.temas.join("; ") : "todavía no cargados"}.`,
    "",
    "HISTORIAL DE EXÁMENES Y TP DE ESTA MATERIA (no los repitas):",
    ...(contexto.historial.length
      ? contexto.historial.slice(0, MAXIMO_HISTORIAL).map(
          (h) => `- ${NOMBRE_TIPO[h.tipo]} "${h.titulo}" (${h.curso}${h.fecha ? `, ${h.fecha}` : ", sin fecha"}): ${recortar(h.consigna, LARGO_POR_CONSIGNA).replace(/\s*\n\s*/g, " / ")}`
        )
      : ["(vacío: todavía no tomó exámenes ni TP en esta materia)"]),
  ];
  if (borrador?.ejercicios?.length) {
    partes.push(
      "",
      "BORRADOR ACTUAL (lo que el docente está controlando):",
      `${NOMBRE_TIPO[borrador.tipo]}: "${borrador.titulo}".`,
      borrador.indicaciones ? `Indicaciones: ${borrador.indicaciones}` : "",
      ...borrador.ejercicios.map(
        (e, i) => `${i + 1}. [${e.estado}] ${e.enunciado.replace(/\s*\n\s*/g, " / ")}${e.puntaje != null ? ` (${textoPuntaje(e.puntaje)})` : ""}`
      )
    );
  }
  return partes.filter((p) => p !== null).join("\n");
}

/** Respuesta del modo "simulado": arma una propuesta de ejemplo (sirve para probar sin clave). */
function respuestaSimulada(contexto, borrador) {
  const aprobados = (borrador?.ejercicios ?? []).filter((e) => e.estado === "aprobado");
  const temas = contexto.temas.length ? contexto.temas : [contexto.materia];
  const nuevos = Array.from({ length: Math.max(1, 3 - aprobados.length) }, (_, i) => ({
    enunciado: `[Ejercicio de prueba ${i + 1}] Explicá con tus palabras un concepto de "${temas[i % temas.length]}" y da un ejemplo.`,
    puntaje: null,
  }));
  return {
    respuesta: "[Modo de prueba: el servidor no usa IA real] Te armé una propuesta de ejemplo para que pruebes el circuito.",
    propuesta: {
      tipo: borrador?.tipo ?? "examen",
      titulo: borrador?.titulo || `Evaluación de ${contexto.materia}`,
      indicaciones: "Leé atentamente cada consigna antes de responder.",
      ejercicios: [...aprobados.map(({ enunciado, puntaje }) => ({ enunciado, puntaje })), ...nuevos],
    },
  };
}

/**
 * POST /docente/asistente/chat
 * → { proveedor, respuesta, propuesta | null, parecidos: [{ indice, titulo, fecha, similitud, ... }] }
 */
export async function conversar(usuarioId, { cursadaId, mensajes, borrador }) {
  const contexto = await contextoDeLaMateria(usuarioId, cursadaId);
  controlarLimite("chat", usuarioId, MENSAJES_POR_VENTANA);

  const crudo = await generarJson({
    instrucciones: `${INSTRUCCIONES}\n\n${describirContexto(contexto, borrador)}`,
    pedido: mensajes,
    esquema: ESQUEMA_JSON_CHAT,
    temperatura: 0.7,
    simulado: () => respuestaSimulada(contexto, borrador),
  });

  const resultado = esquemaRespuestaChat.safeParse(crudo);
  if (!resultado.success) throw new ErrorDeIA("La IA devolvió una respuesta incompleta. Probá de nuevo.", 502);

  const { respuesta, propuesta } = resultado.data;
  return {
    proveedor: nombreDelProveedor(),
    respuesta,
    propuesta: propuesta ?? null,
    parecidos: propuesta ? buscarParecidos(propuesta.ejercicios.map((e) => e.enunciado), contexto.historial) : [],
  };
}

/** Saca la numeración que la IA o el docente hayan dejado ("1) ...", "2. ..."): la pone componerConsigna. */
const sinNumero = (texto) => texto.replace(/^\s*\d{1,2}\s*[).:-]\s*/, "");

/** Los ejercicios aprobados → el texto de la consigna (lo que se ve en la materia y en el PDF). */
export function componerConsigna({ indicaciones, ejercicios }) {
  const partes = [];
  if (indicaciones) partes.push(indicaciones);
  ejercicios.forEach((e, i) => {
    partes.push(`${i + 1}) ${sinNumero(e.enunciado)}${e.puntaje != null ? ` (${textoPuntaje(e.puntaje)})` : ""}`);
  });
  if (ejercicios.length > 1 && ejercicios.every((e) => e.puntaje != null)) {
    const total = ejercicios.reduce((suma, e) => suma + Number(e.puntaje), 0);
    partes.push(`Total: ${textoPuntaje(Math.round(total * 100) / 100)}`);
  }
  return partes.join("\n\n");
}

/**
 * POST /docente/asistente/guardar → guarda el examen o TP con los ejercicios aprobados.
 * → { actividad, parecidos } (parecidos: por si el docente modificó algo y quedó igual a uno anterior)
 */
export async function guardar(usuarioId, { cursadaId, tipo, titulo, indicaciones, fecha, ejercicios }) {
  const contexto = await contextoDeLaMateria(usuarioId, cursadaId);
  const parecidos = buscarParecidos(ejercicios.map((e) => e.enunciado), contexto.historial);
  const actividad = await crearActividad(usuarioId, cursadaId, {
    tipo,
    titulo,
    descripcion: null,
    contenido: componerConsigna({ indicaciones, ejercicios }),
    fecha: fecha ?? null,
    orden: null,
    duracion_clases: null,
    generado_por_ia: true,
    actividad_referencia_id: null,
  });
  return { actividad, parecidos };
}
