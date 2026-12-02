/**
 * NÚCLEO DE LICENCIAS — funciones puras, sin base de datos
 * -----------------------------------------------------------------------------
 * Diseño: docs/superpowers/specs/2026-11-20-licencias-design.md
 *
 * Una licencia va de una fecha a otra, pero lo que importa en cada curso son
 * los DÍAS EN QUE TIENE CLASE dentro de ese rango (según sus horarios), sin
 * feriados nacionales y sin pasarse de su año lectivo. Eso lo calcula
 * diasDeClase y lo usan: la tira de días de las pantallas, la agenda, el
 * calendario de la institución, el mural y la pasada automática.
 *
 * Tests: licencias.dias.test.js → node --test src/modules/licencias/licencias.dias.test.js
 */

import { FERIADOS } from "../../utils/feriados.js";
import { textoAFecha, fechaATexto, diaEnArgentina, horaEnArgentina } from "../../utils/fechas.js";

/** A partir de esta hora (Argentina) del día de la clase se suspende sola si nadie la resolvió. */
export const HORA_SUSPENSION_AUTOMATICA = 7;

// getUTCDay() → nombre del ENUM horarios.dia_semana (el domingo no tiene clases).
const DIA_SEMANA = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
const DIA_LEGIBLE = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

const sumarUnDia = (texto) => {
  const fecha = textoAFecha(texto);
  fecha.setUTCDate(fecha.getUTCDate() + 1);
  return fechaATexto(fecha);
};

/** Cada "AAAA-MM-DD" de desde a hasta (inclusive). */
function cadaDia(desde, hasta) {
  const dias = [];
  for (let dia = desde; dia <= hasta; dia = sumarUnDia(dia)) dias.push(dia);
  return dias;
}

/** Los feriados nacionales (utils/feriados.js) que caen entre desde y hasta. */
export function feriadosNacionales(desde, hasta) {
  const resultado = new Set();
  const anioDesde = Number(desde.slice(0, 4));
  const anioHasta = Number(hasta.slice(0, 4));
  for (let anio = anioDesde; anio <= anioHasta; anio++) {
    for (const feriado of FERIADOS[anio] ?? []) {
      for (const dia of cadaDia(feriado.fecha, feriado.hasta ?? feriado.fecha)) {
        if (dia >= desde && dia <= hasta) resultado.add(dia);
      }
    }
  }
  return resultado;
}

/**
 * Días de clase de un curso dentro de la licencia.
 *   diasSemana   ['lunes', 'jueves', ...] — de los horarios de la cursada
 *   anioLectivo  aulas.anio_lectivo: no se cuentan días de otro año (null = sin recorte)
 *   feriados     Set de "AAAA-MM-DD" que no cuentan
 */
export function diasDeClase({ desde, hasta, diasSemana, anioLectivo, feriados }) {
  const semana = new Set(diasSemana);
  let inicio = desde;
  let fin = hasta;
  if (anioLectivo) {
    inicio = desde > `${anioLectivo}-01-01` ? desde : `${anioLectivo}-01-01`;
    fin = hasta < `${anioLectivo}-12-31` ? hasta : `${anioLectivo}-12-31`;
  }
  if (inicio > fin) return [];
  return cadaDia(inicio, fin).filter(
    (dia) => semana.has(DIA_SEMANA[textoAFecha(dia).getUTCDay()]) && !feriados.has(dia)
  );
}

/** El primer día de clase que es hoy o posterior (o null si ya pasaron todos). */
export function proximoDiaDeClase(dias, hoy) {
  return dias.find((dia) => dia >= hoy) ?? null;
}

/** ¿La pasada automática tiene que suspender este curso ahora? */
export function debeSuspenderse({ dias, ahora }) {
  const hoy = diaEnArgentina(ahora);
  if (proximoDiaDeClase(dias, hoy) !== hoy) return false;
  const hora = Number(horaEnArgentina(ahora).slice(0, 2));
  return hora >= HORA_SUSPENSION_AUTOMATICA;
}

/**
 * Qué parte de la licencia anuncia el aviso del mural: desde HOY (nunca días
 * que ya pasaron) hasta el final. null si ya terminó: no hay nada que avisar.
 */
export function rangoDelAviso({ desde, hasta, hoy }) {
  const inicio = desde > hoy ? desde : hoy;
  return inicio > hasta ? null : { desde: inicio, hasta };
}

const diaMes = (texto) => `${texto.slice(8, 10)}/${texto.slice(5, 7)}`;

/** "el jueves 26/11" (un día) o "del 26/11 al 28/11" (rango). */
export function rangoLegible(desde, hasta) {
  if (desde === hasta) return `el ${DIA_LEGIBLE[textoAFecha(desde).getUTCDay()]} ${diaMes(desde)}`;
  return `del ${diaMes(desde)} al ${diaMes(hasta)}`;
}

/**
 * Título y texto del aviso del mural de un curso. Recibe solo lo que se puede
 * publicar: nunca el motivo ni el detalle de la licencia.
 */
export function textoAviso({ materia, aula, desde, hasta, resolucion, suplente }) {
  const cuando = rangoLegible(desde, hasta);
  if (resolucion === "suplente") {
    return {
      titulo: `${materia} ${cuando}: la dicta ${suplente} (suplente)`,
      contenido: `Las clases de ${materia} (${aula}) ${cuando} las dicta ${suplente}, como suplente.`,
    };
  }
  return {
    titulo: `Sin clase de ${materia} ${cuando}`,
    contenido: `No hay clase de ${materia} (${aula}) ${cuando}. Los contenidos se retoman cuando vuelva el docente.`,
  };
}
