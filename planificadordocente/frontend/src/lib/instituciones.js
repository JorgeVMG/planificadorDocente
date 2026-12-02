/**
 * IDENTIDAD VISUAL DE CADA INSTITUCIÓN (color y marca)
 * -----------------------------------------------------------------------------
 * Muchos docentes llevan una carpeta distinta por escuela. En "Mis aulas" cada
 * institución se dibuja como esa carpeta: un lomo de color con su número.
 *
 *   colorDeInstitucion(id)    → { solido, suave }  siempre el mismo para la misma escuela
 *   marcaDeInstitucion(nombre) → "901", "20" o "CS" (lo que va escrito en el lomo)
 *
 * El color sale del id de la institución (no del orden en la lista): así una
 * escuela conserva su color aunque se agreguen o se filtren otras, y se puede
 * reusar en otras pantallas (por ejemplo, la Agenda).
 * El celeste (--celeste) queda para las acciones: no está en esta paleta.
 *
 * Sin "use client" ni "server-only": lo usan componentes de los dos lados.
 */

// Seis tonos bien distintos entre sí. "solido" se lee sobre blanco y lleva
// texto blanco encima; "suave" es el fondo de los horarios de las tarjetas.
// Ordenados para que dos ids seguidos no caigan en tonos parecidos (frío,
// cálido, frío...): con pocas escuelas, las primeras siempre se distinguen.
const PALETA = [
  { nombre: "pino", solido: "#0f766e", suave: "#e3f3f0" },
  { nombre: "frambuesa", solido: "#be185d", suave: "#fbe8f1" },
  { nombre: "indigo", solido: "#4338ca", suave: "#ebe9fb" },
  { nombre: "mostaza", solido: "#a16207", suave: "#faf1dc" },
  { nombre: "ciruela", solido: "#7e22ce", suave: "#f3eafb" },
  { nombre: "musgo", solido: "#4d7c0f", suave: "#ecf4e0" },
];

/** Un número estable a partir del id (o del nombre, si el id no llegó). */
function semilla(clave) {
  const texto = String(clave ?? "");
  if (/^\d+$/.test(texto)) return Number(texto);
  let total = 0;
  for (const letra of texto) total = (total * 31 + letra.codePointAt(0)) % 100003;
  return total;
}

export function colorDeInstitucion(clave) {
  return PALETA[semilla(clave) % PALETA.length];
}

// Palabras que no sirven para reconocer a la escuela.
const GENERICAS = new Set([
  "escuela", "colegio", "instituto", "centro", "jardin", "jardín", "provincial", "municipal",
  "primaria", "secundaria", "tecnica", "técnica", "superior", "de", "del", "la", "el", "los",
  "las", "y", "n", "nº", "n°", "nro", "nro.", "cpem", "epet", "cet", "ipet", "isfd",
]);

/**
 * Lo que se escribe en el lomo:
 *   "Escuela Primaria N° 901 Los Coihues" → "901"
 *   "EPET 20"                              → "20"
 *   "Colegio San Martín"                   → "SM"
 */
export function marcaDeInstitucion(nombre) {
  const texto = String(nombre ?? "").trim();
  const numero = texto.match(/\d{1,4}/);
  if (numero) return numero[0];
  const iniciales = texto
    .split(/\s+/)
    .filter((palabra) => !GENERICAS.has(palabra.toLowerCase()))
    .map((palabra) => palabra[0]?.toUpperCase())
    .filter(Boolean)
    .slice(0, 2)
    .join("");
  return iniciales || texto[0]?.toUpperCase() || "?";
}
