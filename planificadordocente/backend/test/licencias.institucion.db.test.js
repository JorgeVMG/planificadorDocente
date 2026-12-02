/**
 * TESTS DEL SERVICIO DE LICENCIAS DE LA INSTITUCIÓN CONTRA LA BASE (XAMPP)
 * -----------------------------------------------------------------------------
 * Sin base se saltean. Crean una licencia de 2030 en una cursada de los datos de
 * prueba y la borran (con sus avisos) al terminar.
 */

import "dotenv/config";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { prisma as cliente } from "../src/config/prisma.js";
import { textoAFecha } from "../src/utils/fechas.js";
import { resolverCurso, justificarLicencia, listarLicenciasInstitucion } from "../src/modules/licencias/licencias.institucion.service.js";

let prisma = null;
let caso = null; // { institucion: { id, usuarioId }, otraInstitucion, licenciaId, cursoId, aulaId, suplenteAjenoId }

before(async () => {
  try {
    await cliente.$connect();
    const cursada = await cliente.cursadas.findFirst({
      where: { profesor_id: { not: null } },
      select: { id: true, aula_id: true, institucion_id: true, profesor_id: true, instituciones: { select: { usuario_id: true } } },
    });
    const otra = await cliente.instituciones.findFirst({ where: { id: { not: cursada?.institucion_id ?? 0 } }, select: { id: true, usuario_id: true } });
    const ajeno = await cliente.profesores.findFirst({
      where: { institucion_profesor: { none: { institucion_id: cursada?.institucion_id ?? 0 } } },
      select: { id: true },
    });
    if (!cursada || !otra) return;
    const licencia = await cliente.licencias.create({
      data: {
        profesor_id: cursada.profesor_id,
        institucion_id: cursada.institucion_id,
        fecha_desde: textoAFecha("2030-08-05"),
        fecha_hasta: textoAFecha("2030-08-07"),
        motivo: "turno_medico",
        detalle: "TEST detalle privado",
        licencia_curso: { create: [{ cursada_id: cursada.id }] },
      },
      select: { id: true, licencia_curso: { select: { id: true } } },
    });
    caso = {
      institucion: { id: cursada.institucion_id, usuarioId: cursada.instituciones.usuario_id },
      otraInstitucion: { id: otra.id, usuarioId: otra.usuario_id },
      licenciaId: licencia.id,
      cursoId: licencia.licencia_curso[0].id,
      aulaId: cursada.aula_id,
      suplenteAjenoId: ajeno?.id ?? null,
    };
    prisma = cliente;
  } catch {
    prisma = null;
  }
});

after(async () => {
  if (!prisma || !caso) return;
  const cursos = await prisma.licencia_curso.findMany({ where: { licencia_id: caso.licenciaId }, select: { publicacion_id: true } });
  await prisma.licencias.deleteMany({ where: { id: caso.licenciaId } });
  const avisos = cursos.map((c) => c.publicacion_id).filter(Boolean);
  if (avisos.length) await prisma.publicaciones.deleteMany({ where: { id: { in: avisos } } });
  await prisma.$disconnect();
});

const sinBase = (t) => (!prisma || !caso ? (t.skip("sin base de datos de desarrollo"), true) : false);

test("suspender un curso publica un aviso en el aula, sin el motivo", async (t) => {
  if (sinBase(t)) return;
  await resolverCurso(caso.institucion, caso.licenciaId, caso.cursoId, { resolucion: "suspendida" });
  const curso = await prisma.licencia_curso.findUnique({ where: { id: caso.cursoId }, select: { resolucion: true, automatica: true, publicacion_id: true } });
  assert.equal(curso.resolucion, "suspendida");
  assert.equal(curso.automatica, false);
  const aviso = await prisma.publicaciones.findUnique({
    where: { id: curso.publicacion_id },
    select: { titulo: true, contenido: true, publicacion_aula: { select: { aula_id: true } } },
  });
  assert.match(aviso.titulo, /^Sin clase de /);
  assert.deepEqual(aviso.publicacion_aula.map((p) => p.aula_id), [caso.aulaId]);
  assert.doesNotMatch(aviso.titulo + aviso.contenido, /turno|médico|TEST detalle/i);
});

test("pasar a suplente escrito reescribe el mismo aviso", async (t) => {
  if (sinBase(t)) return;
  const antes = await prisma.licencia_curso.findUnique({ where: { id: caso.cursoId }, select: { publicacion_id: true } });
  await resolverCurso(caso.institucion, caso.licenciaId, caso.cursoId, { resolucion: "suplente", suplenteNombre: "Laura Pérez" });
  const despues = await prisma.licencia_curso.findUnique({ where: { id: caso.cursoId }, select: { publicacion_id: true, suplente_nombre: true } });
  assert.equal(despues.publicacion_id, antes.publicacion_id);
  assert.equal(despues.suplente_nombre, "Laura Pérez");
  const aviso = await prisma.publicaciones.findUnique({ where: { id: despues.publicacion_id }, select: { titulo: true } });
  assert.match(aviso.titulo, /la dicta Laura Pérez \(suplente\)$/);
});

test("un suplente que no trabaja en la institución → 400", async (t) => {
  if (sinBase(t) || !caso.suplenteAjenoId) return;
  await assert.rejects(
    resolverCurso(caso.institucion, caso.licenciaId, caso.cursoId, { resolucion: "suplente", suplenteProfesorId: caso.suplenteAjenoId }),
    { status: 400 }
  );
});

test("otra institución no puede resolver ni justificar → 404", async (t) => {
  if (sinBase(t)) return;
  await assert.rejects(resolverCurso(caso.otraInstitucion, caso.licenciaId, caso.cursoId, { resolucion: "suspendida" }), { status: 404 });
  await assert.rejects(justificarLicencia(caso.otraInstitucion, caso.licenciaId, { justificacion: "justificada" }), { status: 404 });
});

test("justificar guarda quién y cuándo, y la licencia aparece en el año con su motivo", async (t) => {
  if (sinBase(t)) return;
  await justificarLicencia(caso.institucion, caso.licenciaId, { justificacion: "injustificada", observacion: "Sin certificado" });
  const fila = await prisma.licencias.findUnique({
    where: { id: caso.licenciaId },
    select: { justificacion: true, observacion: true, resuelta_por_usuario_id: true, fecha_resolucion: true },
  });
  assert.equal(fila.justificacion, "injustificada");
  assert.equal(fila.observacion, "Sin certificado");
  assert.equal(fila.resuelta_por_usuario_id, caso.institucion.usuarioId);
  assert.ok(fila.fecha_resolucion instanceof Date);
  const { licencias } = await listarLicenciasInstitucion(caso.institucion.id, { anio: 2030, estado: "resueltas" });
  const vista = licencias.find((l) => l.id === caso.licenciaId);
  assert.equal(vista.motivo, "turno_medico");
});
