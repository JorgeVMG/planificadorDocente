/**
 * LICENCIAS → DÍAS (para agenda, calendario de la institución y mural)
 * -----------------------------------------------------------------------------
 * Esas pantallas trabajan día por día (como cuando leían ausencias_docente).
 * expandirADias convierte licencias (filas con SELECCION_LICENCIA) en una fila
 * por curso y por día de clase dentro del rango pedido. Sin motivo ni detalle:
 * lo que sale de acá puede llegar al mural.
 *
 * Tests: licencias.expandir.test.js
 */

import { fechaATexto } from "../../utils/fechas.js";
import { feriadosNacionales } from "./licencias.dias.js";
import { diasDelCurso, nombreDelSuplente } from "./licencias.forma.js";

export function expandirADias(licencias, { desde, hasta, soloResueltas = false }) {
  const dias = [];
  for (const licencia of licencias) {
    const inicio = fechaATexto(licencia.fecha_desde);
    const fin = fechaATexto(licencia.fecha_hasta);
    const feriados = feriadosNacionales(inicio, fin);
    for (const curso of licencia.licencia_curso) {
      if (soloResueltas && curso.resolucion === "pendiente") continue;
      for (const fecha of diasDelCurso(curso, inicio, fin, feriados)) {
        if (fecha < desde || fecha > hasta) continue;
        dias.push({
          id: `${curso.id}-${fecha}`,
          licenciaId: licencia.id,
          fecha,
          cursadaId: curso.cursada_id,
          aulaId: curso.cursadas.aula_id,
          materia: curso.cursadas.materias.nombre,
          curso: curso.cursadas.aulas.nombre,
          institucion: licencia.instituciones.nombre,
          docente: `${licencia.profesores.nombre} ${licencia.profesores.apellido}`,
          resolucion: curso.resolucion,
          suplente: nombreDelSuplente(curso),
        });
      }
    }
  }
  return dias.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));
}
