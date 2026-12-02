/**
 * GEOMETRÍA DE LA MARCA
 * -----------------------------------------------------------------------------
 * La forma del logo está definida acá UNA vez, como una lista de primitivas
 * simples, y la consumen dos renderizadores distintos:
 *
 *   - src/components/Logo.js   → SVG en pantalla (react-native-svg)
 *   - tools/generar-iconos.mjs → PNG de 1024px para el ícono de la app
 *
 * Si el logo se dibujara con <Path> en un solo lugar, el ícono de la app y el
 * logo de la pantalla empezarían a divergir en el primer retoque, y nadie se
 * daría cuenta hasta que la app estuviera publicada.
 *
 * Por eso la marca se expresa solo con rectángulos, líneas y checkpoints: son
 * las tres primitivas que los dos renderizadores saben dibujar sin inventar
 * nada. Nada de curvas Bézier.
 *
 * Todo está en una grilla de 96×96. Las medidas son relativas a esa grilla, así
 * que el mismo dato sirve para un ícono de 1024px y para uno de 24px en un
 * status bar.
 *
 * La extensión es `.mjs` y no `.js` a propósito: este archivo lo importan tanto
 * React Native como el generador de íconos, y Node trata un `.js` como
 * CommonJS salvo que el package.json declare `"type": "module"` — lo que
 * rompería el resto de la app. Metro resuelve `.mjs` sin problema, así que el
 * nombre no le cuesta nada a nadie.
 */

export const GRILLA = 96;

/**
 * Colores de la marca. Se referencian a la rampa de `tema.js` para que el logo
 * y los botones de la app sean literalmente el mismo azul.
 */
export const colorMarca = {
  trazo: "#ffffff",
  fondo: "#1c4b8f",
  fondoOscuro: "#102a52",
};

/**
 * Qué fracción del lienzo ocupa el logo en cada archivo generado.
 *
 * El ícono de Android necesita tres capas y el primer plano tiene que ocupar
 * un 60% más que la zona segura, así que el logo va más chico y centrado: el
 * sistema lo recorta en círculo, cuadrado redondeado y "squircle", y lo que
 * caiga cerca del borde desaparece en dos de los tres.
 *
 * Viven acá y no en el generador para que los números de la marca estén en un
 * solo archivo: si el logo pasa a 0.6, se cambia acá y no en dos lugares.
 */
export const escalas = {
  // Ícono principal: a sangre, con aire para que la máscara del sistema no
  // toque el logo.
  icono: 0.82,
  // Splash: un poco más chico, porque el splash se ve sobre el fondo azul.
  splash: 0.55,
  // Capas de Android.
  adaptativo: 0.62,
  // Favicon: como se ve en una pestaña de 16px, el aire se come el logo.
  favicon: 0.9,
};

/**
 * `primario` es el ícono principal: ícono de la app, splash, favicon.
 * `adaptativo` es la capa de primer plano de Android, que se dibuja más
 * chico porque el sistema la recorta en círculo, cuadrado y "squircle".
 * `monocromo` es la versión de un solo color para los íconos temáticos de
 * Android 13+.
 */
export const MARCA = {
  primario: {
    formas: [
      // Contorno de la planilla.
      {
        tipo: "rect",
        x: 24,
        y: 16,
        ancho: 48,
        alto: 64,
        radio: 9,
        relleno: null,
        trazo: colorMarca.trazo,
        grosor: 6.5,
      },
      // Primera línea de contenido.
      { tipo: "linea", x1: 35, y1: 37, x2: 61, y2: 37, trazo: colorMarca.trazo, grosor: 5 },
      // Segunda línea, más corta: da la sensación de un texto y no de un menú.
      { tipo: "linea", x1: 35, y1: 49, x2: 55, y2: 49, trazo: colorMarca.trazo, grosor: 5 },
      // Check. Es lo que dice "asistencia tomada / tarea revisada" y es lo que
      // hace reconocible la marca a 24px.
      { tipo: "linea", x1: 34, y1: 63, x2: 42, y2: 71, trazo: colorMarca.trazo, grosor: 7 },
      { tipo: "linea", x1: 42, y1: 71, x2: 58, y2: 56, trazo: colorMarca.trazo, grosor: 7 },
    ],
  },

  adaptativo: {
    formas: [
      {
        tipo: "rect",
        x: 24,
        y: 16,
        ancho: 48,
        alto: 64,
        radio: 9,
        relleno: null,
        trazo: colorMarca.trazo,
        grosor: 7.5,
      },
      { tipo: "linea", x1: 35, y1: 37, x2: 61, y2: 37, trazo: colorMarca.trazo, grosor: 6 },
      { tipo: "linea", x1: 35, y1: 49, x2: 55, y2: 49, trazo: colorMarca.trazo, grosor: 6 },
      { tipo: "linea", x1: 34, y1: 63, x2: 42, y2: 71, trazo: colorMarca.trazo, grosor: 8 },
      { tipo: "linea", x1: 42, y1: 71, x2: 58, y2: 56, trazo: colorMarca.trazo, grosor: 8 },
    ],
  },

  monocromo: {
    formas: [
      {
        tipo: "rect",
        x: 24,
        y: 16,
        ancho: 48,
        alto: 64,
        radio: 9,
        relleno: null,
        trazo: "#000000",
        grosor: 7.5,
      },
      { tipo: "linea", x1: 35, y1: 37, x2: 61, y2: 37, trazo: "#000000", grosor: 6 },
      { tipo: "linea", x1: 35, y1: 49, x2: 55, y2: 49, trazo: "#000000", grosor: 6 },
      { tipo: "linea", x1: 34, y1: 63, x2: 42, y2: 71, trazo: "#000000", grosor: 8 },
      { tipo: "linea", x1: 42, y1: 71, x2: 58, y2: 56, trazo: "#000000", grosor: 8 },
    ],
  },
};
