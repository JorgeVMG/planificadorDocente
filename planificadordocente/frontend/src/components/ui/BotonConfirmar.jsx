"use client";
/**
 * BOTÓN CON CONFIRMACIÓN EN DOS PASOS (reutilizable)
 * -----------------------------------------------------------------------------
 * Para acciones que borran algo. El primer clic no borra: muestra
 * "¿Confirmás? Sí / No". Evita el clásico borrado por un clic sin querer, sin
 * usar el window.confirm() del navegador (que bloquea la página y no se puede
 * estilizar).
 *
 * Props:
 *   accion     Server Action con firma (estadoAnterior, datosFormulario)
 *   id         se manda en un <input type="hidden" name="id">
 *   etiqueta   texto del botón ("Eliminar aula")
 *   descripcion  para lectores de pantalla ("Eliminar el aula 3° B")
 *   compacto   versión chica (una "×"), para los horarios
 */

import { useActionState, useState } from "react";

export default function BotonConfirmar({ accion, id, etiqueta, descripcion, compacto = false }) {
  const [preguntando, setPreguntando] = useState(false);

  // Envolvemos la Server Action: cuando termina (bien o mal), se cierra la
  // pregunta. Si hubo error, queda visible al lado del botón.
  const [estado, ejecutar, cargando] = useActionState(async (estadoAnterior, datosFormulario) => {
    const resultado = await accion(estadoAnterior, datosFormulario);
    setPreguntando(false);
    return resultado;
  }, { error: null });

  if (!preguntando) {
    return (
      <span className="inline-flex flex-col items-start gap-1">
        <button
          type="button"
          onClick={() => setPreguntando(true)}
          aria-label={descripcion}
          className={
            compacto
              ? "rounded px-1 leading-none text-zinc-400 hover:bg-red-50 hover:text-red-600"
              : "text-sm text-zinc-500 underline-offset-2 hover:text-red-600 hover:underline"
          }
        >
          {compacto ? "×" : etiqueta}
        </button>
        {estado?.error && <span role="alert" className="text-xs text-red-600">{estado.error}</span>}
      </span>
    );
  }

  return (
    <form action={ejecutar} className="inline-flex items-center gap-2 text-sm">
      <input type="hidden" name="id" value={id} />
      <span className="text-zinc-600">¿Confirmás?</span>
      <button
        type="submit"
        disabled={cargando}
        className="rounded bg-red-600 px-2 py-0.5 font-medium text-white hover:bg-red-700 disabled:opacity-60"
      >
        {cargando ? "..." : "Sí"}
      </button>
      <button type="button" onClick={() => setPreguntando(false)} className="text-zinc-500 hover:underline">
        No
      </button>
    </form>
  );
}