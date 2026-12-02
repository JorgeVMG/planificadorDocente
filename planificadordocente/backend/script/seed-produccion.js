/**
 * SEEDER DE PRUEBA PARA EL DESPLIEGUE (Railway)
 * -----------------------------------------------------------------------------
 * BORRA todos los docentes, instituciones y lo que cuelga de ellos (cursos,
 * materias, actividades, avisos, notificaciones, licencias...) y carga datos de
 * ejemplo en TODAS las tablas, MENOS las de alumnos (estudiantes, matriculas,
 * asistencias, notas, observaciones): esas se cargan después desde la app.
 *
 * Conserva: el superadmin, los feriados nacionales y el catálogo de materias
 * (se completa si falta).
 *
 *   5 instituciones: institucion1@gmail.com.ar ... institucion5@gmail.com.ar
 *                    contraseña: institucion1 ... institucion5
 *   5 docentes:      docente1@gmail.com.ar ... docente5@gmail.com.ar
 *                    contraseña: docente1 ... docente5
 *
 * USO (parado en backend/; pide --confirmar porque borra datos):
 *   node script/seed-produccion.js --confirmar
 *
 * No carga adjuntos (necesitan archivos reales en disco) ni dispositivos push
 * (necesitan tokens reales).
 *
 * ⚠️ Contraseñas de prueba: no usar con datos reales.
 */

import "dotenv/config";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "../src/config/prisma.js";

const DOMINIO = "gmail.com.ar";
const ANIO = Number(new Intl.DateTimeFormat("es-AR", { year: "numeric", timeZone: "America/Argentina/Buenos_Aires" }).format(new Date()));

// ---------------------------------------------------------------------------
// Utilidades de fechas
// ---------------------------------------------------------------------------
const hoyTexto = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
/** Fecha (columna DATE) a n días de hoy. */
function dia(n) {
  const f = new Date(`${hoyTexto}T00:00:00Z`);
  f.setUTCDate(f.getUTCDate() + n);
  return f;
}
/** Fecha y hora (columna DATETIME) a n días de hoy, a la hora h. */
function diaHora(n, h = 9) {
  const f = dia(n);
  f.setUTCHours(h + 3); // Argentina = UTC-3
  return f;
}
const dosCifras = (n) => String(n).padStart(2, "0");
const hora = (h) => new Date(`1970-01-01T${dosCifras(h)}:00:00.000Z`);

// ---------------------------------------------------------------------------
// Datos
// ---------------------------------------------------------------------------
const CATALOGO = [
  "Biología", "Ciencias Naturales", "Ciencias Sociales", "Dibujo Técnico", "Economía", "Educación Artística",
  "Educación Física", "Educación Tecnológica", "Electrotecnia", "Filosofía", "Física", "Formación Ética y Ciudadana",
  "Geografía", "Historia", "Historia de la Educación", "Inglés", "Investigación Educativa", "Lengua y Literatura",
  "Matemática", "Pedagogía", "Práctica Profesional Docente", "Prácticas del Lenguaje", "Psicología",
  "Psicología Educacional", "Química", "Sociología de la Educación", "Taller", "Tecnología",
  "Tecnología de los Materiales", "TIC aplicadas a la Educación", "Didáctica General", "Álgebra",
  "Análisis Matemático", "Introducción a la Programación", "Estadística", "Inglés Técnico",
];

// Instituciones FICTICIAS. cursos: [nombre, turno]; 4 materias por curso.
const INSTITUCIONES = [
  {
    nombre: "Escuela Primaria N° 101 Los Aromos", nivel: "primario", tipo: "publica",
    direccion: "Los Aromos 245", localidad: "Neuquén", codigoPostal: "8300", provincia: "Neuquén",
    director: "Mirta Graciela Saavedra", vicedirector: "Oscar Daniel Painemal", secretario: "Laura Beatriz Curruhuinca",
    turnos: "manana,tarde", modalidad: "Jornada simple", anioFundacion: 1972, sitio: "https://escuela101.example.com",
    materias: ["Matemática", "Prácticas del Lenguaje", "Ciencias Naturales", "Ciencias Sociales", "Educación Física", "Inglés"],
    cursos: [["4° A", "manana"], ["6° B", "tarde"]],
  },
  {
    nombre: "C.P.E.M. N° 210 Confluencia", nivel: "secundario", tipo: "publica",
    direccion: "Leloir 881", localidad: "Neuquén", codigoPostal: "8300", provincia: "Neuquén",
    director: "Jorge Alberto Millán", vicedirector: "Patricia Mónica Cayuqueo", secretario: "Néstor Fabián Inostroza",
    turnos: "manana,tarde", modalidad: "Bachiller en Ciencias Naturales", anioFundacion: 1989, sitio: "https://cpem210.example.com",
    materias: ["Matemática", "Lengua y Literatura", "Historia", "Geografía", "Biología", "Inglés", "Física", "Química"],
    cursos: [["3° B", "manana"], ["5° A", "tarde"]],
  },
  {
    nombre: "E.P.E.T. N° 320 Ingeniero Huergo", nivel: "tecnico", tipo: "publica",
    direccion: "Ruta 22 km 1224", localidad: "Plaza Huincul", codigoPostal: "8318", provincia: "Neuquén",
    director: "Raúl Ernesto Colipán", vicedirector: "Claudia Marcela Vergara", secretario: "Diego Hernán Quilaqueo",
    turnos: "manana,tarde", modalidad: "Técnico en Electromecánica", anioFundacion: 1968, sitio: "https://epet320.example.com",
    materias: ["Matemática", "Lengua y Literatura", "Física", "Dibujo Técnico", "Taller", "Electrotecnia", "Inglés"],
    cursos: [["1° A", "manana"], ["6° A", "tarde"]],
  },
  {
    nombre: "Instituto de Formación Docente N° 430", nivel: "superior", tipo: "publica",
    direccion: "Sarmiento 310", localidad: "Zapala", codigoPostal: "8340", provincia: "Neuquén",
    director: "Norma Beatriz Huenchul", vicedirector: "Fernando Ariel Catrileo", secretario: "Analía Verónica Puel",
    turnos: "tarde,noche", modalidad: "Profesorados de Educación Primaria e Inicial", anioFundacion: 1979, sitio: "https://ifd430.example.com",
    materias: ["Pedagogía", "Didáctica General", "Psicología Educacional", "Práctica Profesional Docente", "Historia de la Educación", "Sociología de la Educación"],
    cursos: [["1° año Prof. de Educación Primaria", "tarde"], ["2° año Prof. de Educación Primaria", "noche"]],
  },
  {
    nombre: "Universidad Patagónica del Valle", nivel: "universitario", tipo: "privada",
    direccion: "Roca 955", localidad: "Cipolletti", codigoPostal: "8324", provincia: "Río Negro",
    director: "Dr. Esteban Luis Garrido", vicedirector: "Mg. Paula Andrea Coliqueo", secretario: "Cdor. Martín Ezequiel Barros",
    turnos: "tarde,noche", modalidad: "Facultad de Ingeniería", anioFundacion: 1995, sitio: "https://upv.example.com",
    materias: ["Álgebra", "Análisis Matemático", "Introducción a la Programación", "Estadística", "Física", "Inglés Técnico"],
    cursos: [["1° año Ingeniería Industrial", "tarde"], ["2° año Ingeniería Industrial", "noche"]],
  },
];

const DOCENTES = [
  { nombre: "Carolina", apellido: "Beltrán", titulo: "Profesora en Matemática", localidad: "Neuquén", domicilio: "Alderete", numero: "1520", nac: "1985-04-12" },
  { nombre: "Martín", apellido: "Echeverría", titulo: "Licenciado en Letras", localidad: "Plottier", domicilio: "Av. del Trabajador", numero: "780", nac: "1979-09-03" },
  { nombre: "Lucía", apellido: "Fernández", titulo: "Profesora en Ciencias Biológicas", localidad: "Centenario", domicilio: "Belgrano", numero: "345", nac: "1990-01-27" },
  { nombre: "Gonzalo", apellido: "Quiroga", titulo: "Técnico Superior en Electromecánica", localidad: "Cutral Co", domicilio: "San Martín", numero: "2210", nac: "1982-11-19" },
  { nombre: "Valentina", apellido: "Ríos", titulo: "Profesora en Ciencias de la Educación", localidad: "Neuquén", domicilio: "Mitre", numero: "98", nac: "1988-06-30" },
];

// Cada materia de un curso tiene dos bloques de una hora por semana; no se superponen entre las 4 materias.
const HORA_BASE = { manana: 8, tarde: 13, noche: 18 };
const BLOQUES = [
  [["lunes", 0], ["miercoles", 1]],
  [["martes", 0], ["jueves", 1]],
  [["miercoles", 0], ["viernes", 1]],
  [["jueves", 0], ["lunes", 1]],
];

// ---------------------------------------------------------------------------
// Borrado
// ---------------------------------------------------------------------------
const TABLAS_A_VACIAR = [
  "notificaciones", "preferencias_notificacion", "dispositivos_push", "adjuntos", "publicacion_aula",
  "licencia_curso", "licencias", "ausencias_docente", "observaciones", "notas", "asistencias", "matriculas",
  "estudiantes", "solicitudes_cursada", "horarios", "planificaciones", "actividades", "cursada_docente",
  "cursadas", "materias", "aulas", "publicaciones", "institucion_profesor", "profesor_legajo",
  "profesores", "instituciones",
];

async function borrarTodo() {
  await prisma.$transaction(
    async (tx) => {
      await tx.$executeRawUnsafe("SET FOREIGN_KEY_CHECKS=0");
      for (const tabla of TABLAS_A_VACIAR) await tx.$executeRawUnsafe(`DELETE FROM \`${tabla}\``);
      await tx.$executeRawUnsafe("DELETE FROM `eventos` WHERE ambito <> 'nacional'");
      await tx.$executeRawUnsafe("DELETE FROM `usuarios` WHERE tipo_usuario <> 'superadmin'");
      await tx.$executeRawUnsafe("SET FOREIGN_KEY_CHECKS=1");
    },
    { timeout: 120000 }
  );
}

// ---------------------------------------------------------------------------
// Carga
// ---------------------------------------------------------------------------
async function main() {
  if (!process.argv.includes("--confirmar")) {
    console.error("Este script BORRA docentes e instituciones. Para seguir: node script/seed-produccion.js --confirmar");
    process.exitCode = 1;
    return;
  }

  const superadmin = await prisma.usuarios.findFirst({ where: { tipo_usuario: "superadmin" }, select: { id: true } });
  if (!superadmin) throw new Error("No hay superadmin. Creá uno primero: node script/crear-superadmin.js");

  console.log("Borrando docentes, instituciones y datos asociados...");
  await borrarTodo();

  console.log("Completando el catálogo de materias...");
  await prisma.catalogo_materias.createMany({ data: CATALOGO.map((nombre) => ({ nombre })), skipDuplicates: true });

  // ---- Cuentas ------------------------------------------------------------
  const hashes = {};
  for (let n = 1; n <= 5; n++) {
    hashes[`institucion${n}`] = await bcrypt.hash(`institucion${n}`, 10);
    hashes[`docente${n}`] = await bcrypt.hash(`docente${n}`, 10);
  }

  const instituciones = [];
  for (const [i, d] of INSTITUCIONES.entries()) {
    const n = i + 1;
    const usuario = await prisma.usuarios.create({
      data: { email: `institucion${n}@${DOMINIO}`, password_hash: hashes[`institucion${n}`], tipo_usuario: "institucion" },
    });
    const institucion = await prisma.instituciones.create({
      data: {
        usuario_id: usuario.id, creada_por: superadmin.id, nombre: d.nombre, cue: `9000000${dosCifras(n)}`,
        tipo: d.tipo, nivel: d.nivel, estado: "aprobada", direccion: d.direccion, localidad: d.localidad,
        provincia: d.provincia, codigo_postal: d.codigoPostal, telefono: `299 44${dosCifras(n + 10)}-${1000 + n * 111}`,
        email_contacto: `secretaria${n}@${DOMINIO}`, sitio_web: d.sitio, director: d.director,
        vicedirector: d.vicedirector, secretario: d.secretario, modalidad: d.modalidad, turnos: d.turnos,
        anio_fundacion: d.anioFundacion,
        resena: `${d.nombre} es una institución de prueba de ${d.localidad}. ${d.modalidad}.`,
      },
    });
    await prisma.preferencias_notificacion.create({ data: { usuario_id: usuario.id } });
    instituciones.push({ ...d, n, usuarioId: usuario.id, id: institucion.id, aulas: [] });
  }

  const docentes = [];
  for (const [i, d] of DOCENTES.entries()) {
    const n = i + 1;
    const usuario = await prisma.usuarios.create({
      data: { email: `docente${n}@${DOMINIO}`, password_hash: hashes[`docente${n}`], tipo_usuario: "profesor" },
    });
    const profesor = await prisma.profesores.create({
      data: {
        usuario_id: usuario.id, nombre: d.nombre, apellido: d.apellido, dni: String(30000000 + n * 1111111),
        fecha_nacimiento: new Date(`${d.nac}T00:00:00Z`), telefono: `299 5${dosCifras(n)}-${4000 + n * 37}`,
        domicilio: d.domicilio, domicilio_numero: d.numero, localidad: d.localidad, provincia: "Neuquén",
        titulo: d.titulo, numero_empleado: `E-${20000 + n * 137}`,
      },
    });
    await prisma.profesor_legajo.create({
      data: {
        profesor_id: profesor.id, antiguedad_anios: 3 + n * 2, situacion_revista: n % 2 ? "Titular" : "Interino",
        titulos_adicionales: "Especialización en Educación y TIC", horas_otras_instituciones: 6 + n,
        observaciones: "Legajo de prueba.",
      },
    });
    await prisma.preferencias_notificacion.create({
      data: { usuario_id: usuario.id, anticipacion_dias: 1 + (n % 3), notif_email: false },
    });
    docentes.push({ ...d, n, usuarioId: usuario.id, id: profesor.id });
  }

  // ---- Aulas, materias, cursadas, horarios ------------------------------------
  // Titulares (i = institución 0-4): materias 0 y 1 -> docente i; materia 2 -> docente i+1; materia 3 queda vacante.
  const cursadas = []; // { id, inst, aula, k, nombre, titular, turno }
  for (const inst of instituciones) {
    const materiaIds = {};
    for (const nombre of inst.materias) {
      const m = await prisma.materias.create({ data: { institucion_id: inst.id, nombre } });
      materiaIds[nombre] = m.id;
    }
    for (const [c, [nombreCurso, turno]] of inst.cursos.entries()) {
      const aula = await prisma.aulas.create({
        data: {
          institucion_id: inst.id, nombre: nombreCurso, nivel: inst.nivel, turno, anio_lectivo: ANIO,
          codigo_publico: randomBytes(5).toString("hex"),
        },
      });
      inst.aulas.push({ id: aula.id, nombre: nombreCurso, turno });
      for (let k = 0; k < 4; k++) {
        const nombre = inst.materias[(c + k) % inst.materias.length];
        const i = inst.n - 1;
        const titular = k < 2 ? docentes[i] : k === 2 ? docentes[(i + 1) % 5] : null;
        const cursada = await prisma.cursadas.create({
          data: {
            institucion_id: inst.id, aula_id: aula.id, materia_id: materiaIds[nombre],
            codigo_invitacion: randomBytes(9).toString("base64url"),
            horarios: {
              create: BLOQUES[k].map(([d, corr]) => ({
                dia_semana: d, hora_inicio: hora(HORA_BASE[turno] + corr), hora_fin: hora(HORA_BASE[turno] + corr + 1),
              })),
            },
          },
        });
        cursadas.push({ id: cursada.id, inst, aula: inst.aulas[c], k, nombre, titular, turno });
      }
    }
  }

  // Vínculos docente-institución y titulares
  const vinculos = new Set();
  for (const cu of cursadas) {
    if (!cu.titular) continue;
    const clave = `${cu.inst.id}-${cu.titular.id}`;
    if (!vinculos.has(clave)) {
      vinculos.add(clave);
      await prisma.institucion_profesor.create({
        data: {
          institucion_id: cu.inst.id, profesor_id: cu.titular.id, cargo: "Docente",
          horas_catedra: 12 + cu.titular.n, fecha_inicio: new Date(Date.UTC(ANIO, 2, 1)),
        },
      });
    }
    await prisma.cursadas.update({ where: { id: cu.id }, data: { profesor_id: cu.titular.id } });
    await prisma.cursada_docente.create({
      data: {
        cursada_id: cu.id, profesor_id: cu.titular.id, fecha_inicio: new Date(Date.UTC(ANIO, 2, 1)),
        situacion_revista: cu.titular.n % 2 ? "titular" : "interino",
      },
    });
  }

  // Un colega de la primera institución como suplente de la primera cursada (docente 2 en inst 1)
  const colega = docentes[1];
  const cuSup = cursadas.find((c) => c.inst.n === 1 && c.k === 0);
  await prisma.institucion_profesor.upsert({
    where: { institucion_id_profesor_id: { institucion_id: cuSup.inst.id, profesor_id: colega.id } },
    create: { institucion_id: cuSup.inst.id, profesor_id: colega.id, cargo: "Suplente", fecha_inicio: dia(-30) },
    update: {},
  });
  await prisma.cursadas.update({ where: { id: cuSup.id }, data: { profesor_suplente_id: colega.id } });
  await prisma.cursada_docente.create({
    data: { cursada_id: cuSup.id, profesor_id: colega.id, fecha_inicio: dia(-30), situacion_revista: "suplente" },
  }).catch(() => {});

  // ---- Planificaciones y actividades ---------------------------------------
  const examenes = [];
  for (const cu of cursadas.filter((c) => c.titular)) {
    await prisma.planificaciones.create({
      data: {
        cursada_id: cu.id,
        fundamentacion: `${cu.nombre} aporta herramientas básicas para el trayecto de ${cu.aula.nombre}.`,
        objetivos: "Que los estudiantes comprendan los conceptos centrales, resuelvan problemas y trabajen en equipo.",
        criterios_acreditacion: "Asistencia mínima del 75%, aprobación de dos evaluaciones y entrega de trabajos prácticos.",
        bibliografia: "Material elaborado por la cátedra. Textos de consulta indicados en clase.",
      },
    });
    const tema = await prisma.actividades.create({
      data: {
        cursada_id: cu.id, tipo: "tema", titulo: `Unidad 1: introducción a ${cu.nombre}`, orden: 1, duracion_clases: 3,
        descripcion: "Presentación de la materia y primeros contenidos.", fecha: dia(-14),
        contenido: "<p>Conceptos iniciales, ejemplos y ejercicios de práctica.</p>",
      },
    });
    await prisma.actividades.create({
      data: {
        cursada_id: cu.id, tipo: "tema", titulo: `Unidad 2: desarrollo de ${cu.nombre}`, orden: 2, duracion_clases: 4,
        descripcion: "Profundización de contenidos.", fecha: dia(3),
      },
    });
    await prisma.actividades.create({
      data: {
        cursada_id: cu.id, tipo: "trabajo_practico", titulo: `Trabajo práctico N° 1 de ${cu.nombre}`, orden: 3,
        descripcion: "Trabajo grupal con entrega por escrito.", fecha: dia(7 + cu.k),
        contenido: "<p>Resolver las consignas en grupos de tres integrantes.</p>",
      },
    });
    const examen = await prisma.actividades.create({
      data: {
        cursada_id: cu.id, tipo: "examen", titulo: `Evaluación de la Unidad 1 de ${cu.nombre}`, orden: 4,
        descripcion: "Evaluación escrita individual.", fecha: dia(12 + cu.k),
        contenido: "<p>1) Definí los conceptos principales. 2) Resolvé los ejercicios propuestos.</p>",
      },
    });
    examenes.push({ cu, examen, tema });
  }
  // Una variante de examen generada por IA (referencia a otra actividad)
  if (examenes[0]) {
    await prisma.actividades.create({
      data: {
        cursada_id: examenes[0].cu.id, tipo: "examen", titulo: `${examenes[0].examen.titulo} (variante B)`, orden: 5,
        fecha: examenes[0].examen.fecha, generado_por_ia: true, actividad_referencia_id: examenes[0].examen.id,
        contenido: "<p>Variante simulada del examen original.</p>",
      },
    });
  }

  // ---- Publicaciones: avisos, foro, comentarios -------------------------------
  const pubAviso = [];
  for (const inst of instituciones) {
    const aviso = await prisma.publicaciones.create({
      data: {
        tipo: "aviso", autor_usuario_id: inst.usuarioId, institucion_id: inst.id,
        titulo: "Bienvenidos al ciclo lectivo", fecha_publicacion: diaHora(-20),
        contenido: "Les damos la bienvenida. El calendario de actos y jornadas está disponible en la sección Calendario.",
      },
    });
    await prisma.publicacion_aula.createMany({ data: inst.aulas.map((a) => ({ publicacion_id: aviso.id, aula_id: a.id })) });
    pubAviso.push({ inst, aviso });
    const jornada = await prisma.publicaciones.create({
      data: {
        tipo: "aviso", autor_usuario_id: inst.usuarioId, institucion_id: inst.id, titulo: "Jornada institucional",
        fecha_publicacion: diaHora(-2), fecha_expiracion: diaHora(10),
        contenido: "Se recuerda que habrá una jornada institucional sin clases con los estudiantes.",
      },
    });
    await prisma.publicacion_aula.create({ data: { publicacion_id: jornada.id, aula_id: inst.aulas[0].id } });

    // Foro de la primera cursada con titular de la institución
    const cu = cursadas.find((c) => c.inst.id === inst.id && c.titular);
    const foro = await prisma.publicaciones.create({
      data: {
        tipo: "foro", autor_usuario_id: cu.titular.usuarioId, institucion_id: inst.id,
        titulo: `Consultas de ${cu.nombre}`, fecha_publicacion: diaHora(-5),
        contenido: "Espacio para consultas sobre la materia. Pueden dejar sus dudas acá.",
      },
    });
    await prisma.publicacion_aula.create({ data: { publicacion_id: foro.id, aula_id: cu.aula.id } });
    await prisma.publicaciones.create({
      data: {
        tipo: "comentario", autor_usuario_id: inst.usuarioId, institucion_id: inst.id, padre_id: foro.id,
        fecha_publicacion: diaHora(-4), contenido: "Recuerden revisar el programa antes de la primera evaluación.",
      },
    });
  }

  // Avisos automáticos de examen (publicación enlazada a la actividad)
  for (const { cu, examen } of examenes.slice(0, 5)) {
    const pub = await prisma.publicaciones.create({
      data: {
        tipo: "aviso", autor_usuario_id: cu.titular.usuarioId, institucion_id: cu.inst.id, actividad_id: examen.id,
        titulo: `Examen: ${cu.nombre}`, fecha_publicacion: diaHora(-1),
        contenido: `Se acerca la evaluación de ${cu.nombre} en ${cu.aula.nombre}.`,
      },
    });
    await prisma.publicacion_aula.create({ data: { publicacion_id: pub.id, aula_id: cu.aula.id } });
  }

  // ---- Eventos -------------------------------------------------------------------
  for (const inst of instituciones) {
    await prisma.eventos.createMany({
      data: [
        { ambito: "institucional", institucion_id: inst.id, tipo: "acto", titulo: "Acto escolar", descripcion: "Acto por fecha patria.", fecha_inicio: diaHora(5, 9), fecha_fin: diaHora(5, 11) },
        { ambito: "institucional", institucion_id: inst.id, tipo: "jornada", titulo: "Jornada institucional", descripcion: "Sin clases con estudiantes.", fecha_inicio: diaHora(10, 8), fecha_fin: diaHora(10, 17) },
        { ambito: "institucional", institucion_id: inst.id, tipo: "salida", titulo: "Salida educativa", descripcion: "Visita al museo de la ciudad.", fecha_inicio: diaHora(18, 9), fecha_fin: diaHora(18, 13) },
      ],
    });
  }
  for (const d of docentes) {
    await prisma.eventos.createMany({
      data: [
        { ambito: "personal", profesor_id: d.id, tipo: "turno_medico", titulo: "Control médico", fecha_inicio: diaHora(6, 15), fecha_fin: diaHora(6, 16) },
        { ambito: "personal", profesor_id: d.id, tipo: "otro", titulo: "Reunión de equipo", descripcion: "Reunión con colegas.", fecha_inicio: diaHora(8, 14), fecha_fin: diaHora(8, 15) },
      ],
    });
  }

  // ---- Ausencias y licencias ------------------------------------------------------
  const propias = (d) => cursadas.filter((c) => c.titular?.id === d.id);
  for (const [i, d] of docentes.entries()) {
    const cu = propias(d)[0];
    if (!cu) continue;
    const pub = await prisma.publicaciones.create({
      data: {
        tipo: "aviso", autor_usuario_id: d.usuarioId, institucion_id: cu.inst.id, titulo: "Clase recuperada",
        fecha_publicacion: diaHora(-6), contenido: "Se recuperarán los contenidos de la clase perdida.",
      },
    });
    await prisma.publicacion_aula.create({ data: { publicacion_id: pub.id, aula_id: cu.aula.id } });
    await prisma.ausencias_docente.create({
      data: {
        profesor_id: d.id, cursada_id: cu.id, fecha: dia(-7 - i), motivo: i % 2 ? "enfermedad" : "capacitacion",
        detalle: "Registrada por el docente.", contenidos_pendientes: "Repaso de la unidad 1.",
        recuperada: i === 0, publicacion_id: i === 0 ? pub.id : null,
      },
    });
  }

  const d1 = docentes[0];
  const cur1 = propias(d1).filter((c) => c.inst.id === instituciones[0].id);
  const instUsuario = instituciones[0].usuarioId;
  await prisma.licencias.create({
    data: {
      profesor_id: d1.id, institucion_id: instituciones[0].id, fecha_desde: dia(3), fecha_hasta: dia(5),
      motivo: "turno_medico", detalle: "Control anual",
      licencia_curso: { create: cur1.map((c) => ({ cursada_id: c.id })) },
    },
  });
  await prisma.licencias.create({
    data: {
      profesor_id: d1.id, institucion_id: instituciones[0].id, fecha_desde: dia(-10), fecha_hasta: dia(-10),
      motivo: "tramite", detalle: "Trámite personal", justificacion: "justificada", observacion: "Presentó comprobante",
      resuelta_por_usuario_id: instUsuario, fecha_resolucion: diaHora(-9),
      licencia_curso: {
        create: cur1.map((c, k) => (k === 0
          ? { cursada_id: c.id, resolucion: "suplente", suplente_profesor_id: colega.id }
          : { cursada_id: c.id, resolucion: "suspendida" })),
      },
    },
  });
  const d3 = docentes[2];
  const cur3 = propias(d3).filter((c) => c.inst.id === instituciones[2].id);
  await prisma.licencias.create({
    data: {
      profesor_id: d3.id, institucion_id: instituciones[2].id, fecha_desde: dia(-20), fecha_hasta: dia(-20),
      motivo: "personal", detalle: "Motivo personal", justificacion: "injustificada", observacion: "No avisó con anticipación",
      resuelta_por_usuario_id: instituciones[2].usuarioId, fecha_resolucion: diaHora(-19),
      licencia_curso: { create: cur3.slice(0, 1).map((c) => ({ cursada_id: c.id, resolucion: "suspendida" })) },
    },
  });
  const d4 = docentes[3];
  const cur4 = propias(d4).filter((c) => c.inst.id === instituciones[3].id);
  await prisma.licencias.create({
    data: {
      profesor_id: d4.id, institucion_id: instituciones[3].id, fecha_desde: dia(30), fecha_hasta: dia(120),
      motivo: "maternidad", detalle: "Licencia por maternidad",
      licencia_curso: { create: cur4.map((c) => ({ cursada_id: c.id })) },
    },
  });

  // ---- Solicitudes de cursada -------------------------------------------------
  const vacantes = cursadas.filter((c) => !c.titular);
  const respondida = diaHora(-3);
  await prisma.solicitudes_cursada.create({
    data: { cursada_id: vacantes[0].id, profesor_id: docentes[4].id, origen: "docente", tipo: "titular", estado: "pendiente", mensaje: "Me gustaría dictar esta materia." },
  });
  await prisma.solicitudes_cursada.create({
    data: {
      cursada_id: vacantes[1].id, profesor_id: docentes[0].id, origen: "docente", tipo: "suplente", estado: "rechazada",
      mensaje: "Disponible para suplencias.", fecha_respuesta: respondida, respondida_por: vacantes[1].inst.usuarioId,
    },
  });
  await prisma.solicitudes_cursada.create({
    data: { cursada_id: vacantes[2].id, profesor_id: docentes[1].id, origen: "institucion", tipo: "titular", estado: "pendiente", mensaje: "Te invitamos a dictar esta materia." },
  });
  await prisma.solicitudes_cursada.create({
    data: {
      cursada_id: vacantes[3].id, profesor_id: docentes[2].id, origen: "docente", tipo: "suplente", estado: "aceptada",
      mensaje: "Puedo cubrir suplencias.", fecha_respuesta: respondida, respondida_por: vacantes[3].inst.usuarioId,
    },
  });

  // ---- Notificaciones ---------------------------------------------------------
  const notifs = [];
  for (const d of docentes) {
    const inst = propias(d)[0]?.inst ?? instituciones[0];
    const av = pubAviso.find((p) => p.inst.id === inst.id);
    notifs.push(
      { usuario_id: d.usuarioId, tipo: "aviso", importancia: "normal", publicacion_id: av.aviso.id, titulo: "Nuevo aviso institucional", mensaje: av.aviso.titulo, enlace: "/docente/avisos" },
      { usuario_id: d.usuarioId, tipo: "sistema", importancia: "normal", titulo: "Bienvenido a la plataforma", mensaje: "Tu cuenta de prueba está lista.", leido: true, enviado: true },
      { usuario_id: d.usuarioId, tipo: "recordatorio", importancia: "alta", titulo: "Evaluación próxima", mensaje: "Tenés una evaluación programada esta semana." },
    );
    const ex = examenes.find((e) => e.cu.titular.id === d.id);
    if (ex) notifs.push({ usuario_id: d.usuarioId, tipo: "examen", importancia: "alta", actividad_id: ex.examen.id, titulo: "Examen próximo", mensaje: ex.examen.titulo });
  }
  for (const inst of instituciones) {
    notifs.push(
      { usuario_id: inst.usuarioId, tipo: "solicitud", importancia: "normal", titulo: "Solicitud de cursada pendiente", mensaje: "Hay solicitudes de docentes para revisar.", enlace: "/institucion/solicitudes" },
      { usuario_id: inst.usuarioId, tipo: "ausencia", importancia: "normal", titulo: "Ausencia de un docente", mensaje: "Se registró una ausencia." },
      { usuario_id: inst.usuarioId, tipo: "sistema", importancia: "normal", titulo: "Institución aprobada", mensaje: "Tu institución fue aprobada por el administrador.", leido: true, enviado: true },
    );
  }
  await prisma.notificaciones.createMany({ data: notifs });

  console.log("\nListo. Cuentas (usuario / contraseña):");
  for (let n = 1; n <= 5; n++) console.log(`  institucion${n}@${DOMINIO}  /  institucion${n}`);
  for (let n = 1; n <= 5; n++) console.log(`  docente${n}@${DOMINIO}  /  docente${n}`);
  console.log(`\nCargado: ${instituciones.length} instituciones, ${docentes.length} docentes, ${cursadas.length} cursadas, ${notifs.length} notificaciones.`);
  console.log("Estudiantes, matrículas, asistencias, notas y observaciones quedan vacíos para cargarlos desde la app.");
}

main()
  .catch((error) => {
    console.error("\nNo se pudo completar la carga:", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
