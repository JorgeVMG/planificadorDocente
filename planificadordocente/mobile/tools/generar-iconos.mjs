#!/usr/bin/env node
/**
 * GENERADOR DE ÍCONOS
 * -----------------------------------------------------------------------------
 * Produce los PNG de marca de la app: ícono principal, ícono adaptativo de
 * Android (fondo, primer plano y monocromo), ícono de splash y favicon.
 *
 * Por qué existe un script en vez de cinco PNG sueltos: los PNG son binarios
 * que nadie puede revisar en un diff. Si alguien corrige el logo y se acuerda
 * de pisar solo el ícono, la pantalla y el ícono de la app quedan distintos
 * para siempre, sin que nada avise. Con el script, la imagen es un derivado y
 * la verdad vive en un solo lugar: `src/lib/marca.js`.
 *
 * No usa sharp ni canvas a propósito. Sólo necesita `zlib`, que viene en Node.
 * Agregar una dependencia nativa de compilación para dibujar cinco rectángulos
 * no se justifica en un proyecto que se entrega desde una PC de la facultad.
 *
 *   node tools/generar-iconos.mjs
 *
 * Es idempotente: correrlo de nuevo produce los mismos bytes.
 */

import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { GRILLA, MARCA, colorMarca, escalas } from "../src/lib/marca.mjs";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS = join(RAIZ, "assets");

const LADO = 1024; // Expo espera 1024×1024 en los íconos de la app.
const LADO_FAVICON = 192; // El favicon va en el head del HTML: 1024 sería tirar bytes.

/* ------------------------------------------------------- RASTERIZACIÓN */

/**
 * Distancia con signo a un rectángulo redondeado. Negativa adentro, positiva
 * afuera. Con la distancia ya calculada, el antialiasing es una línea recta
 * en vez de supermuestrear N píxeles por píxel: `0.5 - d` da una transición de
 * exactamente un píxel en el borde, que es lo que produce el difuminado
 * correcto a cualquier resolución.
 */
function sdRectanguloRedondeado(px, py, x, y, ancho, alto, r) {
  const centroX = x + ancho / 2;
  const centroY = y + alto / 2;
  const dx = Math.abs(px - centroX) - (ancho / 2 - r);
  const dy = Math.abs(py - centroY) - (alto / 2 - r);
  return (
    Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r
  );
}

/** Distancia con signo a un segmento. Define el trazo con tapas redondeadas. */
function sdSegmento(px, py, ax, ay, bx, by) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const largo2 = bax * bax + bay * bay;
  // Proyectar el punto sobre el segmento, acotado a los extremos, es lo que
  // hace que la línea termine en semicírculo en vez de en corte.
  const t = largo2 === 0 ? 0 : Math.min(1, Math.max(0, (pax * bax + pay * bay) / largo2));
  return Math.hypot(pax - bax * t, pay - bay * t);
}

/** Distancia con signo de una forma, en coordenadas de la grilla de 96. */
function distancia(forma, px, py) {
  if (forma.tipo === "rect") {
    return sdRectanguloRedondeado(px, py, forma.x, forma.y, forma.ancho, forma.alto, forma.radio);
  }
  return sdSegmento(px, py, forma.x1, forma.y1, forma.x2, forma.y2);
}

function hexARgb(hex) {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Pinta `rgb` sobre el píxel con la opacidad dada, mezclando con lo que haya. */
function mezclar(destino, i, rgb, opacidad) {
  if (opacidad <= 0) return;
  const a = Math.min(1, opacidad);
  const previo = destino[i + 3] / 255;
  const salida = a + previo * (1 - a);
  if (salida <= 0) return;
  for (let c = 0; c < 3; c++) {
    destino[i + c] = Math.round((rgb[c] * a + destino[i + c] * previo * (1 - a)) / salida);
  }
  destino[i + 3] = Math.round(salida * 255);
}

/**
 * Rasteriza una lista de formas sobre un lienzo RGBA.
 *
 * `escala` es la fracción del lienzo que ocupa el logo, y es lo que permite
 * tener un ícono de app a sangre (0.82) y un ícono adaptativo de Android al
 * 62%: el sistema Android recorta el primer plano en círculo, cuadrado
 * redondeado y "squircle", y lo que se pase del 66% central se pierde en dos
 * de los tres.
 *
 * `fondo` se pinta ANTES que las formas. Es lo que permite el degradado del
 * ícono principal sin que el logo quede tapado.
 */
function rasterizar(formas, { escala = 1, fondo = null, tam = LADO } = {}) {
  const pixeles = new Uint8Array(tam * tam * 4);
  const factor = (tam * escala) / GRILLA; // píxeles de lienzo por unidad de grilla
  const lado = GRILLA * factor;
  const origen = (tam - lado) / 2;

  for (let py = 0; py < tam; py++) {
    for (let px = 0; px < tam; px++) {
      const i = (py * tam + px) * 4;
      if (fondo) {
        const [r, g, b] = fondo(px, py);
        pixeles[i] = r;
        pixeles[i + 1] = g;
        pixeles[i + 2] = b;
        pixeles[i + 3] = 255;
      }
      const gx = (px - origen) / factor;
      const gy = (py - origen) / factor;
      for (const forma of formas) {
        const d = distancia(forma, gx, gy) * factor;
        // Relleno: todo lo que está dentro. La distancia con signo ya es
        // negativa adentro, así que alcanza con 0.5 - d.
        if (forma.relleno) mezclar(pixeles, i, hexARgb(forma.relleno), 0.5 - d);
        if (forma.trazo) {
          // Trazo: la corona de ancho `grosor` alrededor del contorno, no el
          // interior. Hay que usar |d|, la distancia al borde más cercano, y no
          // d: en el medio de un rectángulo grande d vale -24, y sin el valor
          // absoluto la cobertura da >1 y la forma sale pintada de blanco
          // sólido en vez de hueca.
          //
          // Con |d| las dos primitivas se comportan igual: en el borde da 1, a
          // medio grosor da 0.5 (el píxel del antialiasing) y en el interior
          // da 0.
          mezclar(pixeles, i, hexARgb(forma.trazo), 0.5 + (forma.grosor ?? 0) / 2 - Math.abs(d));
        }
      }
    }
  }
  return pixeles;
}

/* ---------------------------------------------------------- PNG (zlib) */

const TABLA_CRC = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = TABLA_CRC[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function trozo(tipo, datos) {
  const largo = Buffer.alloc(4);
  largo.writeUInt32BE(datos.length);
  const cuerpo = Buffer.concat([Buffer.from(tipo, "ascii"), datos]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(cuerpo));
  return Buffer.concat([largo, cuerpo, crc]);
}

function codificarPng(pixeles, tam = LADO) {
  // Cada scanline lleva delante su byte de filtro. El filtro 0 (ninguno) suma
  // bytes; Paeth (4) comprime mucho mejor en degradados, porque predice cada
  // píxel a partir del de la izquierda y el de arriba, que en un degradado son
  // casi iguales al píxel real.
  const crudo = Buffer.alloc(tam * (tam * 4 + 1));
  const paso = tam * 4;

  for (let y = 0; y < tam; y++) {
    const base = y * (paso + 1);
    crudo[base] = 4;
    const actual = y * paso;
    const previa = (y - 1) * paso;
    for (let x = 0; x < paso; x++) {
      const a = x >= 4 ? pixeles[actual + x - 4] : 0;
      const b = y > 0 ? pixeles[previa + x] : 0;
      const c = y > 0 && x >= 4 ? pixeles[previa + x - 4] : 0;
      const p = a + b - c;
      const pa = Math.abs(p - a);
      const pb = Math.abs(p - b);
      const pc = Math.abs(p - c);
      const pred = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      crudo[base + 1 + x] = (pixeles[actual + x] - pred) & 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(tam, 0);
  ihdr.writeUInt32BE(tam, 4);
  ihdr[8] = 8; // profundidad de bits
  ihdr[9] = 6; // color RGBA
  ihdr[10] = 0; // compresión deflate
  ihdr[11] = 0; // filtro adaptativo
  ihdr[12] = 0; // sin entrelazado

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    trozo("IHDR", ihdr),
    trozo("IDAT", deflateSync(crudo, { level: 9 })),
    trozo("IEND", Buffer.alloc(0)),
  ]);
}

/* ------------------------------------------------------------ GENERACIÓN */

/**
 * Degradado diagonal del ícono. No es un color plano porque un ícono de 60px
 * en la pantalla de inicio se aplana, y el degradado da sensación de
 * profundidad sin agregar peso apreciable al archivo.
 */
const degradado = (tam) => (px, py) => {
  const desde = hexARgb(colorMarca.fondo);
  const hasta = hexARgb(colorMarca.fondoOscuro);
  const t = (px / tam + py / tam) / 2;
  return [0, 1, 2].map((c) => Math.round(desde[c] + (hasta[c] - desde[c]) * t));
};

const salidas = [
  // 1. Ícono principal: fondo a sangre, el sistema le aplica su propia máscara.
  ["icon.png", LADO, rasterizar(MARCA.primario.formas, { escala: escalas.icono, fondo: degradado(LADO) })],

  // 2. Adaptativo de Android, primer plano: logo chico y centrado, sobre
  //    transparente.
  ["android-icon-foreground.png", LADO, rasterizar(MARCA.adaptativo.formas, { escala: escalas.adaptativo })],

  // 3. Fondo del adaptativo: azul de marca. Opaco, es lo que se ve detrás de la
  //    máscara del sistema.
  ["android-icon-background.png", LADO, rasterizar([], { fondo: degradado(LADO) })],

  // 4. Monocromo: un solo canal, para los íconos temáticos de Android 13+.
  ["android-icon-monochrome.png", LADO, rasterizar(MARCA.monocromo.formas, { escala: escalas.adaptativo })],

  // 5. Splash: el logo sobre transparente. El color de fondo del splash lo
  //    define el plugin expo-splash-screen en app.json.
  ["splash-icon.png", LADO, rasterizar(MARCA.primario.formas, { escala: escalas.splash })],

  // 6. Favicon de la versión web.
  ["favicon.png", LADO_FAVICON, rasterizar(MARCA.primario.formas, { escala: escalas.favicon, fondo: degradado(LADO_FAVICON), tam: LADO_FAVICON })],
];

for (const [nombre, lado, pixeles] of salidas) {
  const png = codificarPng(pixeles, lado);
  writeFileSync(join(ASSETS, nombre), png);
  console.log(`  ${nombre.padEnd(30)} ${lado}x${lado}  ${(png.length / 1024).toFixed(1)} KB`);
}

console.log(`\n${salidas.length} iconos generados desde src/lib/marca.mjs`);
