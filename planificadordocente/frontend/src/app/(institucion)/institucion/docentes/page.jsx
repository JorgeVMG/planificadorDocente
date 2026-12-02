/**
 * PÁGINA /institucion/docentes — los docentes de la institución
 * -----------------------------------------------------------------------------
 * Un docente aparece acá cuando la institución acepta su solicitud. Por cada
 * uno: datos de contacto, materias que dicta con sus horarios y horas por
 * semana. Acciones:
 *   - "Quitar" de una materia: la materia queda libre y su link vuelve a servir.
 *   - "Desvincular": solo si ya no dicta nada en la institución.
 */

import { exigirUsuario } from "@/lib/sesion";
import { pedirApi } from "@/lib/api";
import Alerta from "@/components/ui/Alerta";
import BotonConfirmar from "@/components/ui/BotonConfirmar";
import { NOMBRE_TURNO, DIA_CORTO } from "@/components/institucion/textos";
import { formatoDuracion } from "@/lib/horarios";
import { quitarDeMateria, desvincularDocente } from "@/lib/acciones-docentes";

export const metadata = {
  title: "Docentes | Mi Agenda Docente",
};

// fecha_inicio es una columna DATE: llega como "2026-10-06T00:00:00.000Z".
// Se formatea en UTC a propósito: en hora argentina (UTC-3) esa medianoche
// sería el 5 de octubre a las 21 h, y mostraría el día anterior.
const formatoFecha = new Intl.DateTimeFormat("es-AR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export default async function PaginaDocentes() {
  await exigirUsuario("institucion");
  const { ok, datos } = await pedirApi("/institucion/docentes");
  const docentes = ok ? datos.docentes : [];

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
      <header>
        <h1 className="text-2xl font-semibold text-zinc-900">Docentes</h1>
        <p className="text-sm text-zinc-500">
          {docentes.length} {docentes.length === 1 ? "docente" : "docentes"} en la institución
        </p>
      </header>

      {!ok && <Alerta>{datos.error ?? "No se pudieron cargar los docentes."}</Alerta>}

      {ok && docentes.length === 0 && (
        <p className="rounded-lg border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">
          Todavía no hay docentes. Aparecen acá cuando aceptás una solicitud desde la sección Solicitudes.
        </p>
      )}

      <ul className="grid grid-cols-1 gap-4 @3xl:grid-cols-2">
        {docentes.map((d) => (
          <li key={d.id} className="flex min-w-0 flex-col rounded-xl border border-zinc-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 px-5 py-4">
              <div className="min-w-0">
                <h2 className="font-semibold text-zinc-900">{d.nombre}</h2>
                <p className="break-words text-sm text-zinc-500">
                  DNI {d.dni} · {d.email}
                  {d.telefono ? ` · ${d.telefono}` : ""}
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  {d.desde ? `En la institución desde el ${formatoFecha.format(new Date(d.desde))} · ` : ""}
                  {d.minutosSemanales > 0 ? `${formatoDuracion(d.minutosSemanales)} por semana` : "Sin horarios"}
                </p>
              </div>
              {/* Solo se puede desvincular a quien ya no dicta nada */}
              {d.materias.length === 0 && (
                <BotonConfirmar
                  accion={desvincularDocente.bind(null, d.id)}
                  id={d.id}
                  etiqueta="Desvincular"
                  descripcion={`Desvincular a ${d.nombre} de la institución`}
                />
              )}
            </div>

            {d.materias.length === 0 ? (
              <p className="px-5 py-4 text-sm text-zinc-500">No dicta ninguna materia por ahora.</p>
            ) : (
              <ul className="divide-y divide-zinc-100">
                {d.materias.map((m) => (
                  <li key={m.cursadaId} className="flex flex-wrap items-start justify-between gap-2 px-5 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-zinc-900">
                        {m.materia} <span className="font-normal text-zinc-500">· {m.aula} · Turno {NOMBRE_TURNO[m.turno]?.toLowerCase()} · {m.anioLectivo}</span>
                      </p>
                      <p className="mt-1 text-xs tabular-nums text-zinc-600">
                        {m.horarios.length === 0
                          ? "Sin horarios cargados"
                          : m.horarios.map((h) => `${DIA_CORTO[h.dia]} ${h.horaInicio}–${h.horaFin}`).join(" · ")}
                      </p>
                    </div>
                    <BotonConfirmar
                      accion={quitarDeMateria.bind(null, d.id, m.cursadaId)}
                      id={m.cursadaId}
                      etiqueta="Quitar"
                      descripcion={`Quitar a ${d.nombre} de ${m.materia} en ${m.aula}`}
                    />
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}