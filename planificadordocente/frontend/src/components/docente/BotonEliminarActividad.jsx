
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { eliminarActividadAction } from "@/lib/acciones-actividades";

export default function BotonEliminarActividad({ actividadId }) {
  const router = useRouter();

  const [modalAbierto, setModalAbierto] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [error, setError] = useState("");

  async function manejarEliminacion() {
    if (eliminando) return;

    setEliminando(true);
    setError("");

    try {
      const resultado = await eliminarActividadAction(actividadId);

      if (!resultado.ok) {
        setError(
          resultado.error ?? "No se pudo eliminar la actividad."
        );
        return;
      }

      setModalAbierto(false);

      // Actualizar los datos de la página.
      router.refresh();
    } catch (error) {
      console.error("Error al eliminar la actividad:", error);

      setError(
        "Ocurrió un error inesperado al eliminar la actividad."
      );
    } finally {
      setEliminando(false);
    }
  }

  function abrirModal() {
    setError("");
    setModalAbierto(true);
  }

  function cerrarModal() {
    if (eliminando) return;

    setModalAbierto(false);
    setError("");
  }

  return (
    <>
      {/* Botón de texto ubicado junto al título de la actividad. */}
      <button
        type="button"
        onClick={abrirModal}
        className="shrink-0 text-sm text-red-700 underline underline-offset-4 hover:text-red-900"
        aria-label="Eliminar actividad"
      >
        Eliminar actividad
      </button>

      {/* Modal de confirmación de eliminación. */}
      {modalAbierto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              cerrarModal();
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-modal-eliminar"
            aria-describedby="descripcion-modal-eliminar"
            className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xl"
          >
            <h2
              id="titulo-modal-eliminar"
              className="text-lg font-semibold text-zinc-900"
            >
              Eliminar actividad
            </h2>

            <p
              id="descripcion-modal-eliminar"
              className="mt-3 text-sm leading-6 text-zinc-600"
            >
              ¿Estás seguro de que querés eliminar esta actividad y sus
              archivos adjuntos? Esta acción no se puede deshacer.
            </p>

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={cerrarModal}
                disabled={eliminando}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={manejarEliminacion}
                disabled={eliminando}
                className="rounded-lg bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {eliminando ? "Eliminando..." : "Sí, eliminar"}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
