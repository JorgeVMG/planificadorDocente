/**
 * SISTEMA DE DISEÑO
 * -----------------------------------------------------------------------------
 * Todo valor visual de la app sale de acá. Ninguna pantalla escribe un color o
 * un tamaño en línea, porque en cuanto hay dos pantallas hay dos versiones del
 * mismo azul y a las dos semanas la app se ve distinta en cada lado.
 *
 * Estructura en tres capas:
 *
 *   1. Rampas      — la paleta cruda. No se usa directamente en las pantallas.
 *   2. Tokens      — nombres con intención (fondo, texto, primario). Es lo que
 *                    consumen los componentes.
 *   3. Escalas     — espacio, radio, tipografía y elevación.
 *
 * Cambiar la marca se hace acá. Los colores hexadecimales de la app no están
 * en ningún otro archivo.
 */

/* ---------------------------------------------------------------- 1. RAMPAS */

export const rampas = {
  // Escala sky de Tailwind, compartida con los botones, enlaces y estados de
  // foco de la versión web.
  azul: {
    50: "#f0f9ff",
    100: "#e0f2fe",
    200: "#bae6fd",
    300: "#7dd3fc",
    400: "#38bdf8",
    500: "#0ea5e9",
    600: "#0284c7",
    700: "#0369a1",
    800: "#075985",
    900: "#0c4a6e",
  },

  // Escala zinc de Tailwind, usada para texto, bordes y superficies en la web.
  pizarra: {
    0: "#ffffff",
    50: "#fafafa",
    100: "#f4f4f5",
    200: "#e4e4e7",
    300: "#d4d4d8",
    400: "#a1a1aa",
    500: "#71717a",
    600: "#52525b",
    700: "#3f3f46",
    800: "#27272a",
    900: "#18181b",
  },

  // Acento cálido. Se usa poco y a propósito: marcar lo que requiere atención
  // (un pendiente, un cambio de contraseña) sin competir con el azul.
  ambar: {
    50: "#fdf6e7",
    100: "#f9e9c2",
    500: "#b07708",
    600: "#8d5c05",
    700: "#6b4604",
  },

  // Estados. El rojo es de error, el verde de confirmación. No se usan para
  // decorar.
  success: { 50: "#e7f4ec", 600: "#1b6b3a", 700: "#14532c" },
  danger: { 50: "#fdecea", 600: "#b3261e", 700: "#8c1d18" },
};

/* ------------------------------------------------------- 2. TOKENS DE USO */

export const colores = {
  // Superficies
  fondo: "#f5f7f9",
  superficie: rampas.pizarra[0],
  superficieHundida: rampas.pizarra[100],

  // Texto
  texto: rampas.pizarra[900],
  textoSecundario: rampas.pizarra[600],
  textoTenue: rampas.pizarra[500],
  textoInvertido: rampas.pizarra[0],

  // Marca
  primario: "#0369a1",
  primarioOscuro: "#075985",
  primarioSuave: rampas.azul[50],
  primarioBorde: rampas.azul[200],

  // Bordes
  borde: rampas.pizarra[200],
  bordeFuerte: rampas.pizarra[300],
  bordeEnfocado: rampas.azul[500],

  // Semánticos
  success: rampas.success[600],
  successFondo: rampas.success[50],
  danger: rampas.danger[600],
  dangerOscuro: rampas.danger[700],
  dangerFondo: rampas.danger[50],
  aviso: rampas.ambar[600],
  avisoFondo: rampas.ambar[50],

  // Interactivos
  deshabilitado: rampas.pizarra[300],
  presionado: rampas.azul[800],

  // Degradado del encabezado de marca, del azul 700 al 900.
  marcaDegradado: [rampas.azul[700], rampas.azul[900]],

  // Superficies del panel web: barra lateral tinta y pestaña sobre la hoja.
  tinta: "#12344d",
  tintaSuave: "#1f4a69",
  hoja: "#f5f7f9",
  renglon: "#dbe3ea",
};

/* ----------------------------------------------------------- 3. ESCALAS */

export const espaciado = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
};

export const radio = {
  sm: 6,
  md: 10,
  lg: 14,
  xl: 20,
  full: 999,
};

/**
 * Escala tipográfica. Los cuerpos de texto arrancan en 15 y no en 16 a
 * propósito: 15 es el mínimo que sigue siendo cómodo de leer, y deja sitio
 * para dos cuerpos de texto distintos (16 para contenido, 15 para secundario)
 * sin que uno de los dos se vea «más grande» por error y no por jerarquía.
 */
export const tipografia = {
  display: { fontSize: 32, lineHeight: 38, fontWeight: "700", letterSpacing: -0.6 },
  titulo: { fontSize: 24, lineHeight: 30, fontWeight: "700", letterSpacing: -0.4 },
  subtitulo: { fontSize: 19, lineHeight: 26, fontWeight: "600", letterSpacing: -0.2 },
  cuerpo: { fontSize: 16, lineHeight: 24, fontWeight: "400" },
  cuerpoFuerte: { fontSize: 16, lineHeight: 24, fontWeight: "600" },
  secundario: { fontSize: 15, lineHeight: 22, fontWeight: "400" },
  etiqueta: { fontSize: 13, lineHeight: 18, fontWeight: "600", letterSpacing: 0.2 },
  detalle: { fontSize: 13, lineHeight: 18, fontWeight: "400" },
  micro: { fontSize: 11, lineHeight: 15, fontWeight: "600", letterSpacing: 0.6 },
};

/**
 * Elevación. En iOS la sombra sola alcanza; en Android `elevation` es lo que
 * mueve la capa. Se declaran los dos juntos siempre, porque dejar
 * `elevation` en 0 en Android hace que las tarjetas se peguen al fondo.
 */
export const sombra = {
  ninguna: {},
  tarjeta: {
    shadowColor: rampas.pizarra[900],
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  elevada: {
    shadowColor: rampas.pizarra[900],
    shadowOpacity: 0.1,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  marca: {
    shadowColor: rampas.azul[900],
    shadowOpacity: 0.24,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
};
