
"use client";

import { useState } from "react";
import {
    listarAdjuntos,
    subirAdjunto,
    eliminarAdjunto,
} from "@/lib/acciones-adjuntos";

const TAMANO_MAXIMO = 10 * 1024 * 1024;

/**
 * `adjuntosIniciales` llega con el detalle de la materia (GET /docente/cursadas/:id),
 * así la página no hace un pedido extra por cada actividad al cargar. Después de
 * subir o borrar un archivo, la lista se vuelve a pedir desde los manejadores.
 */
export default function AdjuntosActividad({ actividadId, adjuntosIniciales = [] }) {
    const [adjuntos, setAdjuntos] = useState(adjuntosIniciales);
    const [abierto, setAbierto] = useState(false);
    const [archivo, setArchivo] = useState(null);
    const [subiendo, setSubiendo] = useState(false);
    const [mensaje, setMensaje] = useState("");
    const [error, setError] = useState(false);
    const [eliminandoId, setEliminandoId] = useState(null);

    // Estado del modal de confirmación para eliminar adjuntos.
    const [adjuntoAEliminar, setAdjuntoAEliminar] = useState(null);
    const [errorEliminacion, setErrorEliminacion] = useState("");


    async function manejarEnvio(evento) {
        evento.preventDefault();

        if (!archivo) {
            setMensaje("Seleccioná un archivo antes de continuar.");
            setError(true);
            return;
        }

        if (archivo.size > TAMANO_MAXIMO) {
            setMensaje("El archivo supera el límite de 10 MB.");
            setError(true);
            return;
        }

        setSubiendo(true);
        setMensaje("");
        setError(false);

        const formulario = new FormData();
        formulario.append("actividadId", String(actividadId));
        formulario.append("archivo", archivo);

        try {
            const resultado = await subirAdjunto(formulario);
            const listado = await listarAdjuntos(actividadId);

            if (listado.ok) {
                setAdjuntos(listado.adjuntos ?? []);
            }

            const archivoGuardado = (listado.adjuntos ?? []).some(
                (adjunto) =>
                    adjunto.nombreArchivo === archivo.name ||
                    adjunto.nombre_archivo === archivo.name
            );

            if (resultado.ok || (listado.ok && archivoGuardado)) {
                setMensaje("Archivo guardado correctamente.");
                setError(false);
                setArchivo(null);
                setAbierto(false);
            } else {
                setMensaje(
                    resultado.mensaje ??
                    "No se pudo confirmar la carga del archivo."
                );
                setError(true);
            }
        } catch {
            setMensaje("Ocurrió un error al intentar subir el archivo.");
            setError(true);
        } finally {
            setSubiendo(false);
        }
    }

    function cerrarModal() {
        if (subiendo) return;

        setAbierto(false);
        setArchivo(null);
        setMensaje("");
        setError(false);
    }

    // Abrir el modal de confirmación de eliminación.
    function solicitarEliminacion(adjunto) {
        setAdjuntoAEliminar(adjunto);
        setErrorEliminacion("");
    }

    // Cerrar el modal de eliminación sin borrar el archivo.
    function cancelarEliminacion() {
        if (eliminandoId !== null) return;

        setAdjuntoAEliminar(null);
        setErrorEliminacion("");
    }

    // Eliminar el adjunto después de confirmar en el modal.
    async function confirmarEliminacion() {
        if (!adjuntoAEliminar || eliminandoId !== null) return;

        const adjuntoId = adjuntoAEliminar.id;

        setEliminandoId(adjuntoId);
        setErrorEliminacion("");

        try {
            const resultado = await eliminarAdjunto(adjuntoId);

            if (!resultado.ok) {
                setErrorEliminacion(
                    resultado.mensaje ?? "No se pudo eliminar el archivo."
                );
                return;
            }

            // Actualizar la lista después de eliminar.
            const actualizacion = await listarAdjuntos(actividadId);

            if (!actualizacion.ok) {
                setAdjuntos((actuales) =>
                    actuales.filter((adjunto) => adjunto.id !== adjuntoId)
                );
                setAdjuntoAEliminar(null);
                setMensaje(
                    "El archivo se eliminó, pero no se pudo actualizar la lista desde el servidor. Recargá la página."
                );
                setError(true);
                return;
            }

            setAdjuntos(actualizacion.adjuntos ?? []);
            setAdjuntoAEliminar(null);
            setErrorEliminacion("");
            setMensaje("Archivo eliminado correctamente.");
            setError(false);
        } catch {
            setErrorEliminacion(
                "Ocurrió un error al eliminar el archivo. Intentá nuevamente."
            );
        } finally {
            setEliminandoId(null);
        }
    }

    const nombreAdjuntoAEliminar = adjuntoAEliminar
        ? adjuntoAEliminar.nombreArchivo ??
          adjuntoAEliminar.nombre_archivo ??
          "este archivo"
        : "";

    return (
        <section className="flex flex-col gap-4">
            <div>
                <h2 className="text-base font-semibold text-zinc-900">
                    Archivos adjuntos
                </h2>

                <p className="mt-1 text-sm text-zinc-500">
                    Subí material para esta actividad. Tamaño máximo: 10 MB por archivo.
                </p>
            </div>

            {adjuntos.length === 0 ? (
                <p className="text-sm text-zinc-500">
                    Todavía no hay archivos adjuntos.
                </p>
            ) : (
                <ul className="flex flex-col divide-y divide-zinc-100 rounded-lg border border-zinc-200">
                    {adjuntos.map((adjunto) => (
                        <li
                            key={adjunto.id}
                            className="flex flex-wrap items-center justify-between gap-3 p-3"
                        >
                            <div className="min-w-0">
                                <p className="text-sm font-medium text-zinc-800">
                                    {adjunto.nombreArchivo ??
                                        adjunto.nombre_archivo ??
                                        "Archivo adjunto"}
                                </p>

                                {adjunto.tamanioKb != null && (
                                    <p className="text-xs text-zinc-500">
                                        {adjunto.tamanioKb} KB
                                    </p>
                                )}
                            </div>

                            <div className="flex items-center gap-3">
                                <button
                                    type="button"
                                    onClick={() =>
                                        window.open(
                                            `/docente/adjuntos/${adjunto.id}/visualizar`,
                                            "_blank",
                                            "noopener,noreferrer"
                                        )
                                    }
                                    className="shrink-0 text-sm font-medium text-emerald-700 underline underline-offset-4 hover:text-emerald-900"
                                >
                                    Visualizar
                                </button>

                                <button
                                    type="button"
                                    onClick={() =>
                                        window.open(
                                            `/docente/adjuntos/${adjunto.id}/descarga`,
                                            "_blank",
                                            "noopener,noreferrer"
                                        )
                                    }
                                    className="shrink-0 text-sm font-medium text-sky-700 underline underline-offset-4 hover:text-sky-900"
                                >
                                    Descargar
                                </button>

                                <button
                                    type="button"
                                    onClick={() => solicitarEliminacion(adjunto)}
                                    disabled={eliminandoId === adjunto.id}
                                    className="shrink-0 text-sm font-medium text-red-700 underline underline-offset-4 hover:text-red-900 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {eliminandoId === adjunto.id
                                        ? "Eliminando..."
                                        : "Eliminar"}
                                </button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {mensaje && (
                <p
                    role="status"
                    className={`text-sm ${
                        error ? "text-red-700" : "text-green-700"
                    }`}
                >
                    {mensaje}
                </p>
            )}

            {/* Botón alineado a la esquina inferior izquierda. */}
            <div className="flex justify-start">
                <button
                    type="button"
                    onClick={() => {
                        setMensaje("");
                        setError(false);
                        setAbierto(true);
                    }}
                    className="rounded-md bg-sky-700 px-3 py-2 text-sm font-medium text-white transition hover:bg-sky-800"
                >
                    + Agregar adjunto
                </button>
            </div>

            {/* Modal para agregar adjuntos. */}
            {abierto && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
                    onMouseDown={(evento) => {
                        if (evento.target === evento.currentTarget) {
                            cerrarModal();
                        }
                    }}
                >
                    <section
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby={`titulo-adjunto-${actividadId}`}
                        className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl"
                    >
                        <div className="mb-5 flex items-start justify-between gap-3">
                            <div>
                                <h3
                                    id={`titulo-adjunto-${actividadId}`}
                                    className="text-lg font-semibold text-zinc-900"
                                >
                                    Agregar archivo
                                </h3>

                                <p className="mt-1 text-sm text-zinc-500">
                                    Elegí un archivo para esta actividad.
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={cerrarModal}
                                disabled={subiendo}
                                aria-label="Cerrar modal"
                                className="rounded-md px-3 py-1 text-xl text-zinc-500 hover:bg-zinc-100"
                            >
                                ×
                            </button>
                        </div>

                        <form
                            onSubmit={manejarEnvio}
                            className="flex flex-col gap-4"
                        >
                            <label
                                htmlFor={`archivo-${actividadId}`}
                                className="text-sm font-medium text-zinc-700"
                            >
                                Seleccionar archivo
                            </label>

                            <input
                                id={`archivo-${actividadId}`}
                                type="file"
                                accept=".pdf,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png,.webp"
                                onChange={(evento) => {
                                    setArchivo(
                                        evento.target.files?.[0] ?? null
                                    );
                                    setMensaje("");
                                    setError(false);
                                }}
                                disabled={subiendo}
                                className="w-full cursor-pointer rounded-lg border border-zinc-300 bg-white text-sm text-zinc-600 file:mr-4 file:cursor-pointer file:rounded-lg file:border-0 file:bg-sky-700 file:px-4 file:py-2.5 file:font-medium file:text-white hover:file:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
                            />

                            <p className="text-xs text-zinc-500">
                                Formatos permitidos: PDF, Word, PowerPoint e imágenes.
                                Máximo 10 MB.
                            </p>

                            {mensaje && error && (
                                <p
                                    role="alert"
                                    className="text-sm text-red-700"
                                >
                                    {mensaje}
                                </p>
                            )}

                            <div className="mt-2 flex justify-end gap-3 border-t border-zinc-100 pt-4">
                                <button
                                    type="button"
                                    onClick={cerrarModal}
                                    disabled={subiendo}
                                    className="rounded-md border border-zinc-300 px-4 py-2 text-sm text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
                                >
                                    Cancelar
                                </button>

                                <button
                                    type="submit"
                                    disabled={subiendo || !archivo}
                                    className="rounded-md bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {subiendo ? "Subiendo..." : "Subir archivo"}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}

            {/* Modal para confirmar la eliminación de un adjunto. */}
            {adjuntoAEliminar && (
                <div
                    className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
                    onMouseDown={(evento) => {
                        if (evento.target === evento.currentTarget) {
                            cancelarEliminacion();
                        }
                    }}
                >
                    <section
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby={`titulo-eliminar-adjunto-${actividadId}`}
                        aria-describedby={`descripcion-eliminar-adjunto-${actividadId}`}
                        className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xl"
                    >
                        <h3
                            id={`titulo-eliminar-adjunto-${actividadId}`}
                            className="text-lg font-semibold text-zinc-900"
                        >
                            Eliminar archivo adjunto
                        </h3>

                        <p
                            id={`descripcion-eliminar-adjunto-${actividadId}`}
                            className="mt-3 break-words text-sm leading-6 text-zinc-600"
                        >
                            ¿Estás seguro de que querés eliminar{" "}
                            <span className="font-medium text-zinc-900">
                                «{nombreAdjuntoAEliminar}»
                            </span>
                            ? Esta acción no se puede deshacer.
                        </p>

                        {errorEliminacion && (
                            <p
                                role="alert"
                                className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
                            >
                                {errorEliminacion}
                            </p>
                        )}

                        <div className="mt-6 flex flex-wrap justify-end gap-3">
                            <button
                                type="button"
                                onClick={cancelarEliminacion}
                                disabled={eliminandoId !== null}
                                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                Cancelar
                            </button>

                            <button
                                type="button"
                                onClick={confirmarEliminacion}
                                disabled={eliminandoId !== null}
                                className="rounded-lg bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {eliminandoId !== null
                                    ? "Eliminando..."
                                    : "Sí, eliminar"}
                            </button>
                        </div>
                    </section>
                </div>
            )}
        </section>
    );
}
