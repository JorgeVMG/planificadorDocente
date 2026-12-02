/**
 * PRUEBAS de postulaciones.js (sin base de datos)
 * Correr, parado en backend/:  npm test
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { situacionTitular, situacionSuplente, filaDeTipo, cumpleFiltros } from "./postulaciones.js";

const YO = 7;
const OTRO = 9;
const libre = { profesor_id: null, profesor_suplente_id: null };
const conTitular = { profesor_id: OTRO, profesor_suplente_id: null };
const fila = (estado, origen = "docente") => ({ id: 1, estado, origen });

// --- Titular -----------------------------------------------------------------

test("titular: la materia ya es suya", () => {
  assert.equal(situacionTitular({ profesor_id: YO }, YO, null), "asignada");
});

test("titular: materia libre sin pedido → disponible", () => {
  assert.equal(situacionTitular(libre, YO, null), "disponible");
});

test("titular: materia libre con su pedido pendiente → pendiente", () => {
  assert.equal(situacionTitular(libre, YO, fila("pendiente")), "pendiente");
});

test("titular: materia libre y la institución lo invitó → invitado", () => {
  assert.equal(situacionTitular(libre, YO, fila("pendiente", "institucion")), "invitado");
});

test("titular: materia libre y le rechazaron SU pedido → rechazada", () => {
  assert.equal(situacionTitular(libre, YO, fila("rechazada")), "rechazada");
});

test("titular: si él rechazó una invitación, puede pedirla como cualquiera", () => {
  assert.equal(situacionTitular(libre, YO, fila("rechazada", "institucion")), "disponible");
});

test("titular: materia con docente y sin pedido → ocupada (se puede anotar a futuro)", () => {
  assert.equal(situacionTitular(conTitular, YO, null), "ocupada");
});

test("titular: materia con docente y su pedido pendiente → en_espera", () => {
  assert.equal(situacionTitular(conTitular, YO, fila("pendiente")), "en_espera");
});

test("titular: materia con docente y un pedido viejo rechazado → ocupada (puede volver a anotarse)", () => {
  assert.equal(situacionTitular(conTitular, YO, fila("rechazada")), "ocupada");
});

// --- Suplente ----------------------------------------------------------------

test("suplente: el titular no puede ser suplente de su propia materia", () => {
  assert.equal(situacionSuplente({ profesor_id: YO, profesor_suplente_id: null }, YO, null), "no_aplica");
});

test("suplente: una materia libre no necesita suplente", () => {
  assert.equal(situacionSuplente(libre, YO, null), "no_aplica");
});

test("suplente: ya es el suplente fijo", () => {
  assert.equal(situacionSuplente({ profesor_id: OTRO, profesor_suplente_id: YO }, YO, null), "fijo");
});

test("suplente: materia con titular y sin pedido → disponible", () => {
  assert.equal(situacionSuplente(conTitular, YO, null), "disponible");
});

test("suplente: pedido pendiente", () => {
  assert.equal(situacionSuplente(conTitular, YO, fila("pendiente")), "pendiente");
});

test("suplente: aceptado pero la materia ya tenía suplente fijo → aceptado", () => {
  const cursada = { profesor_id: OTRO, profesor_suplente_id: 99 };
  assert.equal(situacionSuplente(cursada, YO, fila("aceptada")), "aceptado");
});

test("suplente: rechazado → rechazada (puede volver a ofrecerse)", () => {
  assert.equal(situacionSuplente(conTitular, YO, fila("rechazada")), "rechazada");
});

// --- filaDeTipo --------------------------------------------------------------

test("filaDeTipo: elige la fila del tipo pedido; las viejas sin tipo cuentan como titular", () => {
  const filas = [
    { id: 1, estado: "pendiente", origen: "docente", tipo: "suplente" },
    { id: 2, estado: "rechazada", origen: "docente" },
  ];
  assert.equal(filaDeTipo(filas, "suplente").id, 1);
  assert.equal(filaDeTipo(filas, "titular").id, 2);
  assert.equal(filaDeTipo([], "titular"), null);
});

// --- cumpleFiltros -----------------------------------------------------------

test("cumpleFiltros: sin filtros pasan todas", () => {
  assert.equal(cumpleFiltros({ nivel: "primario", materiasLibres: 0 }, {}), true);
});

test("cumpleFiltros: por nivel", () => {
  const i = { nivel: "tecnico", materiasLibres: 2 };
  assert.equal(cumpleFiltros(i, { nivel: "tecnico" }), true);
  assert.equal(cumpleFiltros(i, { nivel: "primario" }), false);
});

test("cumpleFiltros: solo con materias libres", () => {
  assert.equal(cumpleFiltros({ nivel: null, materiasLibres: 0 }, { libres: true }), false);
  assert.equal(cumpleFiltros({ nivel: null, materiasLibres: 1 }, { libres: true }), true);
});
