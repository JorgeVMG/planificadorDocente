/**
 * TESTS DEL SERVICIO DE LICENCIAS DEL DOCENTE CONTRA LA BASE (XAMPP / MariaDB)
 * -----------------------------------------------------------------------------
 * Sin base se saltean. Usan un docente de los datos de prueba con al menos dos
 * materias en la misma institución, y fechas de 2030 para no chocar con nada.
 * Cada test borra lo que creó.
 */

import "dotenv/config";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { prisma as cliente } from "../src/config/prisma.js";
import { solicitarLicencia, cancelarLicencia, listarLicenciasDocente } from "../src/modules/licencias/licencias.docente.service.js";

let prisma = null;
let caso = null; // { usuarioId, institucionId, cursadaIds: [a, b] }
const creadas = [];

before(async () => {
  try {
    await cliente.$connect();
    const cursadas = await cliente.cursadas.findMany({
      where: { profesor_id: { not: null } },
      select: { id: true, institucion_id: true, profesor_id: true },
    });
    const porDocente = new Map();
    for (const c of cursadas) {
      const clave = `${c.profesor_id}-${c.institucion_id}`;
      porDocente.set(clave, [...(porDocente.get(clave) ?? []), c]);
    }
    const par = [...porDocente.values()].find((lista) => lista.length >= 2);
    if (!par) return;
    const profesor = await cliente.profesores.findUnique({ where: { id: par[0].profesor_id }, select: { usuario_id: true } });
    caso = { usuarioId: profesor.usuario_id, institucionId: par[0].institucion_id, cursadaIds: [par[0].id, par[1].id] };
    prisma = cliente;
  } catch {
    prisma = null;
  }
});

after(async () => {
  if (!prisma) return;
  await prisma.licencias.deleteMany({ where: { id: { in: creadas } } });
  await prisma.$disconnect();
});

const solicitud = (desde, hasta) => ({
  institucionId: caso.institucionId,
  cursadaIds: caso.cursadaIds,
  fechaDesde: desde,
  fechaHasta: hasta,
  motivo: "otro",
});

test("solicitar en dos cursos crea dos cursos pendientes y no publica nada", async (t) => {
  if (!prisma || !caso) return t.skip("sin base de datos de desarrollo");
  const antes = await prisma.publicaciones.count();
  const licencia = await solicitarLicencia(caso.usuarioId, solicitud("2030-03-04", "2030-03-06"));
  creadas.push(licencia.id);
  assert.equal(licencia.cursos.length, 2);
  assert.ok(licencia.cursos.every((c) => c.resolucion === "pendiente"));
  assert.equal(licencia.justificacion, "pendiente");
  assert.equal(await prisma.publicaciones.count(), antes);
  const { licencias, anios } = await listarLicenciasDocente(caso.usuarioId, { anio: 2030 });
  assert.ok(licencias.some((l) => l.id === licencia.id));
  assert.ok(anios.includes(2030));
});

test("una licencia que se solapa en el mismo curso → 409", async (t) => {
  if (!prisma || !caso) return t.skip("sin base de datos de desarrollo");
  const primera = await solicitarLicencia(caso.usuarioId, solicitud("2030-04-01", "2030-04-03"));
  creadas.push(primera.id);
  await assert.rejects(solicitarLicencia(caso.usuarioId, solicitud("2030-04-03", "2030-04-05")), { status: 409 });
});

test("no se cancela si la institución ya resolvió un curso", async (t) => {
  if (!prisma || !caso) return t.skip("sin base de datos de desarrollo");
  const licencia = await solicitarLicencia(caso.usuarioId, solicitud("2030-05-04", "2030-05-04"));
  creadas.push(licencia.id);
  await prisma.licencia_curso.update({ where: { id: licencia.cursos[0].id }, data: { resolucion: "suspendida" } });
  await assert.rejects(cancelarLicencia(caso.usuarioId, licencia.id), { status: 409 });
});

test("si solo hubo suspensión automática se puede cancelar y se borran los avisos", async (t) => {
  if (!prisma || !caso) return t.skip("sin base de datos de desarrollo");
  const licencia = await solicitarLicencia(caso.usuarioId, solicitud("2030-06-03", "2030-06-03"));
  creadas.push(licencia.id);
  const cursada = await prisma.cursadas.findUnique({ where: { id: caso.cursadaIds[0] }, select: { aula_id: true, institucion_id: true } });
  const institucion = await prisma.instituciones.findUnique({ where: { id: cursada.institucion_id }, select: { usuario_id: true } });
  const aviso = await prisma.publicaciones.create({
    data: {
      tipo: "aviso",
      autor_usuario_id: institucion.usuario_id,
      institucion_id: cursada.institucion_id,
      titulo: "TEST aviso automático",
      contenido: "TEST",
      publicacion_aula: { create: [{ aula_id: cursada.aula_id }] },
    },
    select: { id: true },
  });
  await prisma.licencia_curso.update({
    where: { id: licencia.cursos[0].id },
    data: { resolucion: "suspendida", automatica: true, publicacion_id: aviso.id },
  });
  await cancelarLicencia(caso.usuarioId, licencia.id);
  assert.equal(await prisma.licencias.count({ where: { id: licencia.id } }), 0);
  assert.equal(await prisma.publicaciones.count({ where: { id: aviso.id } }), 0);
});
