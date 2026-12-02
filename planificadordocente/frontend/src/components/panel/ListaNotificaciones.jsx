/**
 * LISTA DE NOTIFICACIONES (páginas /docente/notificaciones y /institucion/notificaciones)
 * -----------------------------------------------------------------------------
 * Cada aviso con su título (link a la página donde se resuelve), el mensaje,
 * la fecha, la etiqueta "Importante" y el botón para marcarlo como leído.
 * Server Component: los botones son formularios con Server Actions, así
 * funcionan aunque falle el JavaScript del navegador.
 */

import Link from "next/link";
import { marcarLeida, marcarTodasLeidas } from "@/lib/acciones-notificaciones";
import { formatoFechaHora } from "@/lib/formatos";

export default function ListaNotificaciones({ notificaciones, noLeidas, textoVacio }) {
  return (
    <section aria-labelledby="titulo-avisos" className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titulo-avisos" className="text-lg font-semibold text-zinc-900">
          Avisos {noLeidas > 0 && <span className="text-sm font-normal text-zinc-500">· {noLeidas} sin leer</span>}
        </h2>
        {noLeidas > 0 && (
          <form action={marcarTodasLeidas}>
            <button type="submit" className="text-sm text-sky-700 underline underline-offset-4 hover:text-sky-900">
              Marcar todas como leídas
            </button>
          </form>
        )}
      </div>

      {notificaciones.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">{textoVacio}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {notificaciones.map((n) => (
            <li key={n.id}
              className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border p-4 ${n.leido ? "border-zinc-200 bg-white" : "border-sky-200 bg-sky-50"}`}>
              <div className="min-w-0">
                <p className={`text-sm ${n.leido ? "text-zinc-700" : "font-semibold text-zinc-900"}`}>
                  {n.importancia === "alta" && (
                    <span className="mr-2 inline-block rounded-full bg-amber-100 px-2 py-0.5 align-middle text-xs font-semibold text-amber-800">
                      Importante
                    </span>
                  )}
                  {n.titulo}
                </p>
                {n.mensaje && <p className="whitespace-pre-wrap text-sm text-zinc-600">{n.mensaje}</p>}
                <p className="mt-1 text-xs text-zinc-400">{formatoFechaHora(n.fecha)}</p>
              </div>
              <div className="flex shrink-0 items-center gap-3 text-sm">
                {n.enlace && (
                  <Link href={n.enlace} className="text-sky-700 underline underline-offset-4 hover:text-sky-900">
                    Ver
                  </Link>
                )}
                {!n.leido && (
                  <form action={marcarLeida}>
                    <input type="hidden" name="id" value={n.id} />
                    <button type="submit" className="text-zinc-500 underline underline-offset-4 hover:text-zinc-800">
                      Marcar como leída
                    </button>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
