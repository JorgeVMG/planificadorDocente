/**
 * CREAR SUPERADMIN (script de única vez, fuera de la API)
 * -----------------------------------------------------------------------------
 * La v2 del esquema no trae datos semilla, y sin un superadmin nadie puede dar
 * de alta instituciones (instituciones.creada_por es obligatorio).
 *
 * Uso, parado en backend/:
 *   node scripts/crear-superadmin.js admin@miagenda.com "UnaClaveLarga123"
 *
 * Si ya existe un superadmin, no hace nada.
 */

import "dotenv/config"; // carga DATABASE_URL antes de importar Prisma
import bcrypt from "bcryptjs";
import { prisma } from "../src/config/prisma.js";

// process.argv = ["node", "ruta/del/script.js", arg1, arg2, ...]
const [email, password] = process.argv.slice(2);

async function main() {
  if (!email || !password) {
    console.error('Uso: node scripts/crear-superadmin.js <email> "<clave>"');
    process.exitCode = 1;
    return;
  }

  if (password.length < 8) {
    console.error("La clave tiene que tener al menos 8 caracteres.");
    process.exitCode = 1;
    return;
  }

  const existente = await prisma.usuarios.findFirst({
    where: { tipo_usuario: "superadmin" },
  });

  if (existente) {
    console.log(`Ya existe un superadmin (id ${existente.id}, ${existente.email}). No se creó otro.`);
    return;
  }

  // bcrypt con costo 10: cada hash tarda ~100 ms a propósito, para que probar
  // millones de claves robadas sea carísimo. Nunca se guarda la clave en texto.
  const password_hash = await bcrypt.hash(password, 10);

  const nuevo = await prisma.usuarios.create({
    data: {
      email: email.toLowerCase(),
      password_hash,
      tipo_usuario: "superadmin",
      // fecha_registro y activo los completa MariaDB con sus DEFAULT.
    },
  });

  console.log(`Superadmin creado: id ${nuevo.id}, ${nuevo.email}`);
}

main()
  .catch((error) => {
    console.error("No se pudo crear el superadmin:", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect()); // cierra el pool para que el script termine