/**
 * PLANILLA COMPLETA DEL CURSO (solo lectura) — pestaña "Planilla"
 * -----------------------------------------------------------------------------
 * Todo el seguimiento de la materia en una sola tabla (la idea de la planilla
 * de Jorge): asistencia de cada día, nota de cada evaluación, % de asistencia,
 * promedio y la última anotación. Para cargar o corregir datos están las
 * pestañas Alumnos, Asistencia y Notas.
 *
 * La API ya manda las columnas (dias, evaluaciones) y, por alumno:
 *   asistencias[dia] → estado      notas[clave] → valor
 * Acá solo se dibuja. Server Component: no tiene estado.
 */

import { ESTADOS_ASISTENCIA, formatoFecha, formatoFechaCorta } from "@/lib/formatos";

// Tailwind solo genera las clases que aparecen escritas enteras en el código
// (no sirve armarlas con `bg-${color}-50`).
const ESTILO_ESTADO = {
  emerald: "bg-emerald-50 text-emerald-700",
  red: "bg-red-50 text-red-700",
  amber: "bg-amber-50 text-amber-700",
  sky: "bg-sky-50 text-sky-700",
};

const ESTADOS = Object.fromEntries(ESTADOS_ASISTENCIA.map((e) => [e.valor, e]));

const Vacio = () => <span className="text-zinc-300">—</span>;

function CeldaAsistencia({ estado }) {
  const e = ESTADOS[estado];
  if (!e) return <Vacio />;
  return (
    <span
      title={e.etiqueta}
      className={`inline-flex h-6 w-6 items-center justify-center rounded text-xs font-semibold ${ESTILO_ESTADO[e.color]}`}
    >
      <span aria-hidden="true">{e.corta}</span>
      <span className="sr-only">{e.etiqueta}</span>
    </span>
  );
}

export default function TablaPlanilla({ dias, evaluaciones, alumnos }) {
  return (
    <div className="flex flex-col gap-2">
      {/* relative: los textos sr-only son absolute; sin esto ensanchan la página en el celular */}
      <div className="relative overflow-x-auto rounded-xl border border-zinc-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-500">
            {/* Fila 1: grupos de columnas */}
            <tr className="border-b border-zinc-200">
              <th scope="col" rowSpan={2} className="sticky left-0 z-10 bg-zinc-50 px-4 py-2 uppercase tracking-wide">
                Alumno
              </th>
              <th scope="colgroup" colSpan={dias.length + 1} className="border-l border-zinc-200 px-3 py-1.5 text-center uppercase tracking-wide">
                Asistencia
              </th>
              <th scope="colgroup" colSpan={evaluaciones.length + 1} className="border-l border-zinc-200 px-3 py-1.5 text-center uppercase tracking-wide">
                Notas
              </th>
              <th scope="col" rowSpan={2} className="border-l border-zinc-200 px-4 py-2 uppercase tracking-wide">
                Última anotación
              </th>
            </tr>
            {/* Fila 2: una columna por día y por evaluación */}
            <tr>
              {dias.map((dia, i) => (
                <th key={dia} scope="col" className={`whitespace-nowrap px-2 py-2 text-center font-medium ${i === 0 ? "border-l border-zinc-200" : ""}`}>
                  {formatoFechaCorta(dia)}
                </th>
              ))}
              <th scope="col" className={`px-3 py-2 text-center font-semibold text-zinc-700 ${dias.length === 0 ? "border-l border-zinc-200" : ""}`}>
                %
              </th>
              {evaluaciones.map((ev, i) => (
                <th key={ev.clave} scope="col" className={`px-3 py-2 text-center font-medium ${i === 0 ? "border-l border-zinc-200" : ""}`}>
                  <span className="block text-zinc-800">{ev.tipoEvaluacion}</span>
                  <span className="block font-normal">
                    {formatoFechaCorta(ev.fecha)}
                    {ev.periodo ? ` · ${ev.periodo}` : ""}
                  </span>
                </th>
              ))}
              <th scope="col" className={`px-3 py-2 text-center font-semibold text-zinc-700 ${evaluaciones.length === 0 ? "border-l border-zinc-200" : ""}`}>
                Promedio
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-zinc-100">
            {alumnos.map((a) => (
              <tr key={a.matriculaId}>
                <th scope="row" className="sticky left-0 whitespace-nowrap bg-white px-4 py-2 font-medium text-zinc-900">
                  {a.apellido}, {a.nombre}
                </th>

                {dias.map((dia, i) => (
                  <td key={dia} className={`px-2 py-2 text-center ${i === 0 ? "border-l border-zinc-100" : ""}`}>
                    <CeldaAsistencia estado={a.asistencias[dia]} />
                  </td>
                ))}
                <td className={`px-3 py-2 text-center tabular-nums ${dias.length === 0 ? "border-l border-zinc-100" : ""}`}>
                  {a.asistencia.porcentaje == null ? (
                    <Vacio />
                  ) : (
                    <span className={a.asistencia.porcentaje < 75 ? "font-semibold text-red-700" : "text-zinc-900"}>
                      {a.asistencia.porcentaje}%
                    </span>
                  )}
                </td>

                {evaluaciones.map((ev, i) => {
                  const valor = a.notas[ev.clave];
                  return (
                    <td key={ev.clave} className={`px-3 py-2 text-center tabular-nums ${i === 0 ? "border-l border-zinc-100" : ""}`}>
                      {valor == null ? (
                        <Vacio />
                      ) : (
                        <span className={valor < 6 ? "font-semibold text-red-700" : "text-zinc-900"}>{valor}</span>
                      )}
                    </td>
                  );
                })}
                <td className={`px-3 py-2 text-center font-semibold tabular-nums text-zinc-900 ${evaluaciones.length === 0 ? "border-l border-zinc-100" : ""}`}>
                  {a.promedio ?? <Vacio />}
                </td>

                <td className="min-w-56 border-l border-zinc-100 px-4 py-2 text-zinc-600">
                  {a.ultimaObservacion ? (
                    <div className="max-w-xs">
                      <p className="line-clamp-2">{a.ultimaObservacion.texto}</p>
                      <span className="text-xs text-zinc-400">
                        {formatoFecha(a.ultimaObservacion.fecha)}
                        {a.ultimaObservacion.tipo ? ` · ${a.ultimaObservacion.tipo}` : ""}
                      </span>
                    </div>
                  ) : (
                    <Vacio />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-zinc-500">
        Referencias: {ESTADOS_ASISTENCIA.map((e) => `${e.corta} = ${e.etiqueta}`).join(" · ")}. En rojo: asistencia
        menor al 75 % y notas menores a 6.
      </p>
    </div>
  );
}
