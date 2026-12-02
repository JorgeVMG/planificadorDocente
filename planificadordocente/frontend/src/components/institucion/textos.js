/**
 * TEXTOS PARA MOSTRAR (institución)
 * Terminología de la interfaz: "Curso" = 3° B (en la base, la tabla aulas);
 * "Materia" = lo que se dicta en ese curso (en la base, una cursada).
 * -----------------------------------------------------------------------------
 * La API usa los valores de la base ("manana", "miercoles"); la pantalla los
 * muestra con tildes y mayúsculas. Un solo lugar para esa traducción.
 */

export const NOMBRE_TURNO = { manana: "Mañana", tarde: "Tarde", noche: "Noche" };

export const DIAS = [
  { valor: "lunes", etiqueta: "Lunes", corto: "Lun" },
  { valor: "martes", etiqueta: "Martes", corto: "Mar" },
  { valor: "miercoles", etiqueta: "Miércoles", corto: "Mié" },
  { valor: "jueves", etiqueta: "Jueves", corto: "Jue" },
  { valor: "viernes", etiqueta: "Viernes", corto: "Vie" },
  { valor: "sabado", etiqueta: "Sábado", corto: "Sáb" },
];

export const DIA_CORTO = Object.fromEntries(DIAS.map((d) => [d.valor, d.corto]));

// Nivel educativo (de la institución y de cada curso). Mismos valores que
// NIVELES del backend. En la base "superior" es el terciario.
export const NOMBRE_NIVEL = {
  primario: "Primario",
  secundario: "Secundario",
  tecnico: "Técnico",
  superior: "Terciario",
  universitario: "Universitario",
};

// Tipo de gestión de la institución.
export const NOMBRE_GESTION = { publica: "Pública", privada: "Privada" };
