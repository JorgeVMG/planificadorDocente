/**
 * PRUEBA DE CORREO: manda un mail y lo busca en la bandeja de Mailpit
 * -----------------------------------------------------------------------------
 * Sirve para confirmar que el backend puede ENVIAR (SMTP_* del .env) y que
 * Mailpit RECIBE. Parado en backend/:
 *
 *   node script/probar-correo.js                      → a docente01@miagenda.test
 *   node script/probar-correo.js alguien@miagenda.test
 *
 * Antes: tener mailpit.exe abierto y las variables de Mailpit en el .env
 * (ver .env.example). La bandeja se ve en http://localhost:8025.
 */

import "dotenv/config";
import { correoDisponible, enviarCorreo } from "../src/utils/correo.js";

// La API de Mailpit vive en el mismo puerto que su bandeja web.
const MAILPIT_API = process.env.MAILPIT_API ?? "http://localhost:8025/api/v1";
const para = process.argv[2] ?? "docente01@miagenda.test";

async function main() {
  if (!correoDisponible()) {
    throw new Error('El correo no está configurado. En backend/.env poné SMTP_HOST="localhost" y SMTP_PORT=1025 (ver .env.example).');
  }

  // 1) ENVIAR (por SMTP, igual que los recordatorios)
  const asunto = `Prueba de correo ${new Date().toLocaleTimeString("es-AR")}`;
  await enviarCorreo({
    para,
    asunto,
    texto: "Si ves este mensaje en Mailpit, el envío de correos funciona.",
    html: "<p>Si ves este mensaje en <strong>Mailpit</strong>, el envío de correos funciona.</p>",
  });
  console.log(`Enviado a ${para}: "${asunto}"`);

  // 2) RECIBIR (por la API REST de Mailpit): los últimos mensajes de esa casilla
  const respuesta = await fetch(`${MAILPIT_API}/search?query=${encodeURIComponent(`to:${para}`)}&limit=5`).catch(() => null);
  if (!respuesta?.ok) {
    console.log("No se pudo consultar la API de Mailpit (¿está abierto mailpit.exe?). Si usás otro servidor SMTP, revisá esa casilla.");
    return;
  }
  const { messages = [] } = await respuesta.json();
  console.log(`\nÚltimos correos recibidos por ${para} (${messages.length}):`);
  for (const m of messages) console.log(`  · ${new Date(m.Created).toLocaleString("es-AR")}  ${m.Subject}`);
  console.log("\nBandeja completa: http://localhost:8025");
}

main().catch((error) => {
  console.error("\nNo se pudo completar la prueba:", error.message);
  process.exitCode = 1;
});
