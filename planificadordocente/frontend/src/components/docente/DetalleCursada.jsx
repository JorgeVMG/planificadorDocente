/**
 * PLANIFICACIÓN DE UNA MATERIA (pestaña "Planificación" — aporte de Jorge)
 * -----------------------------------------------------------------------------
 * Arriba: el encabezado común con las pestañas del aula y un resumen de la
 * planificación (cuántos temas y cuántas clases suman).
 * Después: el encabezado de la planificación anual (fundamentación, objetivos,
 * criterios de acreditación, bibliografía) y los temas, exámenes y trabajos
 * prácticos, cada uno con su duración en clases, sus adjuntos y botones para
 * editarlo o eliminarlo. El asistente de IA para exámenes y TP está en la
 * sección "Exámenes y TP": acá cada uno tiene un link directo a su tarjeta.
 */

import Link from "next/link";

import Alerta from "@/components/ui/Alerta";
import EncabezadoCursada from "@/components/aula/EncabezadoCursada";
import FormularioActividad from "@/components/docente/FormularioActividad";
import AdjuntosActividad from "@/components/docente/AdjuntosActividad";
import BotonEliminarActividad from "@/components/docente/BotonEliminarActividad";
import PlanificacionAnual from "@/components/docente/PlanificacionAnual";
import { guardarPlanificacion } from "@/lib/acciones-planificacion";
import { formatoFecha } from "@/lib/formatos";

/** Totales de la planificación para el resumen (las variantes de IA no suman: son el mismo examen). */
function resumir(todas) {
  const actividades = todas.filter((a) => !a.actividad_referencia_id);
  const contar = (tipo) => actividades.filter((a) => a.tipo === tipo).length;
  return {
    temas: contar("tema"),
    examenes: contar("examen"),
    practicos: contar("trabajo_practico"),
    // duracion_clases = cuántas clases ocupa cada tema (lo carga el docente)
    clases: actividades.reduce((total, a) => total + (a.duracion_clases ?? 0), 0),
  };
}

export default function DetalleCursada({ cursada }) {
  if (!cursada) {
    return <Alerta>No se recibieron los datos del aula.</Alerta>;
  }

  // La API de detalle (GET /docente/cursadas/:id) manda materia y aula como
  // objetos; el encabezado común usa la forma plana.
  const encabezado = {
    id: cursada.cursadaId,
    materia: cursada.materia?.nombre,
    aula: cursada.aula?.nombre,
    turno: cursada.aula?.turno,
    anioLectivo: cursada.aula?.anioLectivo,
    institucion: cursada.aula?.institucion,
  };

  const actividades = cursada.actividades ?? [];
  const total = resumir(actividades);
  const tituloPorId = Object.fromEntries(actividades.map((a) => [a.id, a.titulo]));

  return (
    <>
      <EncabezadoCursada cursada={encabezado} activa="planificacion" />

      {actividades.length > 0 && (
        <p className="rounded-md bg-sky-50 px-3 py-2 text-sm text-sky-900">
          {total.temas} {total.temas === 1 ? "tema" : "temas"} · {total.clases} clases planificadas ·{" "}
          {total.examenes} {total.examenes === 1 ? "examen" : "exámenes"} · {total.practicos}{" "}
          {total.practicos === 1 ? "trabajo práctico" : "trabajos prácticos"}
        </p>
      )}

      <PlanificacionAnual
        planificacion={cursada.planificacion}
        accionGuardar={guardarPlanificacion.bind(null, cursada.cursadaId)}
        hrefPdf={`/docente/cursadas/${cursada.cursadaId}/planificacion/pdf`}
      />

      <FormularioActividad cursadaId={cursada.cursadaId} />

      {/* Listado de actividades y sus respectivos adjuntos. */}
      <section className="flex flex-col gap-4">
        <div>
          <h2 className="text-lg font-semibold text-zinc-900">
            Temas, exámenes y trabajos prácticos
          </h2>
          <p className="mt-1 text-sm text-zinc-500">
            Ordenados por el número de orden y la fecha. Cada uno muestra cuántas
            clases le dedicás y sus archivos.
          </p>
        </div>

        {actividades.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-6 text-sm text-zinc-600">
            Todavía no hay actividades. Podés crear la primera con el
            formulario de arriba.
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {actividades.map((actividad) => (
              <article
                key={actividad.id}
                className="flex flex-col gap-4 rounded-xl border border-zinc-200 bg-white p-5"
              >
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-semibold text-zinc-900">
                        {actividad.titulo}
                      </h3>

                      {actividad.tipo && (
                        <span className="rounded-full bg-sky-50 px-2 py-1 text-xs font-medium text-sky-800">
                          {actividad.tipo === "tema"
                            ? "Tema"
                            : actividad.tipo === "examen"
                              ? "Examen"
                              : actividad.tipo === "trabajo_practico"
                                ? "Trabajo práctico"
                                : actividad.tipo}
                        </span>
                      )}

                      {/* Variante aceptada de un examen/TP generada con IA (requisito "variar exámenes"). */}
                      {actividad.actividad_referencia_id && (
                        <span className="rounded-full bg-violet-50 px-2 py-1 text-xs font-medium text-violet-800">
                          Variante con IA{tituloPorId[actividad.actividad_referencia_id] ? ` de “${tituloPorId[actividad.actividad_referencia_id]}”` : ""}
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-4">
                      {/* Exámenes y TP: el asistente de IA está en su sección. */}
                      {(actividad.tipo === "examen" || actividad.tipo === "trabajo_practico") && (
                        <Link href={`/docente/evaluaciones?materia=${cursada.cursadaId}#evaluacion-${actividad.id}`}
                          className="shrink-0 text-sm text-violet-700 underline underline-offset-4 hover:text-violet-900">
                          Revisar o variar con IA
                        </Link>
                      )}
                      <FormularioActividad
                        cursadaId={cursada.cursadaId}
                        actividad={actividad}
                      />
                      <BotonEliminarActividad
                        actividadId={actividad.id}
                      />
                    </div>
                  </div>

                  {(actividad.orden != null || actividad.duracion_clases || actividad.fecha) && (
                    <p className="text-sm text-zinc-500">
                      {[
                        actividad.orden != null && `Orden ${actividad.orden}`,
                        actividad.duracion_clases &&
                          `${actividad.duracion_clases} ${actividad.duracion_clases === 1 ? "clase" : "clases"}`,
                        actividad.fecha && `Fecha: ${formatoFecha(String(actividad.fecha).slice(0, 10))}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}

                  {actividad.descripcion && (
                    <p className="whitespace-pre-wrap text-sm text-zinc-700">
                      {actividad.descripcion}
                    </p>
                  )}

                  {actividad.contenido && (
                    <div className="rounded-md bg-zinc-50 p-3">
                      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-zinc-500">
                        Consignas
                      </p>
                      <p className="whitespace-pre-wrap text-sm text-zinc-700">
                        {actividad.contenido}
                      </p>
                    </div>
                  )}
                </div>

                <div className="border-t border-zinc-100 pt-4">
                  <AdjuntosActividad
                    actividadId={actividad.id}
                    adjuntosIniciales={actividad.adjuntos}
                  />
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

