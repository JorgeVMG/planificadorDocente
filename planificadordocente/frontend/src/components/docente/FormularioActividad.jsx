"use client";
/**
 * FORMULARIO DE ACTIVIDAD (tema, examen o trabajo práctico) en un modal
 * -----------------------------------------------------------------------------
 * Sin `actividad`: botón "+ Crear actividad" y alta nueva.
 * Con `actividad`: botón "Editar" y el modal viene cargado con sus datos.
 *
 * Para dar de alta desde una sección que junta varias materias ("Exámenes y TP"):
 *   cursadas   [{ cursadaId, materia, aula }] → el modal pregunta la materia
 *   tipos      tipos que se pueden crear (ej. ["examen", "trabajo_practico"])
 *   textoBoton texto del botón de alta
 *
 * AVISO DE EXÁMENES EL MISMO DÍA: cuando el tipo es "Examen" y hay una fecha,
 * el formulario consulta (mientras se completa) si ese día es feriado o si el
 * curso ya tiene exámenes de otras materias. Si pasa algo de eso, lo muestra
 * y sugiere otras fechas (nunca feriados); un clic en una sugerencia cambia la
 * fecha. Es solo un aviso: se puede guardar igual (ver /api/examenes-curso).
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { crearActividad, editarActividad } from "@/lib/acciones-actividades";

const TODOS_LOS_TIPOS = [
    { valor: "tema", etiqueta: "Tema" },
    { valor: "examen", etiqueta: "Examen" },
    { valor: "trabajo_practico", etiqueta: "Trabajo práctico" },
];

const ESTADO_INICIAL = {
    tipo: "tema",
    titulo: "",
    descripcion: "",
    contenido: "",
    fecha: "",
    orden: "",
    duracion_clases: "",
};

// La fecha significa algo distinto según el tipo de actividad.
const ETIQUETA_FECHA = {
    tema: "Fecha de inicio (opcional)",
    examen: "Fecha del examen",
    trabajo_practico: "Fecha de entrega",
};

/** "2026-11-23" → "lun 23/11" */
function fechaConDia(texto) {
    const fecha = new Date(`${texto}T00:00:00Z`);
    const dia = new Intl.DateTimeFormat("es-AR", { weekday: "short", timeZone: "UTC" }).format(fecha).replace(".", "");
    return `${dia} ${texto.slice(8, 10)}/${texto.slice(5, 7)}`;
}

/** Datos de una actividad de la API → valores del formulario (los inputs no aceptan null). */
function desdeActividad(actividad) {
    return {
        tipo: actividad.tipo ?? "tema",
        titulo: actividad.titulo ?? "",
        descripcion: actividad.descripcion ?? "",
        contenido: actividad.contenido ?? "",
        fecha: actividad.fecha ? String(actividad.fecha).slice(0, 10) : "",
        orden: actividad.orden ?? "",
        duracion_clases: actividad.duracion_clases ?? "",
    };
}

export default function FormularioActividad({
    cursadaId = null,
    actividad = null,
    cursadas = null,
    tipos = null,
    textoBoton = "+ Crear actividad",
}) {
    const router = useRouter();
    const editando = actividad !== null;
    const eligeMateria = !editando && cursadaId === null && Array.isArray(cursadas);
    const opcionesTipo = !editando && tipos ? TODOS_LOS_TIPOS.filter((t) => tipos.includes(t.valor)) : TODOS_LOS_TIPOS;
    const vacio = { ...ESTADO_INICIAL, tipo: opcionesTipo[0].valor };

    const [abierto, setAbierto] = useState(false);
    const [datos, setDatos] = useState(vacio);
    const [mensaje, setMensaje] = useState("");
    const [guardando, setGuardando] = useState(false);
    // Materia elegida en el desplegable (solo cuando el modal pregunta la materia).
    const [materiaElegida, setMateriaElegida] = useState("");
    // Última respuesta del aviso de exámenes: { clave, examenes, sugerencias, curso, hayClase }.
    const [coincidencias, setCoincidencias] = useState(null);

    // La materia sobre la que se está trabajando, venga de donde venga.
    const cursadaActual = eligeMateria
        ? materiaElegida
        : String(cursadaId ?? actividad?.cursadaId ?? actividad?.cursada_id ?? "");
    // Qué se consulta: cambia con la materia, la fecha o el examen que se edita.
    // null = no hay nada que consultar (no es examen, falta la fecha o la materia).
    const claveConsulta =
        abierto && datos.tipo === "examen" && /^\d{4}-\d{2}-\d{2}$/.test(datos.fecha) && /^[1-9]\d*$/.test(cursadaActual)
            ? `cursada=${cursadaActual}&fecha=${datos.fecha}${editando ? `&excluir=${actividad.id}` : ""}`
            : null;

    useEffect(() => {
        if (!claveConsulta) return undefined;
        const control = new AbortController();
        // Pequeña espera: mientras se escribe la fecha con el teclado no se consulta cada tecla.
        const espera = setTimeout(async () => {
            try {
                const respuesta = await fetch(`/api/examenes-curso?${claveConsulta}`, { signal: control.signal });
                if (!respuesta.ok) return; // el aviso es opcional: si falla, el formulario sigue igual
                const resultado = await respuesta.json();
                setCoincidencias({ clave: claveConsulta, ...resultado });
            } catch {
                // Consulta cancelada (cambió la fecha) o sin conexión: no se muestra nada.
            }
        }, 300);
        return () => {
            clearTimeout(espera);
            control.abort();
        };
    }, [claveConsulta]);

    // Solo se muestra el aviso que corresponde a lo que está elegido AHORA.
    const aviso =
        coincidencias && coincidencias.clave === claveConsulta && (coincidencias.feriado || coincidencias.examenes.length > 0)
            ? coincidencias
            : null;

    function cambiarCampo(evento) {
        const { name, value } = evento.target;

        setDatos((anterior) => ({
            ...anterior,
            [name]: value,
        }));
    }

    function cerrarModal() {
        if (guardando) return;

        setAbierto(false);
        setMensaje("");
    }

    async function manejarEnvio(evento) {
        evento.preventDefault();
        setMensaje("");
        setGuardando(true);

        const formulario = new FormData(evento.currentTarget);
        // Con `cursadas`, la materia viene del <select name="cursadaId"> del formulario.
        if (!eligeMateria) formulario.set("cursadaId", String(cursadaId ?? actividad?.cursadaId ?? actividad?.cursada_id));
        if (editando) formulario.set("actividadId", String(actividad.id));

        try {
            const resultado = editando
                ? await editarActividad(formulario)
                : await crearActividad(formulario);

            setMensaje(resultado.mensaje);

            if (resultado.ok) {
                setDatos(vacio);
                setMateriaElegida("");
                setAbierto(false);
                router.refresh();
            }
        } catch {
            setMensaje("Ocurrió un error al guardar la actividad.");
        } finally {
            setGuardando(false);
        }
    }

    return (
        <>
            {editando ? (
                <button
                    type="button"
                    onClick={() => {
                        setMensaje("");
                        // Siempre arranca con los datos actuales de la actividad.
                        setDatos(desdeActividad(actividad));
                        setAbierto(true);
                    }}
                    className="shrink-0 text-sm text-sky-700 underline underline-offset-4 hover:text-sky-900"
                >
                    Editar
                </button>
            ) : (
                <div>
                    <button
                        type="button"
                        onClick={() => {
                            setMensaje("");
                            setAbierto(true);
                        }}
                        className="rounded-md bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800"
                    >
                        {textoBoton}
                    </button>
                </div>
            )}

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
                        aria-labelledby="titulo-modal-actividad"
                        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl"
                    >
                        <div className="mb-5 flex items-start justify-between gap-4">
                            <div>
                                <h2
                                    id="titulo-modal-actividad"
                                    className="text-xl font-semibold text-zinc-900"
                                >
                                    {editando ? "Editar actividad" : "Crear actividad"}
                                </h2>
                                <p className="mt-1 text-sm text-zinc-500">
                                    {editando
                                        ? "Modificá los datos y guardá los cambios."
                                        : "Completá los datos de la nueva actividad."}
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={cerrarModal}
                                disabled={guardando}
                                aria-label="Cerrar modal"
                                className="rounded-md px-3 py-1 text-xl text-zinc-500 hover:bg-zinc-100 disabled:opacity-50"
                            >
                                ×
                            </button>
                        </div>

                        <form onSubmit={manejarEnvio} className="flex flex-col gap-4">
                            {eligeMateria && (
                                <div className="flex flex-col gap-1">
                                    <label htmlFor="cursadaId" className="text-sm font-medium text-zinc-700">
                                        Materia
                                    </label>
                                    <select id="cursadaId" name="cursadaId" required value={materiaElegida}
                                        onChange={(evento) => setMateriaElegida(evento.target.value)}
                                        className="rounded-md border border-zinc-300 p-2.5 text-sm">
                                        <option value="" disabled>Elegí la materia</option>
                                        {cursadas.map((c) => (
                                            <option key={c.cursadaId} value={c.cursadaId}>
                                                {c.materia} · {c.aula} · {c.institucion}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            <div className="flex flex-col gap-1">
                                <label
                                    htmlFor="tipo"
                                    className="text-sm font-medium text-zinc-700"
                                >
                                    Tipo de actividad
                                </label>

                                <select
                                    id="tipo"
                                    name="tipo"
                                    value={datos.tipo}
                                    onChange={cambiarCampo}
                                    required
                                    className="rounded-md border border-zinc-300 p-2.5 text-sm"
                                >
                                    {opcionesTipo.map((t) => (
                                        <option key={t.valor} value={t.valor}>{t.etiqueta}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="flex flex-col gap-1">
                                <label
                                    htmlFor="titulo"
                                    className="text-sm font-medium text-zinc-700"
                                >
                                    Título
                                </label>

                                <input
                                    id="titulo"
                                    name="titulo"
                                    value={datos.titulo}
                                    onChange={cambiarCampo}
                                    maxLength={200}
                                    required
                                    placeholder="Ej.: Sistema digestivo"
                                    className="rounded-md border border-zinc-300 p-2.5 text-sm"
                                />
                            </div>

                            <div className="flex flex-col gap-1">
                                <label
                                    htmlFor="descripcion"
                                    className="text-sm font-medium text-zinc-700"
                                >
                                    Descripción
                                </label>

                                <textarea
                                    id="descripcion"
                                    name="descripcion"
                                    value={datos.descripcion}
                                    onChange={cambiarCampo}
                                    rows={3}
                                    maxLength={10000}
                                    placeholder="Una breve descripción de la actividad..."
                                    className="rounded-md border border-zinc-300 p-2.5 text-sm"
                                />
                            </div>

                            <div className="flex flex-col gap-1">
                                <label
                                    htmlFor="contenido"
                                    className="text-sm font-medium text-zinc-700"
                                >
                                    Consignas o contenido
                                </label>

                                <textarea
                                    id="contenido"
                                    name="contenido"
                                    value={datos.contenido}
                                    onChange={cambiarCampo}
                                    rows={4}
                                    placeholder="Escribí los temas o las consignas..."
                                    className="rounded-md border border-zinc-300 p-2.5 text-sm"
                                />
                            </div>

                            <div className="flex flex-col gap-1">
                                <label
                                    htmlFor="fecha"
                                    className="text-sm font-medium text-zinc-700"
                                >
                                    {ETIQUETA_FECHA[datos.tipo] ?? "Fecha"}
                                </label>

                                <input
                                    id="fecha"
                                    name="fecha"
                                    type="date"
                                    value={datos.fecha}
                                    onChange={cambiarCampo}
                                    aria-describedby={aviso ? "aviso-examenes" : undefined}
                                    className="rounded-md border border-zinc-300 p-2.5 text-sm"
                                />

                                {/* Aviso de exámenes el mismo día: informa y sugiere, no impide guardar. */}
                                <div id="aviso-examenes" aria-live="polite">
                                    {aviso && (
                                        <div className="mt-2 flex flex-col gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                                            {aviso.feriado && (
                                                <p className="font-medium">
                                                    El {fechaConDia(aviso.fecha)} es feriado: {aviso.feriado}.
                                                </p>
                                            )}
                                            {aviso.examenes.length > 0 && (
                                            <>
                                            <p className="font-medium">
                                                {aviso.curso} ya tiene {aviso.examenes.length === 1 ? "un examen" : `${aviso.examenes.length} exámenes`} el {fechaConDia(aviso.fecha)}:
                                            </p>
                                            <ul className="flex flex-col gap-1">
                                                {aviso.examenes.map((e) => (
                                                    <li key={e.id}>
                                                        <span className="font-medium">{e.materia}</span>: {e.titulo}
                                                        {e.horario && ` · ${e.horario}`}
                                                        {e.docente && ` · Prof. ${e.docente}`}
                                                        {e.mismoHorario && (
                                                            <span className="ml-1 rounded-full bg-amber-200 px-2 py-0.5 text-xs font-semibold">
                                                                mismo horario que tu clase
                                                            </span>
                                                        )}
                                                    </li>
                                                ))}
                                            </ul>
                                            </>
                                            )}
                                            {aviso.sugerencias.length > 0 && (
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span>{aviso.examenes.length > 0 ? "Otras fechas sin exámenes en el curso:" : "Próximos días de clase:"}</span>
                                                    {aviso.sugerencias.map((fecha) => (
                                                        <button
                                                            key={fecha}
                                                            type="button"
                                                            onClick={() => setDatos((anterior) => ({ ...anterior, fecha }))}
                                                            className="rounded-full border border-amber-300 bg-white px-3 py-0.5 font-medium text-amber-900 hover:bg-amber-100"
                                                        >
                                                            {fechaConDia(fecha)}
                                                        </button>
                                                    ))}
                                                </div>
                                            )}
                                            <p className="text-xs text-amber-800">
                                                Es solo una sugerencia: podés guardar el examen en esta fecha igual.
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </div>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="flex flex-col gap-1">
                                    <label
                                        htmlFor="orden"
                                        className="text-sm font-medium text-zinc-700"
                                    >
                                        Orden de la actividad
                                    </label>

                                    <input
                                        id="orden"
                                        name="orden"
                                        type="number"
                                        min="0"
                                        step="1"
                                        value={datos.orden}
                                        onChange={cambiarCampo}
                                        placeholder="Ej.: 1"
                                        className="rounded-md border border-zinc-300 p-2.5 text-sm"
                                    />

                                    <p className="text-xs text-zinc-500">
                                        Determina la posición de la actividad en el listado.
                                    </p>
                                </div>

                                <div className="flex flex-col gap-1">
                                    <label
                                        htmlFor="duracion_clases"
                                        className="text-sm font-medium text-zinc-700"
                                    >
                                        Duración (en clases)
                                    </label>

                                    <input
                                        id="duracion_clases"
                                        name="duracion_clases"
                                        type="number"
                                        min="1"
                                        step="1"
                                        value={datos.duracion_clases}
                                        onChange={cambiarCampo}
                                        placeholder="Ej.: 2"
                                        className="rounded-md border border-zinc-300 p-2.5 text-sm"
                                    />

                                    <p className="text-xs text-zinc-500">
                                        Cuántas clases le vas a dedicar. Suma al total de clases planificadas.
                                    </p>
                                </div>
                            </div>

                            {mensaje && (
                                <p role="alert" className="text-sm text-red-700">
                                    {mensaje}
                                </p>
                            )}

                            <div className="mt-2 flex justify-end gap-3 border-t border-zinc-100 pt-4">
                                <button
                                    type="button"
                                    onClick={cerrarModal}
                                    disabled={guardando}
                                    className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
                                >
                                    Cancelar
                                </button>

                                <button
                                    type="submit"
                                    disabled={guardando}
                                    className="rounded-md bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-50"
                                >
                                    {guardando ? "Guardando..." : "Guardar actividad"}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}
        </>
    );
}
