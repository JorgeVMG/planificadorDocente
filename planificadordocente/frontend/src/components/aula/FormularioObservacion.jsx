"use client";
/**
 * NUEVA ANOTACIÓN SOBRE UN ALUMNO
 * -----------------------------------------------------------------------------
 * Va dentro de la fila de cada alumno, así que hay muchos en la misma página:
 * los id de los campos llevan el número de matrícula para no repetirse.
 * Las anotaciones son privadas: solo las ve el docente que las escribe.
 */

import { useActionState } from "react";
import { agregarObservacion } from "@/lib/acciones-planilla";
import { TIPOS_OBSERVACION } from "@/lib/formatos";

const CLASE_CAMPO =
  "rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm text-zinc-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100";

export default function FormularioObservacion({ cursadaId, matriculaId }) {
  const [estado, accion, cargando] = useActionState(agregarObservacion, { intento: 0, valores: {}, errores: {} });
  const valores = estado?.valores ?? {};
  const error = estado?.errores?.texto ?? estado?.mensaje;
  const id = (campo) => `${campo}-${matriculaId}`;

  return (
    <form key={estado?.intento} action={accion} noValidate className="flex flex-col gap-2">
      <input type="hidden" name="cursadaId" value={cursadaId} />
      <input type="hidden" name="matriculaId" value={matriculaId} />

      <label htmlFor={id("tipo")} className="sr-only">Tipo de anotación</label>
      <select id={id("tipo")} name="tipo" defaultValue={valores.tipo ?? "General"} className={CLASE_CAMPO}>
        {TIPOS_OBSERVACION.map((t) => <option key={t} value={t}>{t}</option>)}
      </select>

      <label htmlFor={id("texto")} className="sr-only">Anotación</label>
      <textarea id={id("texto")} name="texto" rows={2} defaultValue={valores.texto}
        placeholder="Ej.: Entregó el TP fuera de término; hablar con la familia."
        className={CLASE_CAMPO} />

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={cargando}
        className="self-start rounded-md border border-zinc-300 px-3 py-1 text-sm font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-60">
        {cargando ? "Guardando..." : "Guardar anotación"}
      </button>
    </form>
  );
}
