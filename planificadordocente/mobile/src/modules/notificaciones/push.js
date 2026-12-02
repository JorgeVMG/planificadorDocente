/**
 * NOTIFICACIONES PUSH
 * -----------------------------------------------------------------------------
 * Registra esta instalación con Expo y nuestra API. El sistema operativo se
 * ocupa de mostrar los avisos cuando la app está en segundo plano o cerrada.
 */

import Constants from "expo-constants";
import { AndroidImportance } from "expo-notifications";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import { apiRequest } from "../../lib/api.js";

const CLAVE_TOKEN_PUSH = "miagenda.push_token";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

function obtenerProjectId() {
  return Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId ?? null;
}

/** Pide permiso, obtiene el ExpoPushToken y lo asocia con la sesión actual. */
export async function registrarDispositivoPush(devicePushToken = null) {
  if (Platform.OS !== "android" && Platform.OS !== "ios") return null;

  const projectId = obtenerProjectId();
  if (!projectId) {
    console.info("[push] Falta vincular la app con un proyecto EAS para registrar este teléfono.");
    return null;
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "Notificaciones",
      importance: AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#1c4b8f",
      sound: "default",
    });
  }

  const permisoActual = await Notifications.getPermissionsAsync();
  let estadoPermiso = permisoActual.status;
  if (estadoPermiso !== "granted") {
    const permisoSolicitado = await Notifications.requestPermissionsAsync();
    estadoPermiso = permisoSolicitado.status;
  }
  if (estadoPermiso !== "granted") return null;

  const expoToken = (await Notifications.getExpoPushTokenAsync({ projectId, devicePushToken })).data;
  await SecureStore.setItemAsync(CLAVE_TOKEN_PUSH, expoToken);
  await apiRequest("/notificaciones/dispositivos", {
    metodo: "POST",
    cuerpo: { token: expoToken, plataforma: Platform.OS },
  });
  return expoToken;
}

/** Intenta borrar la asociación antes de cerrar la sesión en este teléfono. */
export async function desregistrarDispositivoPush() {
  let token;
  try {
    token = await SecureStore.getItemAsync(CLAVE_TOKEN_PUSH);
  } catch (error) {
    console.warn("[push] No se pudo leer el token local:", error?.message);
    return;
  }
  if (!token) return;

  try {
    await apiRequest("/notificaciones/dispositivos", { metodo: "DELETE", cuerpo: { token } });
    await SecureStore.deleteItemAsync(CLAVE_TOKEN_PUSH);
  } catch (error) {
    // Si no hay conexión se conserva el token local para intentar de nuevo en
    // el próximo inicio de sesión, cuando la API vuelva a estar disponible.
    console.warn("[push] No se pudo desvincular el teléfono:", error?.message);
  }
}

/** Solo permitimos abrir rutas móviles que existen; los enlaces web van a curso o inicio. */
export function rutaDeRespuestaPush(respuesta) {
  const enlace = respuesta?.notification?.request?.content?.data?.enlace;
  if (typeof enlace === "string") {
    const cursada = enlace.match(/^\/docente\/cursadas\/(\d+)(?:\/.*)?$/);
    if (cursada) return `/docente/cursos/${cursada[1]}`;
  }
  return "/docente";
}

export { Notifications };
