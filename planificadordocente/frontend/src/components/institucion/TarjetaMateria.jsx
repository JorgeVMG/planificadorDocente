/**
 * TARJETA DE UNA MATERIA DE LA INSTITUCIÓN (sección Materias)
 * -----------------------------------------------------------------------------
 * Todo lo que se hace con una materia, en un solo lugar:
 *   - Encabezado: el nombre, en cuántos cursos se dicta y cuántos siguen sin
 *     docente; "Cambiar nombre" (plegado) y "Quitar materia".
 *   - Tabla: una fila por curso donde se dicta — Curso · Docente a cargo ·
 *     Horarios (CeldasMateria). El curso es un link a su ficha.
 *   - Pie: sumarla a otro curso.
 *
 * Reglas (las aplica la API; acá solo se decide qué botón mostrar):
 *   - una materia se puede quitar de la institución solo si ningún curso la tiene;
 *   - se puede quitar de un curso solo si ahí no tiene docente.
 *
 * Server Component: las partes interactivas son componentes de cliente.
 *   materia  { id, nombre, cursos: [{ cursadaId, aulaId, curso, turno, anioLectivo, docente, horarios, ... }] }
 *   aulas    todos los cursos de la institución [{ id, nombre, turno, anioLectivo }]
 *   soloAula (opcional) id de un curso: muestra solo la fila de ese curso
 */

import Link from "next/link";
import BotonConfirmar from "@/components/ui/BotonConfirmar";
import { CeldaDocente, CeldaHorarios } from "@/components/institucion/CeldasMateria";
import { FormularioRenombrarMateria, FormularioAsignarCurso } from "@/components/institucion/FormulariosMateria";
import { NOMBRE_TURNO } from "@/components/institucion/textos";
import { eliminarMateria, quitarMateria } from "@/lib/acciones-institucion";

// Las tres columnas de la tabla: la misma clase en el encabezado y en cada
// fila para que queden alineadas. @2xl = cuando la TARJETA mide 42rem o más;
// por debajo, todo va en una sola columna.
const COLUMNAS = "grid grid-cols-1 gap-x-6 gap-y-3 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1.5fr)]";
const TITULO_APILADO = "mb-1 text-xs font-medium uppercase tracking-wide text-zinc-400 @2xl:hidden";

export default function TarjetaMateria({ materia, aulas, soloAula = null }) {
  const total = materia.cursos.length;
  const vacantes = materia.cursos.filter((c) => !c.docente).length;
  const visibles = soloAula ? materia.cursos.filter((c) => String(c.aulaId) === String(soloAula)) : materia.cursos;
  const ocupadas = new Set(materia.cursos.map((c) => c.aulaId));
  const disponibles = aulas.filter((a) => !ocupadas.has(a.id));

  return (
    <article className="@container overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
      <header className="flex flex-col gap-3 px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-2">
            <h3 className="break-words text-xl font-semibold text-zinc-900">{materia.nombre}</h3>
            <div className="flex flex-wrap items-center gap-1.5">
              {total === 0 ? (
                <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-600">Sin cursos todavía</span>
              ) : (
                <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-700">
                  En {total} {total === 1 ? "curso" : "cursos"}
                </span>
              )}
              {total > 0 &&
                (vacantes === 0 ? (
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 ring-1 ring-inset ring-emerald-200">
                    {total === 1 ? "Con docente" : "Todos con docente"}
                  </span>
                ) : (
                  <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-200">
                    {vacantes} sin docente
                  </span>
                ))}
            </div>
          </div>
          {/* Una materia que se dicta en algún curso no se puede quitar: ni mostramos el botón */}
          {total === 0 && (
            <BotonConfirmar accion={eliminarMateria} id={materia.id} etiqueta="Quitar materia"
              descripcion={`Quitar la materia ${materia.nombre} de la institución`} />
          )}
        </div>

        <details className="group/nombre">
          <summary className="inline-flex cursor-pointer list-none text-sm font-medium text-sky-700 hover:underline [&::-webkit-details-marker]:hidden">
            <span className="group-open/nombre:hidden">Cambiar nombre</span>
            <span className="hidden group-open/nombre:inline">Cerrar</span>
          </summary>
          <div className="mt-2 flex max-w-xl flex-col gap-1">
            <FormularioRenombrarMateria id={materia.id} nombre={materia.nombre} />
            {total > 0 && (
              <p className="text-sm text-zinc-500">
                El nombre cambia en {total === 1 ? "el curso donde se dicta" : `los ${total} cursos donde se dicta`} y en el aula de sus docentes.
              </p>
            )}
          </div>
        </details>
      </header>

      {visibles.length === 0 ? (
        <p className="border-t border-zinc-100 px-5 py-5 text-sm text-zinc-500">
          {total === 0
            ? "Esta materia todavía no se dicta en ningún curso. Sumala a uno acá abajo."
            : "Esta materia no se dicta en el curso elegido."}
        </p>
      ) : (
        <>
          {/* Encabezado de la tabla: solo cuando las tres columnas entran una al lado de la otra */}
          <div aria-hidden="true"
            className={`${COLUMNAS} hidden border-y border-zinc-100 bg-zinc-50 px-5 py-2 text-xs font-medium uppercase tracking-wide text-zinc-500 @2xl:grid`}>
            <span>Curso</span>
            <span>Docente a cargo</span>
            <span>Horarios</span>
          </div>

          <ul className="divide-y divide-zinc-100 border-t border-zinc-100 @2xl:border-t-0">
            {visibles.map((c) => {
              const lugar = c.curso;
              return (
                <li key={c.cursadaId} className={`${COLUMNAS} px-5 py-4`}>
                  <div className="flex flex-col items-start gap-1">
                    <Link href={`/institucion/cursos?curso=${c.aulaId}`} className="break-words font-medium text-sky-700 hover:underline">
                      {c.curso}
                    </Link>
                    <p className="text-sm text-zinc-500">
                      {[c.turno ? `Turno ${NOMBRE_TURNO[c.turno]?.toLowerCase()}` : null, c.anioLectivo].filter(Boolean).join(" · ")}
                    </p>
                    {/* Con docente no se puede quitar del curso: ni mostramos el botón */}
                    {!c.docente && (
                      <BotonConfirmar accion={quitarMateria} id={c.cursadaId} etiqueta="Quitar del curso"
                        descripcion={`Quitar ${materia.nombre} de ${c.curso}`} />
                    )}
                  </div>
                  <div>
                    <p className={TITULO_APILADO}>Docente a cargo</p>
                    <CeldaDocente materia={c} lugar={lugar} />
                  </div>
                  <div>
                    <p className={TITULO_APILADO}>Horarios</p>
                    <CeldaHorarios materia={c} lugar={lugar} />
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <footer className="border-t border-zinc-100 bg-zinc-50 px-5 py-4">
        {disponibles.length > 0 ? (
          <FormularioAsignarCurso materia={{ id: materia.id, nombre: materia.nombre }} aulas={disponibles} />
        ) : (
          <p className="text-sm text-zinc-500">
            {aulas.length === 0 ? (
              <>Todavía no hay cursos. Creá el primero en <Link href="/institucion/cursos" className="font-medium text-sky-700 hover:underline">Cursos</Link>.</>
            ) : (
              "Ya está en todos los cursos de la institución."
            )}
          </p>
        )}
      </footer>
    </article>
  );
}
