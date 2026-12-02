/**
 * PLANILLA DE ALUMNOS DEL CURSO
 * -----------------------------------------------------------------------------
 * Una fila por alumno con: asistencia en esta materia (porcentaje y conteo
 * P/A/T/J), promedio de notas, sus anotaciones y el botón para darlo de baja.
 *
 * Server Component: los datos ya vienen calculados por la API. Las anotaciones
 * se despliegan con <details> (HTML puro, sin JavaScript propio).
 */

import BotonConfirmar from "@/components/ui/BotonConfirmar";
import FormularioObservacion from "@/components/aula/FormularioObservacion";
import { darDeBajaAlumno, eliminarObservacion } from "@/lib/acciones-planilla";
import { formatoFecha } from "@/lib/formatos";

/** Color del porcentaje: verde ≥ 80 %, ámbar ≥ 60 %, rojo debajo. */
function colorAsistencia(porcentaje) {
  if (porcentaje === null) return "text-zinc-400";
  if (porcentaje >= 80) return "text-emerald-700";
  if (porcentaje >= 60) return "text-amber-700";
  return "text-red-700";
}

export default function TablaAlumnos({ cursadaId, alumnos }) {
  if (alumnos.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">
        Todavía no hay alumnos en este curso. Cargalos con el formulario.
      </p>
    );
  }

  // relative: los textos ocultos (sr-only) usan position absolute; sin esto se
  // escapan del contenedor con scroll y ensanchan la página en el celular.
  return (
    <div className="relative overflow-x-auto rounded-xl border border-zinc-200 bg-white">
      <table className="w-full min-w-[40rem] text-left text-sm">
        <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
          <tr>
            <th scope="col" className="px-4 py-2">Alumno</th>
            <th scope="col" className="px-4 py-2">Asistencia</th>
            <th scope="col" className="px-4 py-2">Promedio</th>
            <th scope="col" className="px-4 py-2">Anotaciones</th>
            <th scope="col" className="px-4 py-2"><span className="sr-only">Acciones</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100 align-top">
          {alumnos.map((a) => (
            <tr key={a.matriculaId}>
              <th scope="row" className="px-4 py-3 font-normal">
                <span className="font-medium text-zinc-900">{a.apellido}, {a.nombre}</span>
                {a.dni && <span className="block text-xs text-zinc-500">DNI {a.dni}</span>}
                {a.contactoTutor && <span className="block text-xs text-zinc-500">Tutor: {a.contactoTutor}</span>}
              </th>

              <td className="px-4 py-3">
                <span className={`font-semibold tabular-nums ${colorAsistencia(a.asistencia.porcentaje)}`}>
                  {a.asistencia.porcentaje === null ? "—" : `${a.asistencia.porcentaje} %`}
                </span>
                {a.asistencia.total > 0 && (
                  <span className="block text-xs tabular-nums text-zinc-500">
                    P {a.asistencia.presente} · A {a.asistencia.ausente} · T {a.asistencia.tarde} · J {a.asistencia.justificado}
                  </span>
                )}
              </td>

              <td className="px-4 py-3 font-semibold tabular-nums text-zinc-900">
                {a.promedio === null ? <span className="font-normal text-zinc-400">—</span> : a.promedio}
              </td>

              <td className="px-4 py-3">
                <details className="group">
                  <summary className="cursor-pointer text-sm text-sky-700 hover:underline">
                    {a.observaciones.length === 0 ? "Agregar" : `Ver (${a.observaciones.length})`}
                  </summary>
                  <div className="mt-2 flex w-64 flex-col gap-3">
                    {a.observaciones.length > 0 && (
                      <ul className="flex flex-col gap-2">
                        {a.observaciones.map((o) => (
                          <li key={o.id} className="rounded-md bg-zinc-50 p-2">
                            <div className="flex items-start justify-between gap-2 text-xs text-zinc-500">
                              <span>{formatoFecha(o.fecha)}{o.tipo ? ` · ${o.tipo}` : ""}</span>
                              <BotonConfirmar compacto accion={eliminarObservacion.bind(null, cursadaId)} id={o.id}
                                descripcion={`Borrar la anotación del ${formatoFecha(o.fecha)}`} />
                            </div>
                            <p className="whitespace-pre-wrap text-sm text-zinc-700">{o.texto}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                    <FormularioObservacion cursadaId={cursadaId} matriculaId={a.matriculaId} />
                  </div>
                </details>
              </td>

              <td className="px-4 py-3 text-right">
                <BotonConfirmar accion={darDeBajaAlumno.bind(null, cursadaId)} id={a.matriculaId}
                  etiqueta="Dar de baja" descripcion={`Dar de baja a ${a.apellido}, ${a.nombre} del curso`} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
