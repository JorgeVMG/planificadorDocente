"use client";
/**
 * PLANILLA PARA TOMAR ASISTENCIA DE UN DÍA
 * -----------------------------------------------------------------------------
 * Una fila por alumno con cuatro opciones: Presente / Ausente / Tarde /
 * Justificado. Cada fila es un grupo de radios con name="estado-<matriculaId>",
 * así la Server Action sabe a qué alumno corresponde cada estado.
 *
 * Si ese día todavía no se tomó, todos arrancan en "Presente": el docente solo
 * toca a los que faltaron. Si ya se tomó, se ve lo guardado y se puede corregir.
 */

import { useActionState } from "react";
import { guardarAsistencia } from "@/lib/acciones-planilla";
import { ESTADOS_ASISTENCIA } from "@/lib/formatos";
import Boton from "@/components/ui/Boton";
import Alerta from "@/components/ui/Alerta";

// Clases completas escritas a mano: Tailwind solo genera las clases que encuentra
// textualmente en el código (no sirve armarlas con `bg-${color}-50`).
const ESTILO_ELEGIDO = {
  emerald: "has-checked:border-emerald-600 has-checked:bg-emerald-50 has-checked:text-emerald-800",
  red: "has-checked:border-red-600 has-checked:bg-red-50 has-checked:text-red-800",
  amber: "has-checked:border-amber-600 has-checked:bg-amber-50 has-checked:text-amber-800",
  sky: "has-checked:border-sky-600 has-checked:bg-sky-50 has-checked:text-sky-800",
};

export default function PlanillaAsistencia({ cursadaId, fecha, alumnos }) {
  const [estado, accion, cargando] = useActionState(guardarAsistencia, { intento: 0, errores: {} });
  const error = estado?.errores?.registros ?? estado?.errores?.fecha ?? estado?.mensaje;

  return (
    <form action={accion} className="flex flex-col gap-4">
      <input type="hidden" name="cursadaId" value={cursadaId} />
      <input type="hidden" name="fecha" value={fecha} />

      {error && <Alerta>{error}</Alerta>}
      {estado?.exito && <Alerta tipo="info">{estado.exito}</Alerta>}

      <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white">
        {alumnos.map((a) => (
          <li key={a.matriculaId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <span className="font-medium text-zinc-900">{a.apellido}, {a.nombre}</span>

            <fieldset className="flex flex-wrap gap-1">
              <legend className="sr-only">Asistencia de {a.apellido}, {a.nombre}</legend>
              {ESTADOS_ASISTENCIA.map((e) => (
                <label key={e.valor}
                  className={`cursor-pointer rounded-md border border-zinc-200 px-2.5 py-1 text-sm text-zinc-600 hover:bg-zinc-50 ${ESTILO_ELEGIDO[e.color]}`}>
                  <input type="radio" name={`estado-${a.matriculaId}`} value={e.valor}
                    defaultChecked={(a.estado ?? "presente") === e.valor} className="sr-only" />
                  {e.etiqueta}
                </label>
              ))}
            </fieldset>
          </li>
        ))}
      </ul>

      <div>
        <Boton cargando={cargando} textoCargando="Guardando...">Guardar asistencia</Boton>
      </div>
    </form>
  );
}
