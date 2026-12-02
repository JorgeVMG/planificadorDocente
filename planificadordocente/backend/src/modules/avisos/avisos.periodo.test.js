/**
 * TESTS DEL CÁLCULO DE PERÍODO DE AVISOS (sin base de datos)
 * -----------------------------------------------------------------------------
 * Se corren con el runner que trae Node, sin instalar nada:
 *   cd backend
 *   node --test src/modules/avisos/avisos.periodo.test.js
 *
 * Lo delicado es la zona horaria: la base guarda en UTC y el mes se cuenta en
 * hora argentina (UTC-3).
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { anioMesArgentina, rangoDelMes, resolverPeriodo } from "./avisos.periodo.js";

// "Ahora" fijo para que los tests no dependan del día en que se corren: 18/11/2026 19:00 AR.
const AHORA = new Date("2026-11-18T22:00:00Z");

test("el 1° del mes a las 00:30 en Argentina ya cuenta en ese mes", () => {
  // 00:30 del 01/03 en Argentina = 03:30 UTC
  assert.deepEqual(anioMesArgentina(new Date("2026-03-01T03:30:00Z")), { anio: 2026, mes: 3 });
});

test("el 31/12 a las 22:00 en Argentina sigue siendo diciembre del año viejo", () => {
  // 22:00 del 31/12/2025 en Argentina = 01:00 UTC del 01/01/2026
  assert.deepEqual(anioMesArgentina(new Date("2026-01-01T01:00:00Z")), { anio: 2025, mes: 12 });
});

test("rangoDelMes va del 1° a las 00:00 AR hasta el 1° del mes siguiente (exclusivo)", () => {
  const { desde, hasta } = rangoDelMes(2026, 12);
  assert.equal(desde.toISOString(), "2026-12-01T03:00:00.000Z");
  assert.equal(hasta.toISOString(), "2027-01-01T03:00:00.000Z");
});

test("sin filtro: año y mes actuales, con el año actual en la lista aunque no tenga avisos", () => {
  const periodo = resolverPeriodo({}, [], AHORA);
  assert.equal(periodo.anio, 2026);
  assert.equal(periodo.mes, 11);
  assert.deepEqual(periodo.resumen.anios, [2026]);
  assert.equal(Object.keys(periodo.resumen.meses).length, 12);
  assert.equal(periodo.resumen.meses[11], 0);
});

test("cuenta los avisos por mes del año elegido y lista los años de más nuevo a más viejo", () => {
  const fechas = [
    new Date("2026-11-05T15:00:00Z"),
    new Date("2026-11-10T15:00:00Z"),
    new Date("2026-03-01T03:30:00Z"),
    new Date("2024-06-01T15:00:00Z"),
    new Date("2026-01-01T01:00:00Z"), // diciembre de 2025 en Argentina
  ];
  const periodo = resolverPeriodo({}, fechas, AHORA);
  assert.deepEqual(periodo.resumen.anios, [2026, 2025, 2024]);
  assert.equal(periodo.resumen.meses[11], 2);
  assert.equal(periodo.resumen.meses[3], 1);
  assert.equal(periodo.resumen.meses[1], 0);
});

test("año anterior sin mes: abre el último mes que tiene avisos", () => {
  const fechas = [new Date("2025-04-10T15:00:00Z"), new Date("2025-09-10T15:00:00Z")];
  const periodo = resolverPeriodo({ anio: 2025 }, fechas, AHORA);
  assert.equal(periodo.anio, 2025);
  assert.equal(periodo.mes, 9);
  assert.equal(periodo.resumen.meses[9], 1);
});

test("año anterior sin avisos: abre diciembre y el año aparece igual en la lista", () => {
  const periodo = resolverPeriodo({ anio: 2023 }, [], AHORA);
  assert.equal(periodo.mes, 12);
  assert.deepEqual(periodo.resumen.anios, [2026, 2023]);
});

test("si se pide un mes, se respeta", () => {
  const periodo = resolverPeriodo({ anio: 2026, mes: 2 }, [], AHORA);
  assert.equal(periodo.anio, 2026);
  assert.equal(periodo.mes, 2);
});
