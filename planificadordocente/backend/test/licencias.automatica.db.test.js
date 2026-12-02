/**
 * TESTS DE LA SUSPENSIÓN AUTOMÁTICA DE LAS 7:00 CONTRA LA BASE (XAMPP)
 * -----------------------------------------------------------------------------
 * Sin base se saltean. Arman una licencia pendiente en una cursada con horario,
 * en un día de clase de su año lectivo, y simulan la hora con `ahora`.
 * Se compara el estado de ESA licencia (la pasada también puede tocar otras).
 */

import "dotenv/config";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { prisma as cliente } from "../src/config/prisma.js";
import { textoAFecha, fechaATexto } from "../src/utils/fechas.js";
import { diasDeClase, feriadosNacionales } from "../src/modules/licencias/licencias.dias.js";
import { procesarLicenciasVencidas } from "../src/modules/licencias/licencias.automatica.js";

let prisma = null;
let caso = null; // { dia, licenciaId, cursoId, licenciaPasadaId, cursoPasadoId }
const licencias = [];

/** Un día de clase de la cursada en diciembre de su año lectivo. */
function diaDeClaseEnDiciembre(cursada) {
  const anio = cursada.aulas.anio_lectivo;
  const dias = diasDeClase({
    desde: `${anio}-12-01`,
    hasta: `${anio}-12-20`,
    diasSemana: cursada.horarios.map((h) => h.dia_semana),
    anioLectivo: anio,
    feriados: feriadosNacionales(`${anio}-12-01`, `${anio}-12-20`),
  });
  return dias[1] ?? null; // el segundo: así hay uno anterior para la licencia "vieja"
}

before(async () => {
  try {
    await cliente.$connect();
    const cursada = await cliente.cursadas.findFirst({
      where: { profesor_id: { not: null }, horarios: { some: {} } },
      select: { id: true, institucion_id: true, profesor_id: true, aulas: { select: { anio_lectivo: true } }, horarios: { select: { dia_semana: true } } },
    });
    const dia = cursada && diaDeClaseEnDiciembre(cursada);
    if (!dia) return;
    const crear = (desde, hasta) =>
      cliente.licencias.create({
        data: {
          profesor_id: cursada.profesor_id,
          institucion_id: cursada.institucion_id,
          fecha_desde: textoAFecha(desde),
          fecha_hasta: textoAFecha(hasta),
          motivo: "otro",
          licencia_curso: { create: [{ cursada_id: cursada.id }] },
        },
        select: { id: true, licencia_curso: { select: { id: true } } },
      });
    // La que empieza el día de clase, y otra que terminó el día anterior.
    const anterior = new Date(`${dia}T00:00:00Z`);
    anterior.setUTCDate(anterior.getUTCDate() - 1);
    const licencia = await crear(dia, dia);
    const pasada = await crear(fechaATexto(anterior), fechaATexto(anterior));
    licencias.push(licencia.id, pasada.id);
    caso = { dia, licenciaId: licencia.id, cursoId: licencia.licencia_curso[0].id, cursoPasadoId: pasada.licencia_curso[0].id };
    prisma = cliente;
  } catch (error) {
    // Sin base se saltean; si la base está pero la preparación falló, que se vea por qué.
    if (!/connect|ECONNREFUSED|initialize|stub/i.test(error.message)) console.error("[test licencias.automatica] before:", error.message);
    prisma = null;
  }
});

after(async () => {
  if (!prisma) return;
  const cursos = await prisma.licencia_curso.findMany({ where: { licencia_id: { in: licencias } }, select: { publicacion_id: true } });
  await prisma.licencias.deleteMany({ where: { id: { in: licencias } } });
  const avisos = cursos.map((c) => c.publicacion_id).filter(Boolean);
  if (avisos.length) await prisma.publicaciones.deleteMany({ where: { id: { in: avisos } } });
  await prisma.$disconnect();
});

const curso = (id) => prisma.licencia_curso.findUnique({ where: { id }, select: { resolucion: true, automatica: true, publicacion_id: true } });

test("a las 06:59 del día de clase todavía no se suspende", async (t) => {
  if (!prisma || !caso) return t.skip("sin base de datos de desarrollo");
  await procesarLicenciasVencidas(new Date(`${caso.dia}T09:59:00Z`));
  assert.equal((await curso(caso.cursoId)).resolucion, "pendiente");
});

test("a las 07:00 se suspende sola, con aviso, y una segunda pasada no duplica", async (t) => {
  if (!prisma || !caso) return t.skip("sin base de datos de desarrollo");
  const ahora = new Date(`${caso.dia}T10:00:00Z`);
  assert.ok((await procesarLicenciasVencidas(ahora)) >= 1);
  const resuelto = await curso(caso.cursoId);
  assert.equal(resuelto.resolucion, "suspendida");
  assert.equal(resuelto.automatica, true);
  assert.ok(resuelto.publicacion_id);
  await procesarLicenciasVencidas(ahora);
  assert.equal((await curso(caso.cursoId)).publicacion_id, resuelto.publicacion_id);
});

test("una licencia cuyos días de clase ya pasaron no se toca", async (t) => {
  if (!prisma || !caso) return t.skip("sin base de datos de desarrollo");
  await procesarLicenciasVencidas(new Date(`${caso.dia}T10:00:00Z`));
  const pasado = await curso(caso.cursoPasadoId);
  assert.equal(pasado.resolucion, "pendiente");
  assert.equal(pasado.publicacion_id, null);
});
