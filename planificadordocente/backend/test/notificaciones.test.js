/**
 * TESTS DE LAS REGLAS Y DEL CANAL EN VIVO DE NOTIFICACIONES (sin base de datos)
 * Se corren con:  npm test   (node --test, incluido en Node 22)
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { sinActor, cambioDeFecha } from "../src/modules/notificaciones/reglas.js";
import { suscribir, publicar } from "../src/modules/notificaciones/canal.js";

test("sinActor saca repetidos y al usuario que hizo la acción", () => {
  assert.deepEqual(sinActor([3, 5, 3, 7], 5), [3, 7]);
  assert.deepEqual(sinActor([4], null), [4]);
});

test("sinActor descarta destinatarios vacíos (una institución sin cuenta)", () => {
  assert.deepEqual(sinActor([null, 8, undefined], 1), [8]);
});

test("cambioDeFecha: misma fecha no es cambio, otra fecha sí", () => {
  assert.equal(cambioDeFecha("2026-11-20", "2026-11-20"), false);
  assert.equal(cambioDeFecha("2026-11-20", "2026-11-21"), true);
});

test("canal: dos suscriptores del mismo usuario, se da de baja uno y el otro sigue", () => {
  const recibidosA = [];
  const recibidosB = [];
  const bajaA = suscribir(1, (ev) => recibidosA.push(ev));
  const bajaB = suscribir(1, (ev) => recibidosB.push(ev));
  bajaA();
  const evento = { noLeidas: 2, titulo: "Hola", enlace: "/docente" };
  publicar(1, evento);
  assert.deepEqual(recibidosA, []);
  assert.deepEqual(recibidosB, [evento]);
  bajaB();
});

test("canal: publicar a otro usuario no llega", () => {
  const recibidos = [];
  const baja = suscribir(1, (ev) => recibidos.push(ev));
  publicar(2, { noLeidas: 1, titulo: "x", enlace: null });
  assert.equal(recibidos.length, 0);
  baja();
});

test("canal: un suscriptor que falla no impide que les llegue a los demás", () => {
  const recibidos = [];
  const bajaRota = suscribir(9, () => {
    throw new Error("conexión cerrada");
  });
  const baja = suscribir(9, (ev) => recibidos.push(ev));
  publicar(9, { noLeidas: 1, titulo: "x", enlace: null });
  assert.equal(recibidos.length, 1);
  bajaRota();
  baja();
});

// ---------------------------------------------------------------------------
// Resumen diario por mail
// ---------------------------------------------------------------------------
import { esHoraDelResumen, armarCorreoResumen } from "../src/modules/notificaciones/reglas.js";

test("esHoraDelResumen: 17:59 en Argentina todavía no, 18:00 sí", () => {
  assert.equal(esHoraDelResumen(new Date("2026-11-17T20:59:00Z")), false);
  assert.equal(esHoraDelResumen(new Date("2026-11-17T21:00:00Z")), true);
  assert.equal(esHoraDelResumen(new Date("2026-11-18T02:30:00Z")), true); // 23:30 del 17
  assert.equal(esHoraDelResumen(new Date("2026-11-18T03:30:00Z")), false); // 00:30 del 18
});

test("armarCorreoResumen escapa HTML", () => {
  const { html, texto } = armarCorreoResumen([{ titulo: "<script>x</script>", mensaje: null, enlace: "/institucion" }], "http://sitio");
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(texto.includes("http://sitio/institucion"));
});

test("armarCorreoResumen: asunto con una y con varias novedades", () => {
  const una = armarCorreoResumen([{ titulo: "Tema nuevo", enlace: null }], "http://sitio");
  assert.equal(una.asunto, "Novedad del día: Tema nuevo");
  const tres = armarCorreoResumen(
    [{ titulo: "a" }, { titulo: "b" }, { titulo: "c" }],
    "http://sitio"
  );
  assert.equal(tres.asunto, "3 novedades del día");
});

import { tocaResumen } from "../src/modules/notificaciones/reglas.js";

test("tocaResumen: un solo resumen por día aunque la pasada corra varias veces", () => {
  // 18:30 del 17 en Argentina, todavía no se mandó ninguno hoy → sí
  assert.equal(tocaResumen(new Date("2026-11-17T21:30:00Z"), null), true);
  // 19:30 del mismo día, ya se mandó el del 17 → no
  assert.equal(tocaResumen(new Date("2026-11-17T22:30:00Z"), "2026-11-17"), false);
  // 17:00 del 18 → todavía no es hora
  assert.equal(tocaResumen(new Date("2026-11-18T20:00:00Z"), "2026-11-17"), false);
  // 18:05 del 18 → sí (otro día)
  assert.equal(tocaResumen(new Date("2026-11-18T21:05:00Z"), "2026-11-17"), true);
});

import { armarCorreoInmediato } from "../src/modules/notificaciones/reglas.js";

test("armarCorreoInmediato: el texto plano empieza con el título aunque no haya mensaje", () => {
  const { texto, html } = armarCorreoInmediato(
    { titulo: 'Ana pidió entrar a "Matemática"', mensaje: null, enlace: "/institucion/solicitudes" },
    "http://sitio"
  );
  assert.equal(texto.split("\n")[0], 'Ana pidió entrar a "Matemática"');
  assert.ok(texto.includes("/institucion/solicitudes"));
  assert.ok(html.includes("&quot;Matemática&quot;"));
});
