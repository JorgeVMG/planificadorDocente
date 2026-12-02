"use client";
/**
 * JUSTIFICAR UNA LICENCIA (institución)
 * -----------------------------------------------------------------------------
 * "Marcar injustificada" / "Marcar justificada" con una observación opcional
 * (le llega al docente). Se puede corregir después con "Cambiar".
 *
 *   licencia   de la API
 */

import { useActionState, useState } from "react";
import { justificarLicencia } from "@/lib/acciones-licencias";

const BOTON = "rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors disabled:opacity-50";

export default function JustificarLicencia({ licencia }) {
  const [editando, setEditando] = useState(licencia.justificacion === "pendiente");
  const [estado, accion, cargando] = useActionState(
    async (anterior, datos) => {
      const resultado = await justificarLicencia(licencia.id, anterior, datos);
      if (!resultado.error) setEditando(false);
      return resultado;
    },
    { error: null }
  );

  if (!editando) {
    return (
      <button type="button" onClick={() => setEditando(true)} className="text-sm font-medium text-celeste hover:underline">
        Cambiar la justificación
      </button>
    );
  }

  const idObservacion = `observacion-${licencia.id}`;
  return (
    <form action={accion} className="flex flex-col gap-2 border-t border-dashed border-[#c5d2dd] pt-3 sm:flex-row sm:items-end sm:justify-end">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <label htmlFor={idObservacion} className="text-xs text-zinc-500">Observación para el docente (opcional)</label>
        <input id={idObservacion} name="observacion" maxLength={255} defaultValue={licencia.observacion ?? ""}
          placeholder="Presentó el certificado"
          className="rounded-lg border border-[#c5d2dd] bg-white px-3 py-2 text-sm text-tinta outline-none focus:border-celeste focus:ring-2 focus:ring-celeste/20" />
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" name="justificacion" value="injustificada" disabled={cargando}
          className={`${BOTON} border-[#e2b8bb] bg-white text-bordo hover:bg-[#f6e3e4]`}>
          Marcar injustificada
        </button>
        <button type="submit" name="justificacion" value="justificada" disabled={cargando}
          className={`${BOTON} border-verde bg-verde text-white hover:brightness-110`}>
          Marcar justificada
        </button>
      </div>
      {estado.error && <p role="alert" className="text-sm text-red-600">{estado.error}</p>}
    </form>
  );
}
