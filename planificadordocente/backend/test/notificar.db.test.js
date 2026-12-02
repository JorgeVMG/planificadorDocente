/**
 * TESTS DE notificar() CONTRA LA BASE DE DESARROLLO (XAMPP / MariaDB)
 * -----------------------------------------------------------------------------
 * Necesitan la base levantada y el .env del backend. Si no hay conexión, se
 * saltean (no fallan): así `npm test` se puede correr en cualquier máquina.
 * Cada test borra las filas que creó.
 */

import "dotenv/config";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { prisma as cliente } from "../src/config/prisma.js";
import { notificar } from "../src/modules/notificaciones/notificar.js";

let prisma = null; // queda en null si no hay base: los tests se saltean
let docente = null; // un usuario profesor activo de los datos de prueba
const creadas = [];

before(async () => {
  try {
    await cliente.$connect();
    docente = await cliente.usuarios.findFirst({ where: { tipo_usuario: "profesor", activo: true }, select: { id: true } });
    prisma = cliente;
  } catch {
    prisma = null; // sin MariaDB o con el cliente de Prisma generado para otro sistema
  }
});

after(async () => {
  if (!prisma) return;
  if (creadas.length) await prisma.notificaciones.deleteMany({ where: { titulo: { in: creadas } } });
  await prisma.$disconnect();
});

test("notificar: si enviarCorreo falla, no tira y no marca enviado", async (t) => {
  if (!prisma || !docente) return t.skip("sin base de datos de desarrollo");
  const titulo = `TEST correo que falla ${Date.now()}`;
  creadas.push(titulo);
  const enviarQueFalla = async () => {
    throw new Error("SMTP caído");
  };

  const cantidad = await notificar(
    { usuarios: [docente.id], tipo: "sistema", importancia: "alta", titulo, enlace: "/docente" },
    { enviar: enviarQueFalla, esperarCorreos: true, forzarCorreo: true }
  );

  assert.equal(cantidad, 1);
  const fila = await prisma.notificaciones.findFirst({ where: { titulo }, select: { enviado: true, importancia: true, enlace: true } });
  assert.equal(fila.enviado, false);
  assert.equal(fila.importancia, "alta");
  assert.equal(fila.enlace, "/docente");
});

test("notificar: si el correo sale, marca enviado", async (t) => {
  if (!prisma || !docente) return t.skip("sin base de datos de desarrollo");
  const titulo = `TEST correo que sale ${Date.now()}`;
  creadas.push(titulo);
  const enviados = [];

  await notificar(
    { usuarios: [docente.id], tipo: "sistema", importancia: "alta", titulo },
    { enviar: async (correo) => enviados.push(correo), esperarCorreos: true, forzarCorreo: true }
  );

  const fila = await prisma.notificaciones.findFirst({ where: { titulo }, select: { enviado: true } });
  // Si el docente de prueba apagó el mail, no se manda nada (y está bien).
  const prefs = await prisma.preferencias_notificacion.findUnique({ where: { usuario_id: docente.id } });
  const conMail = prefs?.notif_email ?? true;
  assert.equal(enviados.length, conMail ? 1 : 0);
  assert.equal(fila.enviado, conMail);
});

test("notificar: no le avisa al actor", async (t) => {
  if (!prisma || !docente) return t.skip("sin base de datos de desarrollo");
  const cantidad = await notificar({ usuarios: [docente.id], actorId: docente.id, tipo: "sistema", titulo: "TEST actor" });
  assert.equal(cantidad, 0);
});
