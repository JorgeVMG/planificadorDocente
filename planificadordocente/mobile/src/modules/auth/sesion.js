/**
 * ALMACENAMIENTO DE SESIÓN
 * -----------------------------------------------------------------------------
 * Un solo token, el JWT que emite la API, guardado según la plataforma.
 * No hay access token corto ni refresh token: esa es la decisión que ya tomó el
 * proyecto en el cliente web (ver frontend/src/lib/sesion.js), y la app móvil
 * sigue el mismo modelo en vez de inventar uno distinto.
 *
 * POR QUÉ NO HAY REFRESH TOKEN
 * El diseño con refresh token existe para access tokens de 15 minutos. Acá el
 * `auth.service.js` emite un único JWT con `JWT_EXPIRA` (8 horas por defecto),
 * pensado para vivir en una cookie `httpOnly` de sesión web. Meterle un refresh
 * token encima sería agregar tabla de sesiones, revocación y rotación para
 * resolver un problema que la API actual no tiene.
 *
 * El costo de esta decisión, y hay que saberlo: cuando el JWT vence, el docente
 * tiene que volver a escribir su contraseña. Por eso la app lo revalida sola
 * con `GET /auth/yo` cada vez que vuelve del segundo plano, en vez de esperar a
 * que algún pedido falle con 401. Esa revalidación además sirve para detectar
 * cuentas dadas de baja: `obtenerUsuarioActual` vuelve a leer la base.
 *
 * DOS NIVELES, A PROPÓSITO
 *   - en memoria: caché para no leer el almacenamiento en cada pedido.
 *   - persistido: SecureStore en móvil y localStorage en el navegador.
 *
 * En móvil, SecureStore evita dejar el token en texto plano y usa el Keystore
 * de Android o el keychain de iOS. En web se usa localStorage porque no existe
 * un almacenamiento equivalente disponible en el navegador.
 */

import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

/**
 * SecureStore solo admite alfanuméricos, punto, guion y guion bajo en las claves,
 * por eso va con punto y no con dos puntos como el resto de las variables.
 *
 * La clave cambió de `miagenda.refresh_token` a `miagenda.token`: si alguien
 * tenía la app vieja instalada, la clave vieja queda huérfana en el keychain.
 * No molesta (son 200 bytes) y borrarla exigiría migraciones para un caso que
 * solo afecta a quien probó esta versión sin publicarla.
 */
const CLAVE_TOKEN = "miagenda.token";

/** Caché en memoria del token. `null` = todavía no se leyó del almacenamiento. */
let tokenEnMemoria = null;

function leerTokenPersistido() {
  if (Platform.OS === "web") {
    return globalThis.localStorage.getItem(CLAVE_TOKEN);
  }
  return SecureStore.getItemAsync(CLAVE_TOKEN);
}

function guardarTokenPersistido(token) {
  if (Platform.OS === "web") {
    globalThis.localStorage.setItem(CLAVE_TOKEN, token);
    return Promise.resolve();
  }
  return SecureStore.setItemAsync(CLAVE_TOKEN, token, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED,
  });
}

function borrarTokenPersistido() {
  if (Platform.OS === "web") {
    globalThis.localStorage.removeItem(CLAVE_TOKEN);
    return Promise.resolve();
  }
  return SecureStore.deleteItemAsync(CLAVE_TOKEN);
}

/**
 * Devuelve el token para mandarlo en el `Authorization`. Es una función
 * sincrónica a propósito: `apiRequest` la usa dentro de un try y encadenarla con
 * `await` obligaría a volverla asincrona aunque no haya nada que esperar. El
 * el primer pedido sí lee del almacenamiento persistido y se resuelve en un microtask; el resto
 * pega a la caché.
 */
export function leerToken() {
  return tokenEnMemoria;
}

/**
 * Sincroniza la caché con el almacenamiento de la plataforma al abrir la app.
 */
export async function cargarTokenGuardado() {
  if (tokenEnMemoria !== null) return tokenEnMemoria;

  try {
    tokenEnMemoria = await leerTokenPersistido();
  } catch (error) {
    // Si el almacenamiento no está disponible, se muestra el login y se deja
    // el error en consola para facilitar el diagnóstico.
    console.warn("[sesion] no se pudo leer el token:", error?.message);
    tokenEnMemoria = null;
  }

  return tokenEnMemoria;
}

/**
 * Guarda el token en SecureStore en móvil y en localStorage en el navegador.
 * En web, el token queda accesible a JavaScript; mantener la API detrás de un
 * backend con cookie httpOnly es preferible para despliegues web públicos.
 */
export async function guardarToken(token) {
  if (!token) {
    tokenEnMemoria = null;
    return;
  }
  await guardarTokenPersistido(token);
  tokenEnMemoria = token;
}

/** Borra la sesión local: al cerrar sesión y cuando el backend la da por muerta. */
export async function limpiarSesion() {
  tokenEnMemoria = null;
  try {
    await borrarTokenPersistido();
  } catch (error) {
    console.warn("[sesion] no se pudo borrar el token:", error?.message);
  }
}
