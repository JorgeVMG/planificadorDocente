/**
 * SEEDER DE DEMOSTRACIÓN: una plataforma con datos para mostrar y probar
 * -----------------------------------------------------------------------------
 * Carga, SIN BORRAR nada de lo que ya hay:
 *   - 10 instituciones aprobadas: 3 primarias, 3 secundarias (una técnica),
 *     2 terciarios y 2 universidades, con sus datos completos (domicilio,
 *     director/a, turnos...).
 *   - 3 cursos por institución (30 en total), cada uno con 4 materias y sus
 *     horarios, y entre 10 y 20 alumnos con nombre y apellido.
 *   - 30 docentes. Los primeros 20 ya tienen materias asignadas (2 cada uno; los
 *     primeros 5, además, una tercera en otra institución). Los últimos 10 no
 *     tienen ninguna: sirven para probar invitaciones y solicitudes.
 *   - Licencias de ejemplo de docente01 y docente02, una en cada estado
 *     (en trámite, justificada con suplente, injustificada, maternidad larga).
 *
 * CORREOS: todas las cuentas usan direcciones @miagenda.test (docente01@...,
 * institucion01@...). No existen en internet: las recibe MAILPIT, el servidor
 * de correo de prueba (ver .env.example). Bandeja: http://localhost:8025
 *
 * CÓMO USARLO (parado en backend/)
 *   1. Tener un superadmin:           node script/crear-superadmin.js
 *   2. Tener corridas las migraciones 007 y 010 (docs/007_datos_institucion.sql,
 *      docs/010_licencias.sql)
 *   3.                                node script/seed-demo.js
 *
 * REGLAS
 *   - Se puede correr varias veces: la institución o el docente cuyo email ya
 *     existe se saltea; una materia que ya tiene docente no se pisa.
 *   - Los nombres salen de listas fijas con un azar "con semilla": cada corrida
 *     genera exactamente los mismos datos.
 *   - Todas las cuentas tienen la misma contraseña de prueba (CLAVE).
 *
 * ⚠️ Es para desarrollo. No correr contra una base con datos reales.
 */

import "dotenv/config"; // carga DATABASE_URL antes de importar Prisma
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "../src/config/prisma.js";

const CLAVE = "Prueba2026!";
const DOMINIO = "miagenda.test";
const ANIO = Number(new Intl.DateTimeFormat("es-AR", { year: "numeric", timeZone: "America/Argentina/Buenos_Aires" }).format(new Date()));

const CURSOS_POR_INSTITUCION = 3;
const MATERIAS_POR_CURSO = 4;
const DOCENTES = 30;
const DOCENTES_CON_CURSO = 20;
const ALUMNOS_MINIMO = 10;
const ALUMNOS_MAXIMO = 20;

// =============================================================================
// AZAR CON SEMILLA: siempre da la misma secuencia (mulberry32)
// =============================================================================
let estadoAzar = 20261110;
function azar() {
  estadoAzar = (estadoAzar + 0x6d2b79f5) | 0;
  let t = Math.imul(estadoAzar ^ (estadoAzar >>> 15), 1 | estadoAzar);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const entero = (minimo, maximo) => minimo + Math.floor(azar() * (maximo - minimo + 1));
const elegir = (lista) => lista[Math.floor(azar() * lista.length)];
const dosCifras = (n) => String(n).padStart(2, "0");

// =============================================================================
// DATOS
// =============================================================================

const NOMBRES = [
  "Agustín", "Aldana", "Benjamín", "Brisa", "Camila", "Catalina", "Dante", "Delfina", "Emilia", "Emiliano",
  "Facundo", "Florencia", "Franco", "Guadalupe", "Gonzalo", "Ignacio", "Isabella", "Joaquín", "Josefina", "Juan Cruz",
  "Julieta", "Lautaro", "Lourdes", "Lucas", "Lucía", "Luciano", "Malena", "Martina", "Mateo", "Matías",
  "Micaela", "Milagros", "Nahuel", "Nicolás", "Olivia", "Pilar", "Ramiro", "Renata", "Rocío", "Santiago",
  "Santino", "Sofía", "Thiago", "Tomás", "Valentina", "Valentín", "Victoria", "Ximena", "Zoe", "Bautista",
];

const APELLIDOS = [
  "Acosta", "Aguirre", "Álvarez", "Benítez", "Cabrera", "Campos", "Cardozo", "Castro", "Correa", "Díaz",
  "Domínguez", "Fernández", "Figueroa", "Flores", "García", "Giménez", "Godoy", "Gómez", "González", "Gutiérrez",
  "Herrera", "Ledesma", "López", "Luna", "Martínez", "Medina", "Molina", "Morales", "Navarro", "Núñez",
  "Ojeda", "Ortiz", "Paz", "Peralta", "Pereyra", "Pérez", "Quiroga", "Ramírez", "Ríos", "Rodríguez",
  "Rojas", "Romero", "Ruiz", "Sánchez", "Silva", "Sosa", "Suárez", "Torres", "Vega", "Villalba",
];

const MATERIAS = {
  primario: ["Matemática", "Prácticas del Lenguaje", "Ciencias Naturales", "Ciencias Sociales", "Educación Física", "Inglés"],
  secundario: ["Matemática", "Lengua y Literatura", "Historia", "Geografía", "Biología", "Inglés", "Física", "Química"],
  tecnico: ["Matemática", "Lengua y Literatura", "Física", "Dibujo Técnico", "Taller", "Electrotecnia", "Inglés"],
  superior: ["Pedagogía", "Didáctica General", "Psicología Educacional", "Práctica Profesional Docente", "Historia de la Educación", "Sociología de la Educación"],
  universitario: ["Álgebra", "Análisis Matemático", "Introducción a la Programación", "Estadística", "Física", "Inglés Técnico"],
};

// Instituciones FICTICIAS (los nombres, domicilios y autoridades son inventados).
// cursos: [nombre, turno]. Tienen que ser CURSOS_POR_INSTITUCION por institución.
const INSTITUCIONES = [
  {
    nombre: "Escuela Primaria N° 901 Los Coihues", nivel: "primario", tipo: "publica",
    direccion: "Los Coihues 245", localidad: "Neuquén", codigoPostal: "8300",
    director: "Mirta Graciela Saavedra", vicedirector: "Oscar Daniel Painemal", secretario: "Laura Beatriz Curruhuinca",
    turnos: "manana,tarde", modalidad: "Jornada simple", anioFundacion: 1972,
    cursos: [["1° A", "manana"], ["4° A", "manana"], ["6° B", "tarde"]],
  },
  {
    nombre: "Escuela Primaria N° 902 Río Limay", nivel: "primario", tipo: "publica",
    direccion: "Av. del Trabajador 1180", localidad: "Plottier", codigoPostal: "8316",
    director: "Héctor Rubén Antiñir", vicedirector: "Silvia Noemí Bustos", secretario: "Carina Elizabeth Fuentes",
    turnos: "manana,tarde", modalidad: "Jornada simple", anioFundacion: 1984,
    cursos: [["2° A", "manana"], ["3° B", "tarde"], ["7° A", "manana"]],
  },
  {
    nombre: "Colegio Primario Nuestra Señora del Valle", nivel: "primario", tipo: "privada",
    direccion: "Belgrano 560", localidad: "Centenario", codigoPostal: "8309",
    director: "María Inés Etcheverry", vicedirector: "Pablo Andrés Lorenzo", secretario: "Gabriela Soledad Mansilla",
    turnos: "manana", modalidad: "Jornada extendida", anioFundacion: 1998,
    cursos: [["1° A", "manana"], ["3° A", "manana"], ["5° A", "manana"]],
  },
  {
    nombre: "C.P.E.M. N° 910 Confluencia", nivel: "secundario", tipo: "publica",
    direccion: "Leloir 881", localidad: "Neuquén", codigoPostal: "8300",
    director: "Jorge Alberto Millán", vicedirector: "Patricia Mónica Cayuqueo", secretario: "Néstor Fabián Inostroza",
    turnos: "manana,tarde", modalidad: "Bachiller en Ciencias Naturales", anioFundacion: 1989,
    cursos: [["1° A", "manana"], ["3° B", "tarde"], ["5° A", "manana"]],
  },
  {
    nombre: "C.P.E.M. N° 911 Valle Medio", nivel: "secundario", tipo: "publica",
    direccion: "San Martín 1425", localidad: "Cutral Co", codigoPostal: "8322",
    director: "Susana Elvira Ñancucheo", vicedirector: "Marcelo Javier Tropan", secretario: "Verónica Andrea Sepúlveda",
    turnos: "manana,tarde,noche", modalidad: "Bachiller en Economía y Administración", anioFundacion: 1993,
    cursos: [["2° A", "manana"], ["4° A", "tarde"], ["5° B", "noche"]],
  },
  {
    nombre: "E.P.E.T. N° 920 Ingeniero Huergo", nivel: "tecnico", tipo: "publica",
    direccion: "Ruta 22 km 1224", localidad: "Plaza Huincul", codigoPostal: "8318",
    director: "Raúl Ernesto Colipán", vicedirector: "Claudia Marcela Vergara", secretario: "Diego Hernán Quilaqueo",
    turnos: "manana,tarde", modalidad: "Técnico en Electromecánica", anioFundacion: 1968,
    cursos: [["1° A", "manana"], ["3° A", "manana"], ["6° A", "tarde"]],
  },
  {
    nombre: "Instituto de Formación Docente N° 930", nivel: "superior", tipo: "publica",
    direccion: "Sarmiento 310", localidad: "Zapala", codigoPostal: "8340",
    director: "Norma Beatriz Huenchul", vicedirector: "Fernando Ariel Catrileo", secretario: "Analía Verónica Puel",
    turnos: "tarde,noche", modalidad: "Profesorados de Educación Primaria e Inicial", anioFundacion: 1979,
    cursos: [["1° año Prof. de Educación Primaria", "tarde"], ["2° año Prof. de Educación Primaria", "noche"], ["1° año Prof. de Educación Inicial", "tarde"]],
  },
  {
    nombre: "Instituto Superior Tecnológico Confluencia", nivel: "superior", tipo: "privada",
    direccion: "Av. Argentina 1650", localidad: "Neuquén", codigoPostal: "8300",
    director: "Gustavo Adolfo Marillán", vicedirector: "Lorena Paola Zúñiga", secretario: "Cristian Eduardo Namuncurá",
    turnos: "noche", modalidad: "Tecnicaturas superiores", anioFundacion: 2004,
    cursos: [["1° año Tec. en Desarrollo de Software", "noche"], ["2° año Tec. en Desarrollo de Software", "noche"], ["1° año Tec. en Administración", "noche"]],
  },
  {
    nombre: "Universidad del Limay", nivel: "universitario", tipo: "publica",
    direccion: "Buenos Aires 1400", localidad: "Neuquén", codigoPostal: "8300",
    director: "Dra. Alicia Mabel Rosenfeld", vicedirector: "Dr. Ricardo Omar Pichún", secretario: "Lic. Mariana Celeste Avendaño",
    turnos: "manana,tarde,noche", modalidad: "Facultad de Informática", anioFundacion: 1971,
    cursos: [["1° año Lic. en Sistemas — Comisión A", "manana"], ["1° año Lic. en Sistemas — Comisión B", "noche"], ["2° año Lic. en Sistemas", "tarde"]],
  },
  {
    nombre: "Universidad Patagónica del Valle", nivel: "universitario", tipo: "privada",
    direccion: "Roca 955", localidad: "Cipolletti", provincia: "Río Negro", codigoPostal: "8324",
    director: "Dr. Esteban Luis Garrido", vicedirector: "Mg. Paula Andrea Coliqueo", secretario: "Cdor. Martín Ezequiel Barros",
    turnos: "tarde,noche", modalidad: "Facultad de Ingeniería", anioFundacion: 1995,
    cursos: [["1° año Ingeniería Industrial", "tarde"], ["2° año Ingeniería Industrial", "noche"], ["1° año Ingeniería Civil", "tarde"]],
  },
];

// Horarios de una materia según su posición (0 a 3) dentro del curso: dos
// bloques de una hora por semana. Armados para que NO se superpongan entre las
// 4 materias de un curso, ni entre las materias que le tocan a un mismo docente.
const HORA_BASE = { manana: 8, tarde: 13, noche: 18 };
const BLOQUES = [
  [["lunes", 0], ["miercoles", 1]],
  [["martes", 0], ["jueves", 1]],
  [["miercoles", 0], ["viernes", 1]],
  [["jueves", 0], ["lunes", 1]],
];
// Prisma representa una columna TIME como un Date del 1/1/1970 en UTC.
const hora = (h) => new Date(`1970-01-01T${dosCifras(h)}:00:00.000Z`);

// =============================================================================
// CARGA
// =============================================================================

async function controlesPrevios() {
  const superadmin = await prisma.usuarios.findFirst({ where: { tipo_usuario: "superadmin" }, select: { id: true } });
  if (!superadmin) throw new Error("No hay superadmin. Creá uno primero: node script/crear-superadmin.js");

  const columna = await prisma.$queryRaw`SHOW COLUMNS FROM instituciones LIKE 'director'`;
  if (columna.length === 0) {
    throw new Error("Falta la migración 007 (docs/007_datos_institucion.sql). Corréla y después: npx prisma generate");
  }
  for (const institucion of INSTITUCIONES) {
    if (institucion.cursos.length !== CURSOS_POR_INSTITUCION) throw new Error(`${institucion.nombre}: tiene que tener ${CURSOS_POR_INSTITUCION} cursos`);
  }
  return superadmin.id;
}

/** Entre 10 y 20 alumnos con nombre y apellido, sin repetir la combinación dentro del curso. */
function generarAlumnos() {
  const cantidad = entero(ALUMNOS_MINIMO, ALUMNOS_MAXIMO);
  const vistos = new Set();
  const alumnos = [];
  while (alumnos.length < cantidad) {
    const alumno = { nombre: elegir(NOMBRES), apellido: elegir(APELLIDOS) };
    const clave = `${alumno.apellido}|${alumno.nombre}`;
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    alumnos.push(alumno);
  }
  return alumnos.sort((a, b) => a.apellido.localeCompare(b.apellido, "es") || a.nombre.localeCompare(b.nombre, "es"));
}

/**
 * Crea una institución con sus cursos, materias, horarios y alumnos.
 * Todo en UNA transacción: si algo falla, no queda una institución a medias.
 * Los alumnos se generan ANTES (aunque la institución ya exista) para que el
 * azar con semilla avance igual en todas las corridas.
 */
async function sembrarInstitucion(datos, indice, superadminId, password_hash) {
  const email = `institucion${dosCifras(indice + 1)}@${DOMINIO}`;
  const alumnosPorCurso = datos.cursos.map(() => generarAlumnos());
  // 4 materias del nivel por curso, rotando la lista para que no todos tengan las mismas.
  const lista = MATERIAS[datos.nivel];
  const materiasPorCurso = datos.cursos.map((_, c) =>
    Array.from({ length: MATERIAS_POR_CURSO }, (_, k) => lista[(c + k) % lista.length])
  );

  const existente = await prisma.usuarios.findUnique({ where: { email }, select: { id: true } });
  if (existente) return { email, creada: false, alumnos: 0 };

  await prisma.$transaction(
    async (tx) => {
      const usuario = await tx.usuarios.create({ data: { email, password_hash, tipo_usuario: "institucion" } });
      const institucion = await tx.instituciones.create({
        data: {
          usuario_id: usuario.id,
          creada_por: superadminId,
          nombre: datos.nombre,
          cue: `9000000${dosCifras(indice + 1)}`, // 9 dígitos, de fantasía
          tipo: datos.tipo,
          nivel: datos.nivel,
          estado: "aprobada",
          direccion: datos.direccion,
          localidad: datos.localidad,
          provincia: datos.provincia ?? "Neuquén",
          codigo_postal: datos.codigoPostal,
          telefono: `299 44${dosCifras(indice + 10)}-${1000 + indice * 111}`,
          email_contacto: `secretaria${dosCifras(indice + 1)}@${DOMINIO}`,
          director: datos.director,
          vicedirector: datos.vicedirector,
          secretario: datos.secretario,
          modalidad: datos.modalidad,
          turnos: datos.turnos,
          anio_fundacion: datos.anioFundacion,
          resena: `${datos.nombre} es una institución de prueba cargada por el seeder de demostración.`,
        },
      });

      for (const [c, [nombreCurso, turno]] of datos.cursos.entries()) {
        const aula = await tx.aulas.create({
          data: {
            institucion_id: institucion.id,
            nombre: nombreCurso,
            nivel: datos.nivel,
            turno,
            anio_lectivo: ANIO,
            codigo_publico: randomBytes(5).toString("hex"), // link y QR del mural público
          },
        });

        for (const [k, nombreMateria] of materiasPorCurso[c].entries()) {
          const materia = await tx.materias.upsert({
            where: { institucion_id_nombre: { institucion_id: institucion.id, nombre: nombreMateria } },
            update: {},
            create: { institucion_id: institucion.id, nombre: nombreMateria },
          });
          await tx.cursadas.create({
            data: {
              institucion_id: institucion.id,
              aula_id: aula.id,
              materia_id: materia.id,
              codigo_invitacion: randomBytes(9).toString("base64url"),
              horarios: {
                create: BLOQUES[k].map(([dia, corrimiento]) => ({
                  dia_semana: dia,
                  hora_inicio: hora(HORA_BASE[turno] + corrimiento),
                  hora_fin: hora(HORA_BASE[turno] + corrimiento + 1),
                })),
              },
            },
          });
        }

        for (const alumno of alumnosPorCurso[c]) {
          const estudiante = await tx.estudiantes.create({
            data: { institucion_id: institucion.id, nombre: alumno.nombre, apellido: alumno.apellido },
          });
          await tx.matriculas.create({
            data: {
              institucion_id: institucion.id,
              estudiante_id: estudiante.id,
              aula_id: aula.id,
              fecha_alta: new Date(Date.UTC(ANIO, 2, 1)), // 1 de marzo: inicio del ciclo lectivo
            },
          });
        }
      }
    },
    { timeout: 120000, maxWait: 20000 } // son muchas inserciones: el límite por defecto (5 s) no alcanza
  );

  return { email, creada: true, alumnos: alumnosPorCurso.reduce((total, lista) => total + lista.length, 0) };
}

/** Crea la cuenta y el perfil de un docente (si su email todavía no existe). */
async function sembrarDocente(indice, password_hash) {
  const numero = indice + 1;
  const email = `docente${dosCifras(numero)}@${DOMINIO}`;
  // Nombres fijos por posición (sin azar): el docente 7 es siempre la misma persona.
  const nombre = NOMBRES[(indice * 7 + 3) % NOMBRES.length];
  const apellido = APELLIDOS[(indice * 11 + 5) % APELLIDOS.length];

  const existente = await prisma.usuarios.findUnique({ where: { email }, select: { id: true } });
  if (existente) {
    const profesor = await prisma.profesores.findUnique({ where: { usuario_id: existente.id }, select: { id: true } });
    if (!profesor) throw new Error(`El email ${email} ya existe pero no es de un docente`);
    return { email, nombre, apellido, profesorId: profesor.id, creado: false };
  }

  const profesor = await prisma.$transaction(async (tx) => {
    const usuario = await tx.usuarios.create({ data: { email, password_hash, tipo_usuario: "profesor" } });
    return tx.profesores.create({
      data: {
        usuario_id: usuario.id,
        nombre,
        apellido,
        dni: String(41000000 + numero), // de fantasía; es único en la tabla
        telefono: `299 5${dosCifras(numero)}-${4000 + numero * 37}`,
      },
      select: { id: true },
    });
  });
  return { email, nombre, apellido, profesorId: profesor.id, creado: true };
}

/**
 * Qué materias le tocan a cada uno de los primeros 20 docentes.
 * Devuelve [institución (0-9), curso (0-2), materia (0-3)].
 *   - Docentes 1 a 10: en "su" institución, la materia 0 del curso 0 y la 2 del curso 1.
 *   - Docentes 11 a 20: lo mismo con las materias 1 y 3.
 *   - Docentes 1 a 5: además, la materia 1 del curso 2 de la institución SIGUIENTE
 *     (un docente que trabaja en dos escuelas).
 * Con los BLOQUES de arriba, ninguna combinación se superpone en el horario.
 */
function materiasDelDocente(indice) {
  const institucion = indice % INSTITUCIONES.length;
  const segundaTanda = indice >= INSTITUCIONES.length;
  const asignadas = [
    [institucion, 0, segundaTanda ? 1 : 0],
    [institucion, 1, segundaTanda ? 3 : 2],
  ];
  if (indice < 5) asignadas.push([(institucion + 1) % INSTITUCIONES.length, 2, 1]);
  return asignadas;
}

/** Deja al docente como titular de una materia, igual que cuando la institución acepta una solicitud. */
async function asignar(profesorId, [i, c, k]) {
  const datos = INSTITUCIONES[i];
  const lista = MATERIAS[datos.nivel];
  const cursada = await prisma.cursadas.findFirst({
    where: {
      // cursadas no tiene relación directa con instituciones: se llega por el curso (aulas).
      aulas: {
        nombre: datos.cursos[c][0],
        turno: datos.cursos[c][1],
        anio_lectivo: ANIO,
        instituciones: { usuarios_instituciones_usuario_idTousuarios: { email: `institucion${dosCifras(i + 1)}@${DOMINIO}` } },
      },
      materias: { nombre: lista[(c + k) % lista.length] },
    },
    select: { id: true, institucion_id: true, profesor_id: true },
  });
  if (!cursada) return "no encontrada";
  if (cursada.profesor_id === profesorId) return "ya asignada";
  if (cursada.profesor_id !== null) return "ocupada";

  await prisma.$transaction(async (tx) => {
    // 1) Vínculo docente ↔ institución (lo exige la clave foránea de cursadas).
    await tx.institucion_profesor.upsert({
      where: { institucion_id_profesor_id: { institucion_id: cursada.institucion_id, profesor_id: profesorId } },
      create: { institucion_id: cursada.institucion_id, profesor_id: profesorId, fecha_inicio: new Date(Date.UTC(ANIO, 2, 1)) },
      update: {},
    });
    // 2) Titular de la materia.
    await tx.cursadas.update({ where: { id: cursada.id }, data: { profesor_id: profesorId } });
  });
  return "asignada";
}

// =============================================================================
// LICENCIAS DE EJEMPLO (migración 010): una en cada estado
// =============================================================================
const MARCA_LICENCIA = "Licencia de demostración";

/** "AAAA-MM-DD" de hoy (Argentina) + n días, como Date de columna DATE. */
function diaDesdeHoy(n) {
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
  const fecha = new Date(`${hoy}T00:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() + n);
  return fecha;
}

/**
 * Para docente01 y docente02 (los dos tienen materias):
 *   - pendiente que empieza en 3 días (dos cursos)
 *   - justificada hace 10 días, con suplente de la plataforma en un curso y clase suspendida en otro
 *   - injustificada hace 20 días, clase suspendida
 *   - licencia por maternidad de 3 meses que empieza en 10 días (docente02), sin resolver
 * Se saltea si el docente ya tiene licencias de demostración.
 */
async function sembrarLicencias() {
  let creadas = 0;
  for (const numero of ["01", "02"]) {
    const profesor = await prisma.profesores.findFirst({
      where: { usuarios: { email: `docente${numero}@${DOMINIO}` } },
      select: { id: true, cursadas_cursadas_profesor_idToprofesores: { select: { id: true, institucion_id: true }, orderBy: { id: "asc" } } },
    });
    if (!profesor) continue;
    const yaTiene = await prisma.licencias.count({ where: { profesor_id: profesor.id, detalle: { startsWith: MARCA_LICENCIA } } });
    if (yaTiene > 0) continue;

    const cursadas = profesor.cursadas_cursadas_profesor_idToprofesores;
    if (cursadas.length === 0) continue;
    const institucionId = cursadas[0].institucion_id;
    const deEsa = cursadas.filter((c) => c.institucion_id === institucionId).map((c) => c.id);
    const institucion = await prisma.instituciones.findUnique({ where: { id: institucionId }, select: { usuario_id: true } });
    const colega = await prisma.institucion_profesor.findFirst({
      where: { institucion_id: institucionId, profesor_id: { not: profesor.id } },
      select: { profesor_id: true },
    });

    const crear = (datos, cursos) =>
      prisma.licencias.create({
        data: { profesor_id: profesor.id, institucion_id: institucionId, ...datos, licencia_curso: { create: cursos } },
      });

    if (numero === "01") {
      await crear(
        { fecha_desde: diaDesdeHoy(3), fecha_hasta: diaDesdeHoy(5), motivo: "turno_medico", detalle: `${MARCA_LICENCIA}: control anual` },
        deEsa.map((id) => ({ cursada_id: id }))
      );
      await crear(
        {
          fecha_desde: diaDesdeHoy(-10),
          fecha_hasta: diaDesdeHoy(-10),
          motivo: "tramite",
          detalle: MARCA_LICENCIA,
          justificacion: "justificada",
          observacion: "Presentó el comprobante",
          resuelta_por_usuario_id: institucion.usuario_id,
          fecha_resolucion: new Date(),
        },
        deEsa.map((id, i) =>
          i === 0
            ? colega
              ? { cursada_id: id, resolucion: "suplente", suplente_profesor_id: colega.profesor_id }
              : { cursada_id: id, resolucion: "suplente", suplente_nombre: "Laura Pérez" }
            : { cursada_id: id, resolucion: "suspendida" }
        )
      );
      await crear(
        {
          fecha_desde: diaDesdeHoy(-20),
          fecha_hasta: diaDesdeHoy(-20),
          motivo: "personal",
          detalle: MARCA_LICENCIA,
          justificacion: "injustificada",
          observacion: "No avisó con anticipación",
          resuelta_por_usuario_id: institucion.usuario_id,
          fecha_resolucion: new Date(),
        },
        [{ cursada_id: deEsa[0], resolucion: "suspendida" }]
      );
      creadas += 3;
    } else {
      await crear(
        { fecha_desde: diaDesdeHoy(10), fecha_hasta: diaDesdeHoy(100), motivo: "maternidad", detalle: MARCA_LICENCIA },
        deEsa.map((id) => ({ cursada_id: id }))
      );
      creadas += 1;
    }
  }
  return creadas;
}

async function main() {
  const superadminId = await controlesPrevios();
  // Un solo hash para todas las cuentas: bcrypt tarda ~100 ms por hash a propósito.
  const password_hash = await bcrypt.hash(CLAVE, 10);

  console.log(`\nINSTITUCIONES (año lectivo ${ANIO})`);
  let alumnos = 0;
  for (const [i, datos] of INSTITUCIONES.entries()) {
    const resultado = await sembrarInstitucion(datos, i, superadminId, password_hash);
    alumnos += resultado.alumnos;
    console.log(`  ${resultado.creada ? "creada   " : "ya estaba"}  ${resultado.email}  ${datos.nombre}${resultado.creada ? `  (${resultado.alumnos} alumnos)` : ""}`);
  }

  console.log("\nDOCENTES");
  let asignadas = 0;
  for (let d = 0; d < DOCENTES; d++) {
    const docente = await sembrarDocente(d, password_hash);
    const detalle = [];
    if (d < DOCENTES_CON_CURSO) {
      for (const destino of materiasDelDocente(d)) {
        const estado = await asignar(docente.profesorId, destino);
        if (estado === "asignada") asignadas += 1;
        detalle.push(estado);
      }
    }
    const materias = d < DOCENTES_CON_CURSO ? `materias: ${detalle.join(", ")}` : "sin materias (para probar invitaciones)";
    console.log(`  ${docente.creado ? "creado   " : "ya estaba"}  ${docente.email}  ${docente.apellido}, ${docente.nombre}  →  ${materias}`);
  }

  const licencias = await sembrarLicencias();
  console.log(`\nLICENCIAS: ${licencias} de demostración (docente01 y docente02; requiere la migración 010)`);

  console.log(`\nListo: ${alumnos} alumnos nuevos y ${asignadas} materias asignadas en esta corrida.`);
  console.log(`Contraseña de TODAS las cuentas de prueba: ${CLAVE}`);
  console.log(`  Instituciones: institucion01@${DOMINIO} … institucion${dosCifras(INSTITUCIONES.length)}@${DOMINIO}`);
  console.log(`  Docentes:      docente01@${DOMINIO} … docente${DOCENTES}@${DOMINIO}  (del 01 al ${DOCENTES_CON_CURSO}, con materias)`);
  console.log("Los correos que la plataforma les mande llegan a Mailpit: http://localhost:8025\n");
}

main()
  .catch((error) => {
    console.error("\nNo se pudo completar la carga:", error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect()); // cierra el pool para que el script termine
