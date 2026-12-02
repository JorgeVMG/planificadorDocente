/**
 * ESLint — flat config (formato que usa Expo SDK 54 en adelante, donde el
 * comando es `expo lint` y el archivo se llama eslint.config.js).
 *
 * Sigue la misma forma que el eslint.config.mjs del frontend/ para que las dos
 * partes del proyecto se comporten parecido.
 */

const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ["node_modules/**", ".expo/**", "dist/**", "web-build/**"],
  },
]);
