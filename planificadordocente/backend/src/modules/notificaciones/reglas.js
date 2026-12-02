/**
 * REGLAS DE LAS NOTIFICACIONES (funciones puras, sin base de datos)
 * -----------------------------------------------------------------------------
 * Diseño: docs/superpowers/specs/2026-11-17-notificaciones-design.md
 * Se prueban en backend/test/notificaciones.test.js.
 */

import { escaparHtml } from "../../utils/correo.js";

/** 'alta' → campanita + mail en el momento. 'normal' → campanita + resumen diario. */
export const IMPORTANCIA = { ALTA: "alta", NORMAL: "normal" };

/**
 * Destinatarios finales: sin repetidos, sin vacíos (una institución o un
 * docente que no se encontró) y sin el usuario que hizo la acción: nadie
 * recibe un aviso de algo que hizo él mismo.
 */
export function sinActor(usuarios, actorId) {
  const vistos = new Set();
  for (const u of usuarios) {
    if (u == null || u === actorId) continue;
    vistos.add(u);
  }
  return [...vistos];
}

/** ¿Cambió la fecha ("AAAA-MM-DD") de una actividad? Solo eso dispara un aviso al editarla. */
export function cambioDeFecha(anterior, nueva) {
  return String(anterior ?? "") !== String(nueva ?? "");
}

/** Desde qué hora (de Argentina) sale el resumen diario de las novedades menores. */
export const HORA_DEL_RESUMEN = 18;

/** ¿Ya es hora de mandar el resumen? (de las 18:00 a las 23:59 de Argentina) */
export function esHoraDelResumen(ahora = new Date()) {
  const hora = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "America/Argentina/Buenos_Aires" }).format(ahora)
  );
  return hora >= HORA_DEL_RESUMEN;
}

/** El día ("AAAA-MM-DD") en Argentina de un instante. */
export function diaEnArgentina(ahora = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(ahora);
}

/**
 * ¿Toca mandar el resumen? Desde las 18 h y solo UNA vez por día: la pasada
 * corre cada hora (o más seguido), y sin esto cada pasada de la noche mandaría
 * otro mail con lo que se acumuló en esa hora. `ultimoDia` es el día del último
 * resumen que mandó este proceso (null si todavía ninguno).
 */
export function tocaResumen(ahora, ultimoDia) {
  return esHoraDelResumen(ahora) && diaEnArgentina(ahora) !== ultimoDia;
}

/** El mail del resumen diario: un solo correo con todas las novedades del usuario. */
export function armarCorreoResumen(lista, sitio) {
  const link = (n) => `${sitio}${n.enlace ?? ""}`;
  const asunto = lista.length === 1 ? `Novedad del día: ${lista[0].titulo}` : `${lista.length} novedades del día`;
  const texto = [
    "Hola. Estas son las novedades de hoy en Mi Agenda Docente:",
    "",
    ...lista.map((n) => [`• ${n.titulo}`, n.mensaje ? `  ${n.mensaje.replace(/\n/g, "\n  ")}` : null, `  ${link(n)}`].filter(Boolean).join("\n")),
    "",
    "Podés dejar de recibir estos correos desde Notificaciones, en tu panel.",
  ].join("\n");
  const html =
    "<p>Hola. Estas son las novedades de hoy en Mi Agenda Docente:</p><ul>" +
    lista
      .map(
        (n) =>
          `<li><a href="${escaparHtml(link(n))}"><strong>${escaparHtml(n.titulo)}</strong></a>` +
          (n.mensaje ? `<br>${escaparHtml(n.mensaje).replace(/\n/g, "<br>")}` : "") +
          "</li>"
      )
      .join("") +
    '</ul><p style="color:#71717a;font-size:13px">Podés dejar de recibir estos correos desde Notificaciones, en tu panel.</p>';
  return { asunto, texto, html };
}

/** El mail de un aviso importante: asunto = título; texto y HTML con el link. */
export function armarCorreoInmediato({ titulo, mensaje, enlace }, sitio) {
  const link = `${sitio}${enlace ?? ""}`;
  const texto = [titulo, mensaje ? `\n${mensaje}` : null, "", `Entrá a verlo: ${link}`, "", "Mi Agenda Docente"]
    .filter((l) => l !== null)
    .join("\n");
  const html =
    `<p><strong>${escaparHtml(titulo)}</strong></p>` +
    (mensaje ? `<p>${escaparHtml(mensaje).replace(/\n/g, "<br>")}</p>` : "") +
    `<p><a href="${escaparHtml(link)}">Entrá a verlo en Mi Agenda Docente</a></p>` +
    `<p style="color:#71717a;font-size:13px">Podés dejar de recibir estos correos desde Notificaciones, en tu panel.</p>`;
  return { asunto: titulo, texto, html };
}
