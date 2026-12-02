"use client";
/**
 * BOTÓN HABILITAR / DESHABILITAR UNA INSTITUCIÓN
 * -----------------------------------------------------------------------------
 * Un mini formulario por fila. Es componente de cliente solo para poder mostrar
 * "Guardando..." y un error si la API rechaza el cambio.
 */

import { useActionState } from "react";
import { cambiarEstadoInstitucion } from "@/lib/acciones-plataforma";

export default function BotonEstadoInstitucion({ id, habilitada, nombre }) {
  const [estado, accion, cargando] = useActionState(cambiarEstadoInstitucion, { error: null });

  return (
    <form action={accion} className="flex flex-col items-end gap-1">
      <input type="hidden" name="id" value={id} />
      {/* Se manda el estado NUEVO: si hoy está habilitada, el botón la deshabilita */}
      <input type="hidden" name="habilitada" value={String(!habilitada)} />
      <button
        type="submit"
        disabled={cargando}
        // aria-label: el lector de pantalla dice a QUÉ institución afecta el botón
        aria-label={`${habilitada ? "Deshabilitar" : "Habilitar"} ${nombre}`}
        className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors disabled:opacity-60 ${
          habilitada
            ? "border border-zinc-300 text-zinc-700 hover:bg-zinc-100"
            : "bg-sky-700 text-white hover:bg-sky-800"
        }`}
      >
        {cargando ? "Guardando..." : habilitada ? "Deshabilitar" : "Habilitar"}
      </button>
      {estado?.error && <p role="alert" className="text-xs text-red-600">{estado.error}</p>}
    </form>
  );
}