/**
 * PLANILLA DE NOTAS: alumnos en filas, evaluaciones en columnas
 * -----------------------------------------------------------------------------
 * La API ya manda las columnas (evaluaciones) y, por alumno, un objeto
 * notas[clave] con la nota de cada columna. Acá solo se dibuja la tabla.
 * Cada nota tiene una "×" para borrarla si se cargó mal.
 */

import BotonConfirmar from "@/components/ui/BotonConfirmar";
import { eliminarNota } from "@/lib/acciones-planilla";
import { formatoFechaCorta } from "@/lib/formatos";

export default function TablaNotas({ cursadaId, evaluaciones, alumnos }) {
  if (evaluaciones.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">
        Todavía no hay notas. Cargá la primera evaluación con el formulario.
      </p>
    );
  }

  const borrar = eliminarNota.bind(null, cursadaId);

  // relative: los textos ocultos (sr-only) usan position absolute; sin esto se
  // escapan del contenedor con scroll y ensanchan la página en el celular.
  return (
    <div className="relative overflow-x-auto rounded-xl border border-zinc-200 bg-white">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-500">
          <tr>
            <th scope="col" className="sticky left-0 bg-zinc-50 px-4 py-2 uppercase tracking-wide">Alumno</th>
            {evaluaciones.map((ev) => (
              <th key={ev.clave} scope="col" className="px-3 py-2 text-center font-medium">
                <span className="block text-zinc-800">{ev.tipoEvaluacion}</span>
                <span className="block font-normal">{formatoFechaCorta(ev.fecha)}{ev.periodo ? ` · ${ev.periodo}` : ""}</span>
              </th>
            ))}
            <th scope="col" className="px-4 py-2 text-center uppercase tracking-wide">Promedio</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {alumnos.map((a) => (
            <tr key={a.matriculaId}>
              <th scope="row" className="sticky left-0 whitespace-nowrap bg-white px-4 py-2 font-medium text-zinc-900">
                {a.apellido}, {a.nombre}
              </th>
              {evaluaciones.map((ev) => {
                const nota = a.notas[ev.clave];
                return (
                  <td key={ev.clave} className="px-3 py-2 text-center tabular-nums">
                    {nota ? (
                      <span className="inline-flex items-center gap-1">
                        <span className={nota.valor < 6 ? "font-semibold text-red-700" : "text-zinc-900"}>{nota.valor}</span>
                        <BotonConfirmar compacto accion={borrar} id={nota.id}
                          descripcion={`Borrar la nota de ${a.apellido} en ${ev.tipoEvaluacion}`} />
                      </span>
                    ) : (
                      <span className="text-zinc-300">—</span>
                    )}
                  </td>
                );
              })}
              <td className="px-4 py-2 text-center font-semibold tabular-nums text-zinc-900">
                {a.promedio ?? <span className="font-normal text-zinc-400">—</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
