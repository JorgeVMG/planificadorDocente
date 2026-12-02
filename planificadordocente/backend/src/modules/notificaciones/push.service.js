/**
 * ENVÍO DE NOTIFICACIONES PUSH A TRAVÉS DE EXPO
 * -----------------------------------------------------------------------------
 * La app registra un ExpoPushToken por instalación. Al crearse una notificación
 * persistida, este servicio la envía a los teléfonos registrados para cada
 * destinatario. Un error de push nunca afecta la acción que originó el aviso.
 */

import { prisma } from "../../config/prisma.js";

const ENDPOINT_EXPO = "https://exp.host/--/api/v2/push/send";
const MAXIMO_POR_LLAMADA = 100;

function agrupar(lista, cantidad) {
  const grupos = [];
  for (let indice = 0; indice < lista.length; indice += cantidad) {
    grupos.push(lista.slice(indice, indice + cantidad));
  }
  return grupos;
}

/** Envía todas las filas creadas y descarta tokens que Expo marcó inválidos. */
export async function enviarPush(filas) {
  if (!filas?.length) return;

  try {
    const usuarioIds = [...new Set(filas.map((fila) => fila.usuario_id))];
    const dispositivos = await prisma.dispositivos_push.findMany({
      where: { usuario_id: { in: usuarioIds }, plataforma: { in: ["android", "ios"] } },
      select: { usuario_id: true, token: true },
    });
    if (!dispositivos.length) return;

    const dispositivosPorUsuario = new Map();
    for (const dispositivo of dispositivos) {
      const lista = dispositivosPorUsuario.get(dispositivo.usuario_id) ?? [];
      lista.push(dispositivo.token);
      dispositivosPorUsuario.set(dispositivo.usuario_id, lista);
    }

    const mensajes = filas.flatMap((fila) =>
      (dispositivosPorUsuario.get(fila.usuario_id) ?? []).map((token) => ({
        to: token,
        title: fila.titulo,
        body: fila.mensaje || undefined,
        priority: "high",
        sound: "default",
        channelId: "default",
        data: {
          notificacionId: fila.id,
          tipo: fila.tipo,
          enlace: fila.enlace,
        },
      }))
    );

    for (const grupo of agrupar(mensajes, MAXIMO_POR_LLAMADA)) {
      try {
        const respuesta = await fetch(ENDPOINT_EXPO, {
          method: "POST",
          headers: { Accept: "application/json", "Content-Type": "application/json" },
          body: JSON.stringify(grupo),
        });
        const resultado = await respuesta.json();
        if (!respuesta.ok) {
          console.error(`[notificaciones] Expo Push respondió HTTP ${respuesta.status}`);
          continue;
        }

        for (const [indice, ticket] of (resultado.data ?? []).entries()) {
          if (ticket.status === "error" && ticket.details?.error === "DeviceNotRegistered") {
            const token = grupo[indice]?.to;
            if (token) await prisma.dispositivos_push.deleteMany({ where: { token } });
          } else if (ticket.status === "error") {
            console.error(`[notificaciones] Expo Push rechazó un envío: ${ticket.message ?? "error desconocido"}`);
          }
        }
      } catch (error) {
        console.error("[notificaciones] no se pudo conectar con Expo Push:", error.message);
      }
    }
  } catch (error) {
    console.error("[notificaciones] no se pudieron preparar los avisos push:", error.message);
  }
}
