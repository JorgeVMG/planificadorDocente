"use client";
/**
 * CAMPANITA DE NOTIFICACIONES (en todas las páginas de los paneles)
 * -----------------------------------------------------------------------------
 * Botón con el ícono y el contador de no leídas. Al tocarlo abre un
 * desplegable con las últimas 8: cada una lleva a su página (y queda leída),
 * "Marcar todas como leídas" y "Ver todas".
 *
 * Vive en la barra superior. El número llega de afuera (useNotificacionesEnVivo,
 * en MarcoPanel). El desplegable va con position: fixed, debajo de la barra y
 * alineado a la derecha (en el celular ocupa casi todo el ancho).
 */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Icono from "@/components/panel/Icono";
import { marcarLeida, marcarTodasLeidas } from "@/lib/acciones-notificaciones";
import { formatoFechaHora } from "@/lib/formatos";

export default function Campanita({ noLeidas, ultima, hrefTodas }) {
  const [abierta, setAbierta] = useState(false);
  const [lista, setLista] = useState(null); // null = cargando
  const [error, setError] = useState(false);
  const contenedor = useRef(null);
  const boton = useRef(null);

  // Al abrir (y si llega una nueva con el desplegable abierto) se piden las últimas.
  useEffect(() => {
    if (!abierta) return;
    let vigente = true;
    fetch("/api/notificaciones/ultimas", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((datos) => {
        if (!vigente) return;
        setLista(datos.notificaciones);
        setError(false);
      })
      .catch(() => vigente && setError(true));
    return () => {
      vigente = false;
    };
  }, [abierta, ultima, noLeidas]);

  // Escape o un click afuera la cierran.
  useEffect(() => {
    if (!abierta) return;
    const alApretarTecla = (e) => {
      if (e.key === "Escape") {
        setAbierta(false);
        boton.current?.focus();
      }
    };
    const alClickear = (e) => {
      if (!contenedor.current?.contains(e.target)) setAbierta(false);
    };
    document.addEventListener("keydown", alApretarTecla);
    document.addEventListener("mousedown", alClickear);
    return () => {
      document.removeEventListener("keydown", alApretarTecla);
      document.removeEventListener("mousedown", alClickear);
    };
  }, [abierta]);

  const alElegir = (n) => {
    if (!n.leido) {
      const formulario = new FormData();
      formulario.set("id", String(n.id));
      // No hace falta esperarla: el contador baja por la conexión en vivo. Si
      // falla (sin conexión), queda sin leer y no pasa nada más.
      marcarLeida(formulario).catch(() => {});
    }
    setAbierta(false);
  };

  const etiqueta = noLeidas ? `Notificaciones: ${noLeidas} sin leer` : "Notificaciones";

  return (
    <div ref={contenedor} className="relative">
      <button ref={boton} type="button" onClick={() => setAbierta((a) => !a)} aria-expanded={abierta} aria-haspopup="true"
        aria-label={etiqueta} title={etiqueta}
        className="relative rounded-md p-2 text-sky-100 hover:bg-tinta-suave hover:text-white">
        <Icono nombre="campana" className="size-6" />
        {noLeidas > 0 && (
          <span aria-hidden="true"
            className="absolute right-0.5 top-0.5 min-w-5 rounded-full bg-amber-300 px-1 text-center text-[11px] font-bold leading-5 text-tinta tabular-nums">
            {noLeidas > 99 ? "99+" : noLeidas}
          </span>
        )}
      </button>

      {abierta && (
        <div role="dialog" aria-label="Últimas notificaciones"
          className="fixed right-2 top-16 z-50 max-h-[75vh] w-[min(24rem,calc(100vw-1rem))] overflow-y-auto rounded-xl border border-zinc-200 bg-white text-zinc-900 shadow-2xl motion-safe:animate-[aparecer_120ms_ease-out]">
          <div className="flex items-center justify-between gap-2 border-b border-zinc-100 px-4 py-3">
            <p className="font-semibold">Notificaciones</p>
            {noLeidas > 0 && (
              <form action={marcarTodasLeidas}>
                <button type="submit" className="text-sm text-sky-700 underline underline-offset-4 hover:text-sky-900">
                  Marcar todas como leídas
                </button>
              </form>
            )}
          </div>

          {error && <p className="px-4 py-6 text-center text-sm text-zinc-500">No se pudieron cargar las notificaciones.</p>}
          {!error && lista === null && <p className="px-4 py-6 text-center text-sm text-zinc-500">Cargando…</p>}
          {!error && lista?.length === 0 && (
            <p className="px-4 py-6 text-center text-sm text-zinc-500">No tenés notificaciones.</p>
          )}
          {!error && lista?.length > 0 && (
            <ul className="divide-y divide-zinc-100">
              {lista.map((n) => (
                <li key={n.id}>
                  <Link href={n.enlace ?? hrefTodas} onClick={() => alElegir(n)}
                    className={`block px-4 py-3 hover:bg-zinc-50 ${n.leido ? "" : "bg-sky-50"}`}>
                    <span className={`block text-sm ${n.leido ? "text-zinc-700" : "font-semibold text-zinc-900"}`}>
                      {n.importancia === "alta" && !n.leido && <span className="sr-only">Importante: </span>}
                      {n.titulo}
                    </span>
                    <span className="mt-0.5 block text-xs text-zinc-400">{formatoFechaHora(n.fecha)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <Link href={hrefTodas} onClick={() => setAbierta(false)}
            className="block border-t border-zinc-100 px-4 py-3 text-center text-sm font-medium text-sky-700 hover:bg-zinc-50">
            Ver todas
          </Link>
        </div>
      )}
    </div>
  );
}
