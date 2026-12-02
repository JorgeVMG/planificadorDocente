/**
 * SERVICIO: ASISTENTE DE IA PARA EXÁMENES Y TRABAJOS PRÁCTICOS
 * -----------------------------------------------------------------------------
 * Vive en la sección "Exámenes y TP" del docente. Hace dos cosas:
 *   1. VARIAR (requisito "variar exámenes", entrega 75%), abajo.
 *   2. REVISAR Y ACTUALIZAR: controla una consigna (errores, claridad,
 *      dificultad, datos desactualizados, formato) y propone una versión
 *      corregida. Mismas reglas: la IA propone, el docente decide.
 *
 * VARIAR:
 * "El profesor puede cargar la consigna de un examen o trabajo práctico y
 *  pedirle a un asistente de IA que genere variantes, manteniendo el mismo tema
 *  y nivel de dificultad. El profesor revisa las variantes y puede editarlas,
 *  aceptarlas o descartarlas antes de guardarlas. Las variantes aceptadas
 *  quedan guardadas en el aula del curso correspondiente."
 *
 * Supervisión humana (regla del proyecto): lo que genera la IA NO se guarda.
 * generarVariantes() solo devuelve propuestas; el docente las revisa y edita
 * en pantalla, y aceptarVariante() guarda solo la que él aprueba, como una
 * actividad más de la materia: mismo tipo y fecha que el original,
 * generado_por_ia = true y actividad_referencia_id = el examen original.
 *
 * Privacidad: a la IA solo se le manda la consigna y el contexto de la materia
 * (nombre, curso, nivel). Nunca datos de alumnos.
 */

import { prisma } from "../../config/prisma.js";
import { obtenerActividad, crearActividad, ErrorDeActividad } from "./actividades.service.js";
import { generarJson, iaDisponible, nombreDelProveedor, ErrorDeIA, controlarLimite as limiteGeneral } from "../../utils/ia.js";
import { fechaATexto, hoyArgentina } from "../../utils/fechas.js";
import {
  esquemaRespuestaIA,
  ESQUEMA_JSON_RESPUESTA,
  esquemaRespuestaRevision,
  ESQUEMA_JSON_REVISION,
} from "./variantes.schemas.js";

const NOMBRE_TIPO = { examen: "examen", trabajo_practico: "trabajo práctico" };

// Límite de uso por docente (ver utils/ia.js): variar y revisar comparten cupo.
const PEDIDOS_POR_VENTANA = 10;
const controlarLimite = (usuarioId) => limiteGeneral("herramientas", usuarioId, PEDIDOS_POR_VENTANA);

const INSTRUCCIONES = [
  "Sos un asistente para docentes de escuelas de Argentina.",
  "Generás VARIANTES de un examen o trabajo práctico para que distintos alumnos o cursos reciban versiones equivalentes.",
  "Cada variante tiene que evaluar el mismo tema y los mismos contenidos, con la misma cantidad y tipo de consignas, la misma dificultad y una extensión parecida.",
  "Cambiá los datos, números, ejemplos, contextos o el orden; no cambies lo que se evalúa.",
  "Escribí en castellano (Argentina), con un registro adecuado para alumnos y respetando el formato de la consigna original (numeración, incisos, puntajes si los hay).",
  "No agregues las respuestas ni las soluciones, salvo que la consigna original las incluya.",
  "Las variantes tienen que ser distintas entre sí.",
  "Respondé solamente con el JSON pedido.",
].join(" ");

/**
 * El examen o TP, con su materia, para armar el pedido. Exige que tenga consigna.
 * `para` = "variar" (además exige que sea el original, no una variante) o "revisar".
 */
async function evaluacionConContexto(usuarioId, actividadId, para) {
  const actividad = await obtenerActividad(usuarioId, actividadId); // comprueba que sea de una materia suya
  if (!NOMBRE_TIPO[actividad.tipo]) {
    throw new ErrorDeActividad("El asistente de IA trabaja solo con exámenes y trabajos prácticos.", 400);
  }
  if (para === "variar" && actividad.actividadReferenciaId) {
    throw new ErrorDeActividad("Esta actividad ya es una variante: pedí las variantes desde el examen original.", 400);
  }
  const consigna = (actividad.contenido || actividad.descripcion || "").trim();
  if (!consigna) {
    const accion = para === "variar" ? "generar variantes" : "revisarla";
    throw new ErrorDeActividad(`Cargá primero la consigna (en "Editar" → Consignas o contenido) para poder ${accion}.`, 400);
  }
  const cursada = await prisma.cursadas.findUnique({
    where: { id: Number(actividad.cursadaId) },
    select: { materias: { select: { nombre: true } }, aulas: { select: { nombre: true, nivel: true } } },
  });
  return { actividad, consigna, cursada };
}

/** POST /docente/actividades/:id/variantes → { variantes: [{ titulo, consigna }], proveedor } (NO se guarda nada) */
export async function generarVariantes(usuarioId, actividadId, { cantidad, indicaciones }) {
  const { actividad, consigna, cursada } = await evaluacionConContexto(usuarioId, actividadId, "variar");
  controlarLimite(usuarioId);

  const pedido = [
    `Materia: ${cursada.materias.nombre}.`,
    `Curso: ${cursada.aulas.nombre}${cursada.aulas.nivel ? ` (nivel ${cursada.aulas.nivel})` : ""}.`,
    `Tipo: ${NOMBRE_TIPO[actividad.tipo]}.`,
    `Título: ${actividad.titulo}.`,
    "Consigna original:",
    '"""',
    consigna,
    '"""',
    indicaciones ? `Indicaciones del docente para las variantes: ${indicaciones}` : "",
    `Generá exactamente ${cantidad} ${cantidad === 1 ? "variante" : "variantes"}.`,
  ]
    .filter(Boolean)
    .join("\n");

  const crudo = await generarJson({
    instrucciones: INSTRUCCIONES,
    pedido,
    esquema: ESQUEMA_JSON_RESPUESTA,
    simulado: () => ({
      variantes: Array.from({ length: cantidad }, (_, i) => ({
        titulo: `${actividad.titulo} — Variante ${i + 1}`,
        consigna: `[Variante de prueba: el servidor está en modo simulado, sin IA real]\n\n${consigna}`,
      })),
    }),
  });

  const resultado = esquemaRespuestaIA.safeParse(crudo);
  if (!resultado.success) throw new ErrorDeIA("La IA devolvió una respuesta incompleta. Probá de nuevo.", 502);

  return { proveedor: nombreDelProveedor(), variantes: resultado.data.variantes.slice(0, cantidad) };
}

/** POST /docente/actividades/:id/variantes/aceptar → guarda la variante aprobada como actividad vinculada. */
export async function aceptarVariante(usuarioId, actividadId, { titulo, consigna }) {
  const { actividad } = await evaluacionConContexto(usuarioId, actividadId, "variar");
  return crearActividad(usuarioId, Number(actividad.cursadaId), {
    tipo: actividad.tipo,
    titulo,
    descripcion: actividad.descripcion ?? null,
    contenido: consigna,
    fecha: actividad.fecha ? fechaATexto(new Date(actividad.fecha)) : null,
    orden: null,
    duracion_clases: null,
    generado_por_ia: true,
    actividad_referencia_id: Number(actividad.id),
  });
}

/** GET /docente/variantes/estado → si hay IA configurada (la pantalla lo muestra antes de pedir). */
export const estadoIA = () => ({ disponible: iaDisponible(), proveedor: nombreDelProveedor() });

// -----------------------------------------------------------------------------
// REVISAR Y ACTUALIZAR UNA CONSIGNA
// -----------------------------------------------------------------------------

const INSTRUCCIONES_REVISION = [
  "Sos un asistente para docentes de escuelas de Argentina.",
  "Revisás la consigna de un examen o trabajo práctico antes de que el docente la entregue.",
  "Controlá cinco cosas y usá esa palabra como tipo de cada observación:",
  "error (errores de contenido o de cálculo, datos que faltan o se contradicen, ejercicios imposibles de resolver),",
  "claridad (enunciados ambiguos o confusos),",
  "dificultad (si no es adecuada para el curso y el nivel indicados),",
  "actualizacion (datos, fechas, precios, ejemplos o referencias que quedaron viejos respecto de la fecha de hoy),",
  "formato (numeración, incisos, puntajes, ortografía).",
  "Cada observación es breve, concreta y dice en qué punto o inciso está el problema. No inventes problemas: si la consigna está bien, devolvé la lista vacía.",
  "Devolvé también la consigna actualizada: la misma consigna con esas correcciones aplicadas, evaluando lo mismo, con el mismo formato y una extensión parecida. Si no hay nada que corregir, devolvela igual a la original.",
  "No agregues respuestas ni soluciones, salvo que la consigna original las incluya.",
  "Si el docente da indicaciones (por ejemplo, actualizar los datos o adaptarla a otro curso), aplicalas en la consigna actualizada.",
  "Escribí en castellano (Argentina). Respondé solamente con el JSON pedido.",
].join(" ");

/** Para comparar sin que importen espacios ni saltos de línea de más. */
const normalizar = (texto) => texto.replace(/\s+/g, " ").trim();

/**
 * POST /docente/actividades/:id/revision → la revisión de la IA (NO se guarda nada):
 * { proveedor, resumen, observaciones: [{ tipo, texto }], consignaOriginal, consignaActualizada, sinCambios }
 */
export async function revisarConsigna(usuarioId, actividadId, { indicaciones }) {
  const { actividad, consigna, cursada } = await evaluacionConContexto(usuarioId, actividadId, "revisar");
  controlarLimite(usuarioId);

  const pedido = [
    `Fecha de hoy: ${hoyArgentina()}.`,
    `Materia: ${cursada.materias.nombre}.`,
    `Curso: ${cursada.aulas.nombre}${cursada.aulas.nivel ? ` (nivel ${cursada.aulas.nivel})` : ""}.`,
    `Tipo: ${NOMBRE_TIPO[actividad.tipo]}.`,
    `Título: ${actividad.titulo}.`,
    "Consigna a revisar:",
    '"""',
    consigna,
    '"""',
    indicaciones ? `Indicaciones del docente: ${indicaciones}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const crudo = await generarJson({
    instrucciones: INSTRUCCIONES_REVISION,
    pedido,
    esquema: ESQUEMA_JSON_REVISION,
    temperatura: 0.3,
    simulado: () => ({
      resumen: "[Revisión de prueba: el servidor está en modo simulado, sin IA real]",
      observaciones: [{ tipo: "claridad", texto: "Ejemplo de observación: así se ve lo que encuentra la IA." }],
      consignaActualizada: `[Versión de prueba]\n${consigna}`,
    }),
  });

  const resultado = esquemaRespuestaRevision.safeParse(crudo);
  if (!resultado.success) throw new ErrorDeIA("La IA devolvió una respuesta incompleta. Probá de nuevo.", 502);

  const { resumen, observaciones, consignaActualizada } = resultado.data;
  return {
    proveedor: nombreDelProveedor(),
    resumen,
    observaciones,
    consignaOriginal: consigna,
    consignaActualizada,
    sinCambios: normalizar(consignaActualizada) === normalizar(consigna),
  };
}

/**
 * POST /docente/actividades/:id/revision/aplicar → reemplaza la consigna por la
 * versión que el docente revisó y aprobó (pudo editarla). Solo toca `contenido`.
 */
export async function aplicarRevision(usuarioId, actividadId, { consigna }) {
  await evaluacionConContexto(usuarioId, actividadId, "revisar"); // permisos, tipo y que tenga consigna
  await prisma.$executeRaw`UPDATE actividades SET contenido = ${consigna} WHERE id = ${actividadId}`;
  return obtenerActividad(usuarioId, actividadId);
}
