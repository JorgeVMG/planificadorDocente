"use client";
/**
 * AGREGAR UN BLOQUE HORARIO A UNA MATERIA (día + hora de inicio y de fin)
 * -----------------------------------------------------------------------------
 * <input type="time"> muestra el selector de hora del navegador y siempre
 * manda "HH:MM" en 24 h, que es exactamente el formato que valida la API.
 */

import { useActionState } from "react";
import { agregarHorario } from "@/lib/acciones-institucion";
import { DIAS } from "@/components/institucion/textos";

const CLASE_CAMPO =
  "rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm text-zinc-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100";

export default function FormularioHorario({ cursadaId, materia }) {
  const [estado, accion, cargando] = useActionState(agregarHorario, { intento: 0, valores: {}, errores: {} });
  const valores = estado?.valores ?? {};
  const errores = estado?.errores ?? {};
  const error = errores.dia ?? errores.horaInicio ?? errores.horaFin ?? estado?.mensaje;
  const id = (campo) => `${campo}-${cursadaId}`;

  return (
    <form key={estado?.intento} action={accion} noValidate className="flex flex-col gap-1">
      <input type="hidden" name="cursadaId" value={cursadaId} />
      <fieldset className="flex flex-wrap items-center gap-2">
        <legend className="sr-only">Nuevo horario de {materia}</legend>
        <label htmlFor={id("dia")} className="sr-only">Día</label>
        <select id={id("dia")} name="dia" defaultValue={valores.dia ?? ""} className={CLASE_CAMPO}>
          <option value="">Día</option>
          {DIAS.map((d) => <option key={d.valor} value={d.valor}>{d.etiqueta}</option>)}
        </select>
        <label htmlFor={id("horaInicio")} className="sr-only">Desde</label>
        <input id={id("horaInicio")} name="horaInicio" type="time" defaultValue={valores.horaInicio} className={CLASE_CAMPO} />
        <span className="text-sm text-zinc-400">a</span>
        <label htmlFor={id("horaFin")} className="sr-only">Hasta</label>
        <input id={id("horaFin")} name="horaFin" type="time" defaultValue={valores.horaFin} className={CLASE_CAMPO} />
        <button
          type="submit"
          disabled={cargando}
          className="rounded-md border border-zinc-300 px-2 py-1 text-sm font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-60"
        >
          {cargando ? "..." : "+ Horario"}
        </button>
      </fieldset>
      <p className="text-xs text-zinc-500">
        Cada hora cátedra dura 40 minutos. Cargá una duración de 40, 80, 120 minutos, etc.
      </p>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </form>
  );
}