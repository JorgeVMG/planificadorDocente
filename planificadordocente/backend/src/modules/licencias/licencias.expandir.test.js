/**
 * TESTS DE expandirADias (sin base de datos)
 *   node --test src/modules/licencias/licencias.expandir.test.js
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { expandirADias } from "./licencias.expandir.js";
import { textoAFecha } from "../../utils/fechas.js";

// Fila con la forma de SELECCION_LICENCIA (licencias.forma.js).
const curso = (id, resolucion, extra = {}) => ({
  id,
  cursada_id: id * 10,
  resolucion,
  suplente_profesor_id: null,
  suplente_nombre: null,
  automatica: false,
  publicacion_id: null,
  profesores: null,
  cursadas: {
    aula_id: id * 100,
    profesor_suplente_id: null,
    materias: { nombre: `Materia ${id}` },
    aulas: { nombre: `${id}° A`, anio_lectivo: 2026 },
    horarios: [{ dia_semana: "jueves" }, { dia_semana: "viernes" }],
  },
  ...extra,
});
const licencia = {
  id: 7,
  profesor_id: 3,
  institucion_id: 2,
  fecha_desde: textoAFecha("2026-11-26"),
  fecha_hasta: textoAFecha("2026-12-04"),
  instituciones: { nombre: "EES N° 3" },
  profesores: { nombre: "Ana", apellido: "Gómez" },
  licencia_curso: [curso(1, "suspendida"), curso(2, "pendiente"), curso(3, "suplente", { suplente_nombre: "Laura Pérez" })],
};

test("expande cada curso a sus días de clase dentro del rango pedido", () => {
  const dias = expandirADias([licencia], { desde: "2026-11-27", hasta: "2026-12-03", soloResueltas: false });
  const delCurso1 = dias.filter((d) => d.cursadaId === 10).map((d) => d.fecha);
  assert.deepEqual(delCurso1, ["2026-11-27", "2026-12-03"]); // jue 26 y vie 4 quedan fuera del rango
});

test("soloResueltas descarta los cursos pendientes", () => {
  const dias = expandirADias([licencia], { desde: "2026-11-26", hasta: "2026-12-04", soloResueltas: true });
  assert.ok(dias.every((d) => d.resolucion !== "pendiente"));
  assert.ok(dias.some((d) => d.resolucion === "suplente" && d.suplente === "Laura Pérez"));
});

test("id estable por curso y día, con los datos que muestran agenda, calendario y mural", () => {
  const [primero] = expandirADias([licencia], { desde: "2026-11-26", hasta: "2026-11-26", soloResueltas: false });
  assert.deepEqual(primero, {
    id: "1-2026-11-26",
    licenciaId: 7,
    fecha: "2026-11-26",
    cursadaId: 10,
    aulaId: 100,
    materia: "Materia 1",
    curso: "1° A",
    institucion: "EES N° 3",
    docente: "Ana Gómez",
    resolucion: "suspendida",
    suplente: null,
  });
});
