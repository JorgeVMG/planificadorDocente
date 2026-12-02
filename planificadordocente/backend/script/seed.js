/**
 * SEEDER: DATOS DE EJEMPLO PARA DESARROLLO
 * -----------------------------------------------------------------------------
 * Carga 1 superadmin, 2 instituciones y 3 docentes, y vincula a cada docente
 * con las instituciones donde trabaja (tabla institucion_profesor).
 *
 * CÓMO USARLO
 *   1. Completá TODOS los campos vacíos ("") de la sección DATOS, más abajo.
 *   2. Parado en backend/:   node script/seed.js
 *
 * REGLAS
 *   - Si falta un dato o hay uno mal escrito, el script lo avisa y NO toca la
 *     base: primero valida todo, después escribe.
 *   - Se puede correr varias veces: lo que ya existe (mismo email) se saltea,
 *     no se duplica ni se pisa.
 *   - Las instituciones se crean APROBADAS y con creada_por = el superadmin,
 *     igual que cuando las dé de alta el superadmin desde su panel.
 *   - Las contraseñas se guardan hasheadas con bcrypt, como en el registro.
 *
 * ⚠️ No subas a git contraseñas reales: este archivo se comparte con el grupo.
 *    Usá claves de prueba (por ejemplo "Prueba2026!").
 */

import "dotenv/config"; // carga DATABASE_URL antes de importar Prisma
import bcrypt from "bcryptjs";
import { prisma } from "../src/config/prisma.js";

// =============================================================================
// DATOS — completá los campos vacíos
// =============================================================================

const DATOS = {
  superadmin: {
    email: "admin@plandocente.com.ar",
    password: "admin123", // mínimo 8 caracteres
  },

  // `clave` es un nombre interno para que los docentes digan dónde trabajan
  // (ver `trabajaEn`). No se guarda en la base.
  instituciones: [
    {
      clave: "escuela1",
      email: "escuela1@plandocente.com.ar",
      password: "escuela1",
      nombre: "Escuela Ejemplo 1",
      cue: "",          // opcional: 9 números, o dejalo vacío
      direccion: "Calle Falsa 123",    // opcional
      telefono: "299512345",     // opcional
      tipo: "publica",  // "publica" | "privada"
      nivel: "secundario", // "primario" | "secundario" | "tecnico" | "superior"
    },
    {
      clave: "escuela2",
      email: "escuela2@plandocente.com.ar",
      password: "escuela2",
      nombre: "Escuela Ejemplo 2",
      cue: "",
      direccion: "Avenida Siempre Viva 742",
      telefono: "299512346",
      tipo: "publica",
      nivel: "tecnico",
    },
  ],

  docentes: [
    {
      email: "docente1@plandocente.com.ar",
      password: "docente1",
      nombre: "Denis",
      apellido: "Alvarez",
      dni: "30777999",          // 7 u 8 números, sin puntos
      titulo: "Profesor de Informatica",       // opcional, ej.: "Profesor de Matemática"
      telefono: "2995812586",     // opcional
      trabajaEn: ["escuela1"],
    },
    {
      email: "docente2@plandocente.com.ar",
      password: "docente2",
      nombre: "Matias",
      apellido: "Sanchez",
      dni: "30777998",
      titulo: "Profesor de Matematica",
      telefono: "2995812587",
      trabajaEn: ["escuela2"],
    },
    {
      email: "docente3@plandocente.com.ar",
      password: "docente3",
      nombre: "Maria",
      apellido: "Gutierrez",
      dni: "30777997",
      titulo: "Profesora de Biologia",
      telefono: "2995812585",
      trabajaEn: ["escuela1", "escuela2"], // un docente en dos escuelas
    },
  ],
};

// =============================================================================
// VALIDACIÓN — revisa TODO antes de escribir una sola fila
// =============================================================================

const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TIPOS = ["publica", "privada"];
const NIVELES = ["primario", "secundario", "tecnico", "superior"];

function validar(datos) {
  const errores = [];
  const emailsVistos = new Set();
  const dnisVistos = new Set();
  const clavesInstitucion = new Set(datos.instituciones.map((i) => i.clave));

  // Reglas comunes a cualquier cuenta. `donde` dice en qué parte de DATOS está
  // el problema, para que el mensaje sea fácil de encontrar.
  const validarCuenta = (cuenta, donde) => {
    const email = (cuenta.email ?? "").trim().toLowerCase();
    if (!FORMATO_EMAIL.test(email)) errores.push(`${donde}: falta el email o no es válido`);
    else if (emailsVistos.has(email)) errores.push(`${donde}: el email ${email} está repetido`);
    emailsVistos.add(email);

    if ((cuenta.password ?? "").length < 8) {
      errores.push(`${donde}: la contraseña tiene que tener al menos 8 caracteres`);
    }
  };

  validarCuenta(datos.superadmin, "superadmin");

  datos.instituciones.forEach((inst, i) => {
    const donde = `instituciones[${i}] (${inst.clave})`;
    validarCuenta(inst, donde);
    if (!inst.nombre?.trim()) errores.push(`${donde}: falta el nombre`);
    if (inst.cue && !/^\d{9}$/.test(inst.cue)) errores.push(`${donde}: el CUE son 9 números`);
    if (!TIPOS.includes(inst.tipo)) errores.push(`${donde}: tipo tiene que ser ${TIPOS.join(" o ")}`);
    if (!NIVELES.includes(inst.nivel)) errores.push(`${donde}: nivel tiene que ser ${NIVELES.join(", ")}`);
  });

  datos.docentes.forEach((doc, i) => {
    const donde = `docentes[${i}]`;
    validarCuenta(doc, donde);
    if (!doc.nombre?.trim()) errores.push(`${donde}: falta el nombre`);
    if (!doc.apellido?.trim()) errores.push(`${donde}: falta el apellido`);
    if (!/^\d{7,8}$/.test(doc.dni ?? "")) errores.push(`${donde}: el DNI son 7 u 8 números, sin puntos`);
    else if (dnisVistos.has(doc.dni)) errores.push(`${donde}: el DNI ${doc.dni} está repetido`);
    dnisVistos.add(doc.dni);
    for (const clave of doc.trabajaEn ?? []) {
      if (!clavesInstitucion.has(clave)) errores.push(`${donde}: trabajaEn menciona "${clave}", que no existe`);
    }
  });

  return errores;
}

// "" → null: en la base, un dato opcional vacío se guarda como NULL.
const vacioANull = (valor) => (valor && valor.trim() !== "" ? valor.trim() : null);

// =============================================================================
// CARGA — cada bloque es idempotente: si el email ya existe, no lo vuelve a crear
// =============================================================================

async function sembrarSuperadmin({ email, password }) {
  const existente = await prisma.usuarios.findUnique({ where: { email: email.toLowerCase() } });
  if (existente) {
    if (existente.tipo_usuario !== "superadmin") {
      throw new Error(`El email ${email} ya existe pero no es de un superadmin`);
    }
    return { usuario: existente, creado: false };
  }

  // El proyecto trabaja con UN superadmin (ver script/crear-superadmin.js).
  // Si ya hay uno con otro email, se reutiliza en lugar de crear un segundo.
  const otro = await prisma.usuarios.findFirst({ where: { tipo_usuario: "superadmin" } });
  if (otro) {
    return {
      usuario: otro,
      creado: false,
      aviso: `no se creó ${email.toLowerCase()}: el proyecto usa un solo superadmin`,
    };
  }

  const usuario = await prisma.usuarios.create({
    data: {
      email: email.toLowerCase(),
      password_hash: await bcrypt.hash(password, 10),
      tipo_usuario: "superadmin",
    },
  });
  return { usuario, creado: true };
}

async function sembrarInstitucion(datos, superadminId) {
  const email = datos.email.toLowerCase();
  const existente = await prisma.usuarios.findUnique({ where: { email } });
  if (existente) {
    const institucion = await prisma.instituciones.findUnique({ where: { usuario_id: existente.id } });
    if (!institucion) throw new Error(`El email ${email} ya existe pero no es de una institución`);
    return { institucion, creado: false };
  }

  const password_hash = await bcrypt.hash(datos.password, 10);

  // Usuario + institución en una transacción: o se crean los dos, o ninguno.
  const institucion = await prisma.$transaction(async (tx) => {
    const usuario = await tx.usuarios.create({
      data: { email, password_hash, tipo_usuario: "institucion" },
    });
    return tx.instituciones.create({
      data: {
        usuario_id: usuario.id,
        creada_por: superadminId,
        nombre: datos.nombre.trim(),
        cue: vacioANull(datos.cue),
        direccion: vacioANull(datos.direccion),
        telefono: vacioANull(datos.telefono),
        tipo: datos.tipo,
        nivel: datos.nivel,
        estado: "aprobada", // la dio de alta el superadmin: habilitada desde el inicio
      },
    });
  });
  return { institucion, creado: true };
}

async function sembrarDocente(datos) {
  const email = datos.email.toLowerCase();
  const existente = await prisma.usuarios.findUnique({ where: { email } });
  if (existente) {
    const profesor = await prisma.profesores.findUnique({ where: { usuario_id: existente.id } });
    if (!profesor) throw new Error(`El email ${email} ya existe pero no es de un docente`);
    return { profesor, creado: false };
  }

  const password_hash = await bcrypt.hash(datos.password, 10);

  const profesor = await prisma.$transaction(async (tx) => {
    const usuario = await tx.usuarios.create({
      data: { email, password_hash, tipo_usuario: "profesor" },
    });
    return tx.profesores.create({
      data: {
        usuario_id: usuario.id,
        nombre: datos.nombre.trim(),
        apellido: datos.apellido.trim(),
        dni: datos.dni,
        titulo: vacioANull(datos.titulo),
        telefono: vacioANull(datos.telefono),
      },
    });
  });
  return { profesor, creado: true };
}

// Vínculo laboral docente ↔ institución. Sin este vínculo, MariaDB no deja
// asignarle una materia (FK compuesta fk_cur_titular en cursadas).
async function vincular(institucionId, profesorId) {
  const existente = await prisma.institucion_profesor.findFirst({
    where: { institucion_id: institucionId, profesor_id: profesorId },
  });
  if (existente) return false;

  await prisma.institucion_profesor.create({
    data: {
      institucion_id: institucionId,
      profesor_id: profesorId,
      cargo: "Docente",
      fecha_inicio: new Date(),
    },
  });
  return true;
}

// =============================================================================
// PROGRAMA PRINCIPAL
// =============================================================================

async function main() {
  if (process.env.NODE_ENV === "production") {
    console.error("El seeder es solo para desarrollo. No se ejecuta con NODE_ENV=production.");
    process.exitCode = 1;
    return;
  }

  const errores = validar(DATOS);
  if (errores.length > 0) {
    console.error("Faltan datos en script/seed.js (no se tocó la base):\n");
    for (const error of errores) console.error(`  • ${error}`);
    process.exitCode = 1;
    return;
  }

  const estado = (creado) => (creado ? "creado " : "ya existía");

  const admin = await sembrarSuperadmin(DATOS.superadmin);
  console.log(`Superadmin    ${estado(admin.creado)}  ${admin.usuario.email}${admin.aviso ? `  (${admin.aviso})` : ""}`);

  // clave → id de institución, para resolver `trabajaEn` de cada docente.
  const idPorClave = {};
  for (const datos of DATOS.instituciones) {
    const { institucion, creado } = await sembrarInstitucion(datos, admin.usuario.id);
    idPorClave[datos.clave] = institucion.id;
    console.log(`Institución   ${estado(creado)}  ${datos.email.toLowerCase()}  (${institucion.nombre})`);
  }

  for (const datos of DATOS.docentes) {
    const { profesor, creado } = await sembrarDocente(datos);
    const vinculos = [];
    for (const clave of datos.trabajaEn ?? []) {
      const nuevo = await vincular(idPorClave[clave], profesor.id);
      vinculos.push(`${clave}${nuevo ? "" : " (ya estaba)"}`);
    }
    console.log(`Docente       ${estado(creado)}  ${datos.email.toLowerCase()}  → ${vinculos.join(", ")}`);
  }

  console.log("\nListo. Ingresá en http://localhost:3000/login con cualquiera de esas cuentas.");
}

main()
  .catch((error) => {
    console.error("\nEl seeder se detuvo por un error:", error.message ?? error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect()); // cierra el pool para que el script termine