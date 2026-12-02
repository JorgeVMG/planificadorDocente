"use client";
/**
 * CAMPANITA EN VIVO: cuántas notificaciones sin leer hay y cuál llegó recién
 * -----------------------------------------------------------------------------
 * - En vivo: UNA conexión (EventSource a /api/notificaciones/stream) por
 *   navegador, aunque haya muchas pestañas abiertas. El navegador permite solo
 *   6 conexiones al mismo sitio entre TODAS las pestañas: si cada una tuviera
 *   la suya, con 6 pestañas la aplicación se quedaría colgada. Entonces:
 *     · la pestaña que consigue el "candado" (navigator.locks) abre la conexión
 *       y reparte lo que llega a las demás por un BroadcastChannel;
 *     · cuando esa pestaña se cierra, el candado pasa solo a otra.
 *   El backend manda "conteo" (al conectarse y cuando se marcan como leídas)
 *   y "notificacion" con { noLeidas, titulo, enlace } cuando llega un aviso.
 * - Si la conexión se cae (backend reiniciándose), el navegador reintenta
 *   solo; si el EventSource quedó cerrado del todo, se vuelve a abrir a los 15 s.
 * - Respaldo: además se consulta GET /api/notificaciones/conteo al cambiar de
 *   página (`ruta`) y cada 2 minutos.
 *
 * `inicial` lo calcula el servidor (LayoutPanel); si cambia (porque una acción
 * refrescó la página), el contador pasa a ese número. `activo: false` → no consulta
 * nada (el panel del superadmin no tiene notificaciones). `ultima` es la
 * notificación que llegó en vivo (para el aviso emergente).
 */

import { useEffect, useState } from "react";

const CADA_MS = 2 * 60 * 1000;
const REABRIR_MS = 15 * 1000;
const CANDADO = "mi-agenda-notificaciones";

const leer = (texto) => {
  try {
    return JSON.parse(texto);
  } catch {
    return null;
  }
};

export default function useNotificacionesEnVivo({ inicial = 0, ruta, activo = true }) {
  const [noLeidas, setNoLeidas] = useState(inicial);
  const [ultima, setUltima] = useState(null);

  // El servidor mandó otro número: se adopta (patrón de React "ajustar el
  // estado cuando cambia una prop", sin remontar la página entera con un key).
  const [inicialAnterior, setInicialAnterior] = useState(inicial);
  if (inicial !== inicialAnterior) {
    setInicialAnterior(inicial);
    setNoLeidas(inicial);
  }

  // Respaldo: consulta al cambiar de página y cada 2 minutos.
  useEffect(() => {
    if (!activo) return;
    let vigente = true;
    const consultar = () =>
      fetch("/api/notificaciones/conteo", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error("sin conteo"))))
        .then((datos) => vigente && setNoLeidas(Number(datos.noLeidas) || 0))
        .catch(() => {}); // sin conexión: queda el último número
    consultar();
    const intervalo = setInterval(consultar, CADA_MS);
    return () => {
      vigente = false;
      clearInterval(intervalo);
    };
  }, [ruta, activo]);

  // En vivo: una conexión por navegador, repartida entre las pestañas.
  useEffect(() => {
    if (!activo || typeof EventSource === "undefined") return;
    let cerrado = false;

    const aplicar = ({ evento, datos }) => {
      if (!datos) return;
      setNoLeidas(Number(datos.noLeidas) || 0);
      if (evento === "notificacion" && datos.titulo) {
        setUltima({ titulo: datos.titulo, enlace: datos.enlace ?? null, llegada: Date.now() });
      }
    };

    const canal = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(CANDADO);
    if (canal) canal.onmessage = (e) => aplicar(e.data);

    let fuente = null;
    let reabrir = null;
    const abrir = () => {
      if (cerrado) return;
      fuente = new EventSource("/api/notificaciones/stream");
      for (const evento of ["conteo", "notificacion"]) {
        fuente.addEventListener(evento, (e) => {
          const mensaje = { evento, datos: leer(e.data) };
          aplicar(mensaje);
          canal?.postMessage(mensaje); // a las otras pestañas
        });
      }
      fuente.onerror = () => {
        // CONNECTING = el navegador ya está reintentando solo. CLOSED = se rindió.
        if (fuente.readyState === EventSource.CLOSED && !cerrado) {
          clearTimeout(reabrir);
          reabrir = setTimeout(abrir, REABRIR_MS);
        }
      };
    };

    let soltarCandado = () => {};
    if (navigator.locks?.request) {
      const mientrasTengaElCandado = new Promise((resolver) => (soltarCandado = resolver));
      navigator.locks
        .request(CANDADO, () => {
          abrir();
          return mientrasTengaElCandado; // lo retiene hasta que esta pestaña se va
        })
        .catch(() => {});
    } else {
      abrir(); // navegador viejo: cada pestaña con su conexión
    }

    return () => {
      cerrado = true;
      clearTimeout(reabrir);
      fuente?.close();
      soltarCandado();
      canal?.close();
    };
  }, [activo]);

  return { noLeidas, ultima };
}
