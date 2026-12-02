/**
 * DIAGNÓSTICO DE LOGIN (script de ayuda, fuera de la API)
 * -----------------------------------------------------------------------------
 * Revisa paso a paso por qué una cuenta no puede iniciar sesión:
 *   1. ¿Conecta con la base?           4. ¿La contraseña coincide con el hash?
 *   2. ¿Qué superadmins hay?           5. ¿La API está levantada y qué responde?
 *   3. ¿Existe ese email? ¿Activo?
 *
 * Uso, parado en backend/:
 *   node script/diagnostico-login.js admin@plandocente.com.ar "LaClave"
 *
 * Solo LEE: no modifica nada en la base.
 */

import "dotenv/config";
import bcrypt from "bcryptjs";
import { prisma } from "../src/config/prisma.js";

const [emailIngresado, password] = process.argv.slice(2);
const OK = "  ✔";
const MAL = "  ✘";

async function main() {
  if (!emailIngresado || !password) {
    console.log('Uso: node script/diagnostico-login.js <email> "<contraseña>"');
    process.exitCode = 1;
    return;
  }
  const email = emailIngresado.trim().toLowerCase();

  // 1) Conexión
  console.log("1) Conexión con la base");
  try {
    const total = await prisma.usuarios.count();
    console.log(`${OK} Conecta. Hay ${total} usuarios en la tabla usuarios.`);
  } catch (error) {
    console.log(`${MAL} No conecta con la base: ${error.message}`);
    console.log("     → Prendé MySQL en XAMPP y revisá DATABASE_URL en backend/.env");
    return;
  }

  // 2) Superadmins existentes
  console.log("\n2) Superadmins en la base");
  const superadmins = await prisma.usuarios.findMany({
    where: { tipo_usuario: "superadmin" },
    select: { id: true, email: true, activo: true },
  });
  if (superadmins.length === 0) console.log(`${MAL} No hay ningún superadmin. → Corré: node script/seed.js`);
  for (const s of superadmins) {
    console.log(`${OK} id ${s.id}: ${s.email}${s.activo ? "" : "  (INACTIVO)"}`);
  }

  // 3) La cuenta pedida
  console.log(`\n3) Cuenta ${email}`);
  const usuario = await prisma.usuarios.findUnique({ where: { email } });
  if (!usuario) {
    console.log(`${MAL} Ese email NO existe en la base.`);
    if (superadmins.length > 0) {
      console.log(`     → El superadmin que existe es ${superadmins.map((s) => s.email).join(", ")}.`);
      console.log("       Entrá con ese email, o mirá la sección 'Si el superadmin es otro' de las instrucciones.");
    }
    return;
  }
  console.log(`${OK} Existe (id ${usuario.id}, tipo ${usuario.tipo_usuario}).`);
  if (!usuario.activo) console.log(`${MAL} Está INACTIVO (usuarios.activo = 0): no puede entrar.`);

  // 4) Contraseña
  console.log("\n4) Contraseña");
  const coincide = await bcrypt.compare(password, usuario.password_hash);
  if (coincide) console.log(`${OK} La contraseña coincide con la guardada.`);
  else console.log(`${MAL} La contraseña NO coincide con la guardada en la base.`);

  // 5) La API
  const url = `http://localhost:${process.env.PORT ?? 4000}/api/v1/auth/login`;
  console.log(`\n5) API (${url})`);
  try {
    const respuesta = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const datos = await respuesta.json();
    if (respuesta.ok) console.log(`${OK} La API acepta el login (${respuesta.status}). Entra como ${datos.usuario?.tipo}.`);
    else console.log(`${MAL} La API responde ${respuesta.status}: ${datos.error}`);
  } catch {
    console.log(`${MAL} La API no responde. → Levantala con: npm run dev  (en backend/)`);
  }
}

main()
  .catch((error) => {
    console.error("\nEl diagnóstico se detuvo por un error:", error.message ?? error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());