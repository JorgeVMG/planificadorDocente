/**
 * TESTS DE LOS ESQUEMAS DE LICENCIAS (sin base de datos)
 *   cd backend
 *   node --test src/modules/licencias/licencias.schemas.test.js
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MOTIVOS,
  esquemaSolicitud,
  esquemaFiltroDocente,
  esquemaFiltroInstitucion,
  esquemaResolverCurso,
  esquemaJustificar,
} from "./licencias.schemas.js";
import { hoyArgentina, textoAFecha, fechaATexto } from "../../utils/fechas.js";

const sumarDias = (texto, dias) => {
  const fecha = textoAFecha(texto);
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fechaATexto(fecha);
};
const hoy = hoyArgentina();
const valida = { institucionId: 3, cursadaIds: [10, 11], fechaDesde: hoy, fechaHasta: sumarDias(hoy, 2), motivo: "turno_medico" };
const campos = (resultado) => resultado.error.issues.map((i) => i.path.join("."));

test("MOTIVOS: los 8 del ENUM, con maternidad", () => {
  assert.deepEqual(MOTIVOS, ["enfermedad", "turno_medico", "tramite", "capacitacion", "paro", "personal", "maternidad", "otro"]);
  assert.equal(esquemaSolicitud.safeParse({ ...valida, motivo: "maternidad" }).success, true);
});

test("una solicitud válida pasa y el detalle vacío queda undefined", () => {
  const r = esquemaSolicitud.safeParse({ ...valida, detalle: "  " });
  assert.equal(r.success, true);
  assert.equal(r.data.detalle, undefined);
});

test("hasta anterior a desde → error en fechaHasta", () => {
  const r = esquemaSolicitud.safeParse({ ...valida, fechaHasta: sumarDias(hoy, -1) });
  assert.equal(r.success, false);
  assert.ok(campos(r).includes("fechaHasta"));
});

test("desde más de 30 días atrás → error en fechaDesde; 30 días justos pasa", () => {
  const r = esquemaSolicitud.safeParse({ ...valida, fechaDesde: sumarDias(hoy, -31) });
  assert.equal(r.success, false);
  assert.ok(campos(r).includes("fechaDesde"));
  assert.equal(esquemaSolicitud.safeParse({ ...valida, fechaDesde: sumarDias(hoy, -30) }).success, true);
});

test("cursos vacíos o repetidos → error en cursadaIds", () => {
  assert.ok(campos(esquemaSolicitud.safeParse({ ...valida, cursadaIds: [] })).includes("cursadaIds"));
  assert.ok(campos(esquemaSolicitud.safeParse({ ...valida, cursadaIds: [10, 10] })).includes("cursadaIds"));
});

test("filtro del docente: año y institución opcionales; año inválido falla", () => {
  assert.deepEqual(esquemaFiltroDocente.parse({}), {});
  assert.deepEqual(esquemaFiltroDocente.parse({ anio: "2025", institucionId: "4" }), { anio: 2025, institucionId: 4 });
  assert.equal(esquemaFiltroDocente.safeParse({ anio: "abc" }).success, false);
});

test("filtro de la institución: estado por defecto 'por_resolver'; otro valor falla", () => {
  assert.deepEqual(esquemaFiltroInstitucion.parse({}), { estado: "por_resolver" });
  assert.deepEqual(esquemaFiltroInstitucion.parse({ anio: "2026", estado: "resueltas" }), { anio: 2026, estado: "resueltas" });
  assert.equal(esquemaFiltroInstitucion.safeParse({ estado: "todas" }).success, false);
});

test("resolver curso: suplente pide exactamente uno de los dos (plataforma o nombre)", () => {
  assert.equal(esquemaResolverCurso.safeParse({ resolucion: "suspendida" }).success, true);
  assert.equal(esquemaResolverCurso.safeParse({ resolucion: "suplente", suplenteProfesorId: 7 }).success, true);
  assert.equal(esquemaResolverCurso.safeParse({ resolucion: "suplente", suplenteNombre: "Laura Pérez" }).success, true);
  const ninguno = esquemaResolverCurso.safeParse({ resolucion: "suplente", suplenteNombre: "  " });
  assert.ok(campos(ninguno).includes("suplenteNombre"));
  const ambos = esquemaResolverCurso.safeParse({ resolucion: "suplente", suplenteProfesorId: 7, suplenteNombre: "Laura" });
  assert.equal(ambos.success, false);
  assert.equal(esquemaResolverCurso.safeParse({ resolucion: "pendiente" }).success, false);
});

test("justificar: solo justificada o injustificada, observación opcional hasta 255", () => {
  assert.equal(esquemaJustificar.safeParse({ justificacion: "justificada" }).success, true);
  assert.equal(esquemaJustificar.safeParse({ justificacion: "pendiente" }).success, false);
  assert.equal(esquemaJustificar.safeParse({ justificacion: "injustificada", observacion: "x".repeat(256) }).success, false);
});
