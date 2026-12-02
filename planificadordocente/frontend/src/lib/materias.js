/**
 * CATÁLOGO BASE DE MATERIAS POR NIVEL
 * -----------------------------------------------------------------------------
 * Nota de la cátedra: "revisar si las materias no deberían estar estructuradas
 * (lista select)". En vez de escribir la materia a mano, la institución la
 * elige de esta lista (más las que ya usa en otros cursos). Para los casos
 * especiales queda la opción "Otra…".
 *
 * Son nombres orientativos del diseño curricular argentino; cada grupo puede
 * ajustarlos. Las claves son los valores de NOMBRE_NIVEL (textos.js).
 */

const COMUNES_SECUNDARIO = [
  "Biología",
  "Educación Artística",
  "Educación Física",
  "Física",
  "Formación Ética y Ciudadana",
  "Geografía",
  "Historia",
  "Inglés",
  "Lengua y Literatura",
  "Matemática",
  "Química",
];

export const MATERIAS_POR_NIVEL = {
  primario: [
    "Ciencias Naturales",
    "Ciencias Sociales",
    "Educación Artística",
    "Educación Física",
    "Educación Tecnológica",
    "Formación Ética y Ciudadana",
    "Inglés",
    "Matemática",
    "Prácticas del Lenguaje",
  ],
  secundario: [...COMUNES_SECUNDARIO, "Economía", "Filosofía", "Psicología", "Tecnología"],
  tecnico: [
    ...COMUNES_SECUNDARIO,
    "Dibujo Técnico",
    "Electrotecnia",
    "Taller",
    "Tecnología de los Materiales",
  ],
  superior: [
    "Didáctica General",
    "Filosofía",
    "Historia de la Educación",
    "Investigación Educativa",
    "Pedagogía",
    "Práctica Profesional Docente",
    "Psicología Educacional",
    "Sociología de la Educación",
    "TIC aplicadas a la Educación",
  ],
  // Cada carrera tiene su plan: acá van solo las materias comunes de los
  // primeros años. El resto se carga en "Materias de la institución".
  universitario: [
    "Álgebra",
    "Análisis Matemático",
    "Estadística",
    "Física",
    "Inglés Técnico",
    "Introducción a la Programación",
    "Metodología de la Investigación",
    "Química",
  ],
};