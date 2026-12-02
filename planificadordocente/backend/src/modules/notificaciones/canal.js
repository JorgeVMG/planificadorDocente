/**
 * CANAL EN VIVO DE NOTIFICACIONES (en memoria)
 * -----------------------------------------------------------------------------
 * Cada pestaña abierta con la campanita mantiene una conexión SSE
 * (GET /api/v1/notificaciones/stream). Esa conexión se suscribe acá con el id
 * de su usuario; cuando notificar() crea un aviso, publica en el canal de cada
 * destinatario y les llega a TODAS sus pestañas abiertas.
 *
 * Es memoria del proceso: alcanza con un solo servidor de Express (el caso
 * del TP). Si algún día hubiera varios, esto se reemplaza por algo compartido
 * (Redis, por ejemplo) sin tocar a quienes llaman a suscribir/publicar.
 *
 * Un Map de Sets y no un EventEmitter: cada conexión se da de baja con SU
 * función, aunque dos pestañas del mismo usuario hayan pasado funciones iguales.
 */

const suscriptores = new Map(); // usuarioId → Set<función>

/** Se suscribe al canal de un usuario. Devuelve la función para darse de baja. */
export function suscribir(usuarioId, alRecibir) {
  if (!suscriptores.has(usuarioId)) suscriptores.set(usuarioId, new Set());
  const delUsuario = suscriptores.get(usuarioId);
  const suscripcion = (evento) => alRecibir(evento); // una función propia por conexión
  delUsuario.add(suscripcion);
  return () => {
    delUsuario.delete(suscripcion);
    if (delUsuario.size === 0) suscriptores.delete(usuarioId);
  };
}

/** Le manda un evento a todas las conexiones abiertas de un usuario. */
export function publicar(usuarioId, evento) {
  const delUsuario = suscriptores.get(usuarioId);
  if (!delUsuario) return;
  for (const suscripcion of [...delUsuario]) {
    try {
      suscripcion(evento);
    } catch (error) {
      // Una conexión rota no frena a las demás pestañas.
      console.error("[notificaciones] no se pudo avisar en vivo:", error.message);
    }
  }
}
