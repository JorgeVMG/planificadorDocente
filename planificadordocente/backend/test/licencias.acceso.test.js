/**
 * TESTS DEL ACCESO TEMPORAL DEL SUPLENTE (licencias)
 * -----------------------------------------------------------------------------
 * El suplente que la institución asignó en una licencia entra al aula del curso
 * SOLO entre fecha_desde y fecha_hasta (inclusive).
 *
 * Los tests "de base" necesitan XAMPP levantado y el .env del backend; si no hay
 * conexión se saltean (igual que notificar.db.test.js). Cada uno borra lo que creó.
 */

import "dotenv/config";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { prisma as cliente } from "../src/config/prisma.js";
import { filtroCursadasDelDocente, cursadaDelDocente } from "../src/modules/docente/acceso.js";
import { listarMisCursadas } from "../src/modules/docente/docente.service.js";
import { textoAFecha } from "../src/utils/fechas.js";

test("filtroCursadasDelDocente: titular, suplente fijo y suplente de una licencia vigente", () => {
  const filtro = filtroCursadasDelDocente(5, "2026-11-26");
  assert.equal(filtro.OR.length, 3);
  assert.deepEqual(filtro.OR[0], { profesor_id: 5 });
  assert.deepEqual(filtro.OR[1], { profesor_suplente_id: 5 });
  assert.deepEqual(filtro.OR[2], {
    licencia_curso: {
      some: {
        suplente_profesor_id: 5,
        resolucion: "suplente",
        licencias: { fecha_desde: { lte: textoAFecha("2026-11-26") }, fecha_hasta: { gte: textoAFecha("2026-11-26") } },
      },
    },
  });
});

// --- Con base de datos --------------------------------------------------------

let prisma = null;
let datos = null; // { cursada, suplente: { id, usuario_id }, otro: { usuario_id }, licenciaId }

before(async () => {
  try {
    await cliente.$connect();
    const cursada = await cliente.cursadas.findFirst({
      where: { profesor_id: { not: null } },
      select: { id: true, institucion_id: true, profesor_id: true },
    });
    const [suplente, otro] = await cliente.profesores.findMany({
      where: { id: { not: cursada?.profesor_id ?? 0 }, cursadas_cursadas_profesor_idToprofesores: { none: { id: cursada?.id ?? 0 } } },
      select: { id: true, usuario_id: true },
      take: 2,
    });
    if (!cursada || !suplente || !otro) return;
    const licencia = await cliente.licencias.create({
      data: {
        profesor_id: cursada.profesor_id,
        institucion_id: cursada.institucion_id,
        fecha_desde: textoAFecha("2026-11-26"),
        fecha_hasta: textoAFecha("2026-11-28"),
        motivo: "otro",
        licencia_curso: { create: [{ cursada_id: cursada.id, resolucion: "suplente", suplente_profesor_id: suplente.id }] },
      },
      select: { id: true },
    });
    datos = { cursada, suplente, otro, licenciaId: licencia.id };
    prisma = cliente;
  } catch {
    prisma = null; // sin MariaDB o con el cliente de Prisma generado para otro sistema
  }
});

after(async () => {
  if (!prisma) return;
  if (datos) await prisma.licencias.deleteMany({ where: { id: datos.licenciaId } });
  await prisma.$disconnect();
});

test("el suplente entra al aula los días de la licencia y no antes ni después", async (t) => {
  if (!prisma || !datos) return t.skip("sin base de datos de desarrollo");
  const { cursada, suplente } = datos;
  await assert.rejects(cursadaDelDocente(suplente.usuario_id, cursada.id, "2026-11-25"), { status: 404 });
  const { cursada: vista } = await cursadaDelDocente(suplente.usuario_id, cursada.id, "2026-11-26");
  assert.equal(vista.id, cursada.id);
  await cursadaDelDocente(suplente.usuario_id, cursada.id, "2026-11-28");
  await assert.rejects(cursadaDelDocente(suplente.usuario_id, cursada.id, "2026-11-29"), { status: 404 });
});

test("un docente que no es el suplente de la licencia no entra", async (t) => {
  if (!prisma || !datos) return t.skip("sin base de datos de desarrollo");
  await assert.rejects(cursadaDelDocente(datos.otro.usuario_id, datos.cursada.id, "2026-11-26"), { status: 404 });
});

test("Mis aulas del suplente incluye el curso que cubre, solo mientras dura la licencia", async (t) => {
  if (!prisma || !datos) return t.skip("sin base de datos de desarrollo");
  const { cursada, suplente } = datos;
  const durante = await listarMisCursadas(suplente.usuario_id, "2026-11-27");
  const cubierta = durante.find((c) => c.cursadaId === cursada.id);
  assert.ok(cubierta);
  assert.equal(cubierta.cubre, true);
  const despues = await listarMisCursadas(suplente.usuario_id, "2026-11-29");
  assert.equal(despues.some((c) => c.cursadaId === cursada.id), false);
});
