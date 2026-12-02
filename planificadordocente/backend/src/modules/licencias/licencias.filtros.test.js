/**
 * TESTS DEL FILTRO DEL LISTADO DE LA INSTITUCIÓN (sin base de datos)
 *   node --test src/modules/licencias/licencias.filtros.test.js
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { filtroListadoInstitucion } from "./licencias.institucion.service.js";
import { textoAFecha } from "../../utils/fechas.js";

test("'Para resolver' muestra todo lo pendiente, aunque haya empezado otro año", () => {
  const where = filtroListadoInstitucion(4, { anio: 2027, estado: "por_resolver" });
  assert.equal(where.institucion_id, 4);
  assert.equal(where.fecha_desde, undefined);
  assert.ok(where.OR);
});

test("'Resueltas' se filtra por el año de inicio", () => {
  const where = filtroListadoInstitucion(4, { anio: 2026, estado: "resueltas" });
  assert.deepEqual(where.fecha_desde, { gte: textoAFecha("2026-01-01"), lte: textoAFecha("2026-12-31") });
  assert.ok(where.NOT);
});
