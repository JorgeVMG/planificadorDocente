"use client";
/**
 * BOTÓN "ACEPTAR" DE UNA SOLICITUD
 * -----------------------------------------------------------------------------
 * Aceptar no borra nada, así que no pide confirmación (a diferencia de
 * "Rechazar", que usa BotonConfirmar). Si la API rechaza la operación (por
 * ejemplo, otra persona ya asignó un docente a esa materia), el error queda
 * visible al lado del botón.
 */

import { useActionState } from "react";
import { aceptarSolicitud } from "@/lib/acciones-solicitudes";

export default function BotonAceptarSolicitud({ id, descripcion }) {
  const [estado, accion, cargando] = useActionState(aceptarSolicitud, { error: null });

  return (
    <form action={accion} className="inline-flex flex-col items-start gap-1">
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        disabled={cargando}
        aria-label={descripcion}
        className="rounded-md bg-sky-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-60"
      >
        {cargando ? "Aceptando..." : "Aceptar"}
      </button>
      {estado?.error && <span role="alert" className="text-xs text-red-600">{estado.error}</span>}
    </form>
  );
}