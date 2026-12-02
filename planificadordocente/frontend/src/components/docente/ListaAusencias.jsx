/**
 * HISTORIAL DE AUSENCIAS DEL DOCENTE
 * -----------------------------------------------------------------------------
 * Cada ausencia muestra fecha, materia, motivo y los contenidos pendientes con
 * su seguimiento: "Pendiente" hasta que el docente los da y toca
 * "Marcar como recuperado".
 *
 * Server Component: el botón de recuperado es un <form> común cuya acción es
 * una Server Action con los datos atados (.bind) — no necesita JavaScript propio.
 */

import BotonConfirmar from "@/components/ui/BotonConfirmar";
import { marcarRecuperada, eliminarAusencia } from "@/lib/acciones-ausencias";
import { NOMBRE_MOTIVO, formatoFechaCorta, formatoFecha } from "@/lib/formatos";

export default function ListaAusencias({ ausencias }) {
  if (ausencias.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">
        No hay ausencias registradas.
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {ausencias.map((a) => (
        <li key={a.id} className="flex flex-col gap-2 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-semibold capitalize text-zinc-900" title={formatoFecha(a.fecha)}>
                {formatoFechaCorta(a.fecha)} <span className="font-normal normal-case text-zinc-500">{a.fecha.slice(0, 4)}</span>
              </p>
              <p className="text-sm text-zinc-600">{a.materia} · {a.aula} · {a.institucion}</p>
            </div>
            <div className="flex flex-wrap gap-1">
              <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700">
                {NOMBRE_MOTIVO[a.motivo] ?? a.motivo}
              </span>
              {a.avisoPublicado && (
                <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-800">Avisado en el mural</span>
              )}
            </div>
          </div>

          {a.detalle && <p className="text-sm text-zinc-700">{a.detalle}</p>}

          {a.contenidosPendientes && (
            <div className="rounded-md bg-zinc-50 p-3">
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Contenidos pendientes</p>
                {a.recuperada ? (
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">Recuperado</span>
                ) : (
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">Pendiente</span>
                )}
              </div>
              <p className="whitespace-pre-wrap text-sm text-zinc-700">{a.contenidosPendientes}</p>
              <form action={marcarRecuperada.bind(null, a.id, !a.recuperada)} className="mt-2">
                <button type="submit" className="text-sm font-medium text-sky-700 hover:underline">
                  {a.recuperada ? "Volver a pendiente" : "Marcar como recuperado"}
                </button>
              </form>
            </div>
          )}

          <div className="border-t border-zinc-100 pt-2">
            <BotonConfirmar accion={eliminarAusencia} id={a.id} etiqueta="Eliminar"
              descripcion={`Eliminar la ausencia del ${formatoFecha(a.fecha)}`} />
          </div>
        </li>
      ))}
    </ul>
  );
}
