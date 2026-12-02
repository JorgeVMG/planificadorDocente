/**
 * TARJETA DE UN EXAMEN O TP — sección "Exámenes y TP"
 * -----------------------------------------------------------------------------
 * La fecha a la izquierda (como en una agenda), y a la derecha el título, la
 * materia, la consigna y las herramientas: el asistente de IA (revisar y
 * variar), el PDF, editar y eliminar. Las variantes aceptadas van adentro de la
 * tarjeta de su examen original, cada una con las mismas herramientas salvo
 * "Variar" (las variantes se piden siempre desde el original).
 * Server Component: los botones son componentes cliente.
 *
 *   evaluacion  un elemento de GET /docente/evaluaciones
 *   variantes   las variantes de esa evaluación (mismo formato)
 *   hoy         "AAAA-MM-DD", para marcar "Hoy"
 *   ia          { disponible, proveedor }
 */

import Link from "next/link";
import ModalRevision from "@/components/docente/ModalRevision";
import ModalVariantes from "@/components/docente/ModalVariantes";
import FormularioActividad from "@/components/docente/FormularioActividad";
import BotonEliminarActividad from "@/components/docente/BotonEliminarActividad";
import { NOMBRE_EVALUACION } from "@/lib/formatos";

const formato = (texto, opciones) =>
  new Intl.DateTimeFormat("es-AR", { timeZone: "UTC", ...opciones }).format(new Date(`${texto}T00:00:00Z`));

/** La consigna desplegable, o el aviso de que falta (sin consigna la IA no puede trabajar). */
function Consigna({ evaluacion }) {
  const texto = (evaluacion.contenido || evaluacion.descripcion || "").trim();
  if (!texto) {
    return (
      <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
        Sin consigna. Cargala con “Editar” para poder revisarla o variarla con IA.
      </p>
    );
  }
  return (
    <details className="group rounded-md bg-hoja px-3 py-2 text-sm">
      <summary className="cursor-pointer list-none text-zinc-700">
        <span className="font-medium text-tinta">Consigna</span>
        <span className="text-zinc-500 group-open:hidden"> — {texto.split("\n")[0].slice(0, 90)}{texto.length > 90 || texto.includes("\n") ? "…" : ""}</span>
      </summary>
      <p className="mt-2 whitespace-pre-wrap text-zinc-800">{texto}</p>
    </details>
  );
}

/** Revisar, (variar), PDF, editar y eliminar: mismo orden en todas las tarjetas. */
function Herramientas({ evaluacion, ia, conVariar }) {
  const conConsigna = Boolean((evaluacion.contenido || evaluacion.descripcion || "").trim());
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <ModalRevision actividad={evaluacion} ia={ia} />
      {conVariar && <ModalVariantes actividad={evaluacion} cursadaId={evaluacion.cursadaId} ia={ia} />}
      {/* <a> y no <Link>: es una descarga (route handler), no una página */}
      {conConsigna && (
        <a href={`/docente/evaluaciones/${evaluacion.id}/pdf`} className="text-sm text-sky-700 underline underline-offset-4 hover:text-sky-900">
          Descargar PDF
        </a>
      )}
      <FormularioActividad cursadaId={evaluacion.cursadaId} actividad={evaluacion} />
      <BotonEliminarActividad actividadId={evaluacion.id} />
    </div>
  );
}

export default function TarjetaEvaluacion({ evaluacion, variantes = [], hoy, ia }) {
  const e = evaluacion;
  const pasada = e.fecha && e.fecha < hoy;

  return (
    <article id={`evaluacion-${e.id}`}
      className="grid scroll-mt-20 gap-x-5 gap-y-3 rounded-xl bg-white p-5 ring-1 ring-renglon target:ring-2 target:ring-violet-400 @xl:grid-cols-[5.5rem_1fr]">
      {/* Fecha */}
      <div className={`flex items-baseline gap-2 @xl:flex-col @xl:items-start @xl:gap-0 ${pasada ? "text-zinc-400" : "text-tinta"}`}>
        {e.fecha ? (
          <>
            <span className="text-xs first-letter:uppercase">{e.fecha === hoy ? "Hoy" : formato(e.fecha, { weekday: "short" }).replace(".", "")}</span>
            <span className="text-3xl font-bold leading-none tabular-nums">{formato(e.fecha, { day: "numeric" })}</span>
            <span className="text-xs">{formato(e.fecha, { month: "short", year: "numeric" }).replace(".", "")}</span>
          </>
        ) : (
          <span className="text-sm text-zinc-500">Sin fecha</span>
        )}
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold text-zinc-900">{e.titulo}</h3>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${e.tipo === "examen" ? "bg-sky-50 text-sky-800" : "bg-emerald-50 text-emerald-800"}`}>
              {NOMBRE_EVALUACION[e.tipo]}
            </span>
          </div>
          <p className="text-sm text-zinc-500">
            <Link href={`/docente/cursadas/${e.cursadaId}`} className="hover:text-sky-800 hover:underline">
              {e.materia} · {e.aula}
            </Link>{" "}
            · {e.institucion}
            {e.cantidadAdjuntos > 0 && ` · ${e.cantidadAdjuntos} ${e.cantidadAdjuntos === 1 ? "archivo" : "archivos"}`}
          </p>
        </div>

        <Consigna evaluacion={e} />
        <Herramientas evaluacion={e} ia={ia} conVariar={!e.actividad_referencia_id} />

        {variantes.length > 0 && (
          <div className="flex flex-col gap-3 border-t border-renglon pt-3">
            <p className="text-sm font-medium text-violet-800">
              {variantes.length === 1 ? "1 variante con IA" : `${variantes.length} variantes con IA`}
            </p>
            {variantes.map((v) => (
              <div key={v.id} id={`evaluacion-${v.id}`}
                className="flex scroll-mt-20 flex-col gap-2 border-l-2 border-violet-200 pl-4 target:border-violet-500">
                <p className="font-medium text-zinc-900">{v.titulo}</p>
                <Consigna evaluacion={v} />
                <Herramientas evaluacion={v} ia={ia} conVariar={false} />
              </div>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
