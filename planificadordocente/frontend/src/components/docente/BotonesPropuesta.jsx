"use client";
/**
 * ACEPTAR / RECHAZAR UNA INVITACIÓN DE UNA INSTITUCIÓN (panel docente)
 * -----------------------------------------------------------------------------
 * Aceptar no pide confirmación: es lo que el docente vino a hacer y no borra
 * nada. Rechazar sí (BotonConfirmar), porque la institución tendría que volver
 * a invitarlo.
 *
 * Se usa en el Inicio, en Mis aulas (pestañas Mis aulas y Explorar) y en /unirse/<codigo>.
 */

import { useActionState } from "react";
import BotonConfirmar from "@/components/ui/BotonConfirmar";
import { aceptarPropuesta, rechazarPropuesta } from "@/lib/acciones-docente";

export default function BotonesPropuesta({ id, materia }) {
  const [estado, accion, cargando] = useActionState(aceptarPropuesta, { error: null });

  return (
    <div className="flex flex-wrap items-start gap-4">
      <form action={accion} className="inline-flex flex-col items-start gap-1">
        <input type="hidden" name="id" value={id} />
        <button
          type="submit"
          disabled={cargando}
          aria-label={`Aceptar la invitación para ${materia}`}
          className="rounded-md bg-sky-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-60"
        >
          {cargando ? "Aceptando..." : "Aceptar"}
        </button>
        {estado?.error && <span role="alert" className="text-xs text-red-600">{estado.error}</span>}
      </form>
      <BotonConfirmar accion={rechazarPropuesta} id={id} etiqueta="Rechazar"
        descripcion={`Rechazar la invitación para ${materia}`} />
    </div>
  );
}
