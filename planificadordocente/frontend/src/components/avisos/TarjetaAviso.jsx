/**
 * TARJETA DE UN AVISO
 * -----------------------------------------------------------------------------
 * La usan el mural del curso y la sección Avisos. A la izquierda, un bloque con
 * el día y el mes de publicación; a la derecha, título, estado de vigencia,
 * texto, autor y cursos. El borde izquierdo de color marca si sigue vigente
 * (verde) o ya venció (gris).
 *
 * Props:
 *   aviso          el aviso como lo devuelve la API
 *   mostrarCursos  muestra a qué cursos va dirigido, o "Toda la institución"
 *                  si no tiene cursos (en la sección Avisos)
 *   mostrarAutor   destaca quién lo publicó (pestaña "Avisos de docentes")
 *   children       abajo: botones Editar / Eliminar
 */

import { NOMBRE_TURNO } from "@/components/institucion/textos";
import { diaYMesArgentina, formatoFecha, formatoFechaHora } from "@/lib/formatos";

export default function TarjetaAviso({ aviso, mostrarCursos = false, mostrarAutor = false, children }) {
  const { dia, mes } = diaYMesArgentina(aviso.fechaPublicacion);

  return (
    <article className={`flex gap-4 rounded-xl border border-l-4 border-zinc-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md ${
      aviso.vigente ? "border-l-emerald-500" : "border-l-zinc-300"
    }`}>
      {/* Bloque de fecha de publicación */}
      <div aria-hidden="true" className={`flex h-14 w-12 shrink-0 flex-col items-center justify-center rounded-lg ${
        aviso.vigente ? "bg-sky-50 text-sky-800" : "bg-zinc-100 text-zinc-500"
      }`}>
        <span className="text-xl font-bold leading-none">{dia}</span>
        <span className="text-[0.7rem] font-medium uppercase tracking-wide">{mes}</span>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h3 className={`text-base font-semibold ${aviso.vigente ? "text-zinc-900" : "text-zinc-600"}`}>{aviso.titulo}</h3>
          {aviso.vigente ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {aviso.vigenteHasta ? `Vigente hasta el ${formatoFecha(aviso.vigenteHasta)}` : "Sin vencimiento"}
            </span>
          ) : (
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600">
              Vencido{aviso.vigenteHasta ? ` el ${formatoFecha(aviso.vigenteHasta)}` : ""}
            </span>
          )}
        </div>

        <p className={`whitespace-pre-wrap text-sm ${aviso.vigente ? "text-zinc-700" : "text-zinc-500"}`}>{aviso.contenido}</p>

        <p className="text-xs text-zinc-500">
          {mostrarAutor ? <span className="font-medium text-zinc-800">{aviso.autor}</span> : aviso.autor}
          {" · "}Publicado el {formatoFechaHora(aviso.fechaPublicacion)}
        </p>

        {mostrarCursos && (
          <ul className="flex flex-wrap gap-1" aria-label="Destinatarios">
            {aviso.aulas.length === 0 ? (
              // Sin cursos = aviso de la institución para todos sus cursos.
              <li className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-800">
                Toda la institución
              </li>
            ) : (
              aviso.aulas.map((a) => (
                <li key={a.id} className="rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-xs text-zinc-700">
                  {a.nombre}{a.turno ? ` · ${NOMBRE_TURNO[a.turno]}` : ""}
                </li>
              ))
            )}
          </ul>
        )}

        {children}
      </div>
    </article>
  );
}
