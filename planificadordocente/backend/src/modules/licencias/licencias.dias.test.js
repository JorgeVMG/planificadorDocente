/**
 * TESTS DEL NÚCLEO DE LICENCIAS (sin base de datos)
 * -----------------------------------------------------------------------------
 *   cd backend
 *   node --test src/modules/licencias/licencias.dias.test.js
 *
 * Calendario de referencia (2026): 23/11 lunes (feriado trasladado), 26/11
 * jueves, 27/11 viernes, 28/11 sábado, 30/11 lunes, 07/12 lunes (no laborable).
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  feriadosNacionales,
  diasDeClase,
  proximoDiaDeClase,
  debeSuspenderse,
  rangoLegible,
  textoAviso,
  HORA_SUSPENSION_AUTOMATICA,
} from "./licencias.dias.js";

const sinFeriados = new Set();

test("diasDeClase: solo los días de la semana en que el curso tiene clase", () => {
  const base = { desde: "2026-11-26", hasta: "2026-11-28", anioLectivo: 2026, feriados: sinFeriados };
  assert.deepEqual(diasDeClase({ ...base, diasSemana: ["jueves", "viernes"] }), ["2026-11-26", "2026-11-27"]);
  assert.deepEqual(diasDeClase({ ...base, diasSemana: ["miercoles"] }), []);
});

test("diasDeClase: un feriado nacional en día de clase no cuenta", () => {
  const feriados = feriadosNacionales("2026-11-23", "2026-11-27");
  assert.ok(feriados.has("2026-11-23"));
  const dias = diasDeClase({ desde: "2026-11-23", hasta: "2026-11-27", diasSemana: ["lunes", "miercoles"], anioLectivo: 2026, feriados });
  assert.deepEqual(dias, ["2026-11-25"]);
});

test("feriadosNacionales: expande los feriados de varios días (Carnaval)", () => {
  const feriados = feriadosNacionales("2026-02-01", "2026-02-28");
  assert.ok(feriados.has("2026-02-16"));
  assert.ok(feriados.has("2026-02-17"));
});

test("diasDeClase: no pasa del año lectivo del curso", () => {
  const dias = diasDeClase({
    desde: "2026-11-30",
    hasta: "2027-03-10",
    diasSemana: ["lunes"],
    anioLectivo: 2026,
    feriados: feriadosNacionales("2026-11-30", "2027-03-10"),
  });
  assert.deepEqual(dias, ["2026-11-30", "2026-12-14", "2026-12-21", "2026-12-28"]);
});

test("diasDeClase: sin año lectivo no recorta", () => {
  const dias = diasDeClase({ desde: "2026-12-28", hasta: "2027-01-04", diasSemana: ["lunes"], anioLectivo: null, feriados: sinFeriados });
  assert.deepEqual(dias, ["2026-12-28", "2027-01-04"]);
});

test("proximoDiaDeClase: el primero que es hoy o después", () => {
  const dias = ["2026-11-20", "2026-11-26", "2026-11-27"];
  assert.equal(proximoDiaDeClase(dias, "2026-11-21"), "2026-11-26");
  assert.equal(proximoDiaDeClase(dias, "2026-11-26"), "2026-11-26");
  assert.equal(proximoDiaDeClase(dias, "2026-11-28"), null);
});

test("debeSuspenderse: recién a las 7:00 (hora argentina) del día de la clase", () => {
  assert.equal(HORA_SUSPENSION_AUTOMATICA, 7);
  const dias = ["2026-11-26"];
  assert.equal(debeSuspenderse({ dias, ahora: new Date("2026-11-26T09:59:00Z") }), false); // 06:59 AR
  assert.equal(debeSuspenderse({ dias, ahora: new Date("2026-11-26T10:00:00Z") }), true); // 07:00 AR
});

test("debeSuspenderse: no si la próxima clase es otro día o ya pasaron todas", () => {
  const ahora = new Date("2026-11-26T10:00:00Z");
  assert.equal(debeSuspenderse({ dias: ["2026-11-27"], ahora }), false);
  assert.equal(debeSuspenderse({ dias: ["2026-11-20"], ahora }), false);
  assert.equal(debeSuspenderse({ dias: [], ahora }), false);
});

test("rangoLegible: un día o un rango", () => {
  assert.equal(rangoLegible("2026-11-26", "2026-11-26"), "el jueves 26/11");
  assert.equal(rangoLegible("2026-11-26", "2026-11-28"), "del 26/11 al 28/11");
});

test("textoAviso: clase suspendida", () => {
  const { titulo, contenido } = textoAviso({ materia: "Matemática", aula: "2° B", desde: "2026-11-26", hasta: "2026-11-28", resolucion: "suspendida" });
  assert.equal(titulo, "Sin clase de Matemática del 26/11 al 28/11");
  assert.match(contenido, /2° B/);
});

test("textoAviso: con suplente", () => {
  const { titulo } = textoAviso({ materia: "Matemática", aula: "2° B", desde: "2026-11-26", hasta: "2026-11-26", resolucion: "suplente", suplente: "Laura Pérez" });
  assert.equal(titulo, "Matemática el jueves 26/11: la dicta Laura Pérez (suplente)");
});

test("textoAviso: nunca incluye el motivo aunque venga en los datos", () => {
  const { titulo, contenido } = textoAviso({
    materia: "Física",
    aula: "4° A",
    desde: "2026-11-26",
    hasta: "2026-11-27",
    resolucion: "suspendida",
    motivo: "turno_medico",
    detalle: "control cardiológico",
  });
  assert.doesNotMatch(titulo + contenido, /turno|médico|cardiol/i);
});

test("rangoDelAviso: nunca anuncia días que ya pasaron", async () => {
  const { rangoDelAviso } = await import("./licencias.dias.js");
  assert.deepEqual(rangoDelAviso({ desde: "2026-11-10", hasta: "2026-11-28", hoy: "2026-11-25" }), { desde: "2026-11-25", hasta: "2026-11-28" });
  assert.deepEqual(rangoDelAviso({ desde: "2026-11-26", hasta: "2026-11-28", hoy: "2026-11-25" }), { desde: "2026-11-26", hasta: "2026-11-28" });
  assert.equal(rangoDelAviso({ desde: "2026-11-10", hasta: "2026-11-12", hoy: "2026-11-25" }), null);
});
