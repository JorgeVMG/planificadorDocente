/**
 * LÍNEA DE TIEMPO DE LICENCIAS (docente e institución)
 * -----------------------------------------------------------------------------
 * A la izquierda la fecha de inicio en número grande; en el medio una línea de
 * renglón con un punto por licencia (su color dice cómo quedó la
 * justificación); a la derecha quién/dónde, el motivo, la etiqueta de estado y
 * la tira de días por curso.
 *
 * Server Component: solo dibuja. Las acciones llegan armadas desde la página.
 *
 *   grupos        [{ clave, titulo, licencias }] (por mes, o "Para resolver"...)
 *   titular       licencia => texto del encabezado (institución o docente)
 *   subtitulo     licencia => texto chico debajo (motivo, fecha de pedido...)
 *   pie           (opcional) licencia => nodo al final (cancelar, justificar)
 *   extraCurso    (opcional) curso, licencia => nodo al final de cada fila de la tira
 *   debajoFecha   (opcional) licencia => texto bajo la fecha (por defecto "al vie 28/11")
 */

import { partesDeFecha } from "@/lib/licencias";
import EtiquetaEstado from "@/components/licencias/EtiquetaEstado";
import TiraDeDias from "@/components/licencias/TiraDeDias";

const PUNTO = { pendiente: "border-zinc-400", justificada: "border-verde", injustificada: "border-bordo" };

function Licencia({ licencia, titular, subtitulo, pie, extraCurso, debajoFecha }) {
  const { dia, resto } = partesDeFecha(licencia.desde, licencia.hasta);
  return (
    <li className="grid grid-cols-[3.5rem_1.25rem_minmax(0,1fr)] gap-x-2 sm:grid-cols-[4.5rem_1.5rem_minmax(0,1fr)] sm:gap-x-3">
      <div className="pt-3 text-right">
        <div className="text-3xl font-light leading-none tracking-tight text-tinta tabular-nums">{dia}</div>
        <div className="mt-1 text-xs text-zinc-500">{debajoFecha ? debajoFecha(licencia) : resto}</div>
      </div>

      <div aria-hidden="true" className="relative">
        <span className="absolute inset-y-0 left-1/2 border-l border-renglon" />
        <span className={`absolute left-1/2 top-5 size-3 -translate-x-1/2 rounded-full border-2 bg-hoja ${PUNTO[licencia.justificacion]}`} />
      </div>

      <article className="min-w-0 border-b border-renglon pb-5 pt-3">
        <header className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-[0.95rem] font-medium text-tinta">{titular(licencia)}</h3>
            <p className="text-xs text-zinc-500">{subtitulo(licencia)}</p>
          </div>
          <EtiquetaEstado justificacion={licencia.justificacion} />
        </header>

        {licencia.observacion && (
          <p className="mt-2 text-sm text-zinc-600">
            <span className="text-zinc-500">Nota de la institución:</span> {licencia.observacion}
          </p>
        )}

        <div className="mt-2">
          <TiraDeDias cursos={licencia.cursos} extra={extraCurso ? (curso) => extraCurso(curso, licencia) : undefined} />
        </div>

        {pie && <div className="mt-3">{pie(licencia)}</div>}
      </article>
    </li>
  );
}

export default function LineaDeTiempo({ grupos, ...props }) {
  return (
    <div className="flex flex-col">
      {grupos.map((grupo) => (
        <section key={grupo.clave} aria-label={grupo.titulo} className="flex flex-col [&:not(:first-child)]:mt-6">
          <h2 className="mb-1 flex items-center gap-3 pl-[4.25rem] text-sm text-zinc-500 after:flex-1 after:border-t after:border-renglon sm:pl-24">
            {grupo.titulo}
          </h2>
          <ol className="flex flex-col">
            {grupo.licencias.map((licencia) => (
              <Licencia key={licencia.id} licencia={licencia} {...props} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
