"use client";
/**
 * MODAL PARA AGENDAR O EDITAR (calendario de "Mis horarios")
 * -----------------------------------------------------------------------------
 * Lo abre CalendarioDocente: con "+ Agendar", al seleccionar un día u horario
 * libre (viene con la fecha y la hora ya puestas) o al hacer clic en un evento
 * personal (viene `inicial.evento` y se edita).
 *
 * Dos clases de cosas se agendan:
 *   - De una materia: examen o trabajo práctico. Se guardan como actividad de
 *     la planificación de esa materia (mismo lugar que "Crear actividad").
 *   - Personales: salida, turno médico, licencia, evento, otro (tabla eventos).
 *
 * El padre lo monta solo mientras está abierto (con una key nueva cada vez),
 * así el estado arranca siempre de cero con los valores iniciales.
 */

import { useState } from "react";
import { guardarEvento, eliminarEvento } from "@/lib/acciones-agenda";
import { crearActividad } from "@/lib/acciones-actividades";
import { NOMBRE_TIPO_EVENTO, TIPOS_EVENTO_PERSONAL } from "@/lib/formatos";

const DE_MATERIA = { examen: "Examen", trabajo_practico: "Trabajo práctico (entrega)" };

const ESTILO_CAMPO =
  "rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100";

function Campo({ id, etiqueta, error, children }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-zinc-700">{etiqueta}</label>
      {children}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

export default function ModalEvento({ inicial = {}, cursadas = [], onCerrar, onGuardado }) {
  const evento = inicial.evento ?? null;
  const editando = evento !== null;

  // Valores de arranque: los del evento que se edita o los de la selección en el calendario.
  const valores = editando
    ? {
        fecha: evento.fecha,
        fechaFin: evento.fechaFin !== evento.fecha ? evento.fechaFin : "",
        horaInicio: evento.horaInicio ?? "",
        horaFin: evento.horaFin ?? "",
      }
    : {
        fecha: inicial.fecha ?? "",
        fechaFin: inicial.fechaFin ?? "",
        horaInicio: inicial.horaInicio ?? "",
        horaFin: inicial.horaFin ?? "",
      };

  const [tipo, setTipo] = useState(evento?.tipo ?? (cursadas.length > 0 && !valores.horaInicio ? "examen" : "turno_medico"));
  const [todoElDia, setTodoElDia] = useState(!valores.horaInicio);
  const [guardando, setGuardando] = useState(false);
  const [confirmandoBorrado, setConfirmandoBorrado] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [errores, setErrores] = useState({});

  const esDeMateria = tipo in DE_MATERIA;

  function cerrar() {
    if (!guardando) onCerrar();
  }

  async function manejarEnvio(e) {
    e.preventDefault();
    setGuardando(true);
    setMensaje("");
    setErrores({});

    const formulario = new FormData(e.currentTarget);
    try {
      const resultado = esDeMateria ? await crearActividad(formulario) : await guardarEvento(formulario);
      if (resultado.ok) {
        onGuardado();
        return;
      }
      setErrores(resultado.errores ?? {});
      // Si el error es de un campo, ya se muestra al lado del campo.
      setMensaje(Object.keys(resultado.errores ?? {}).length > 0 ? "" : resultado.mensaje ?? "No se pudo guardar.");
    } catch {
      setMensaje("No se pudo guardar. Probá de nuevo.");
    }
    setGuardando(false);
  }

  async function borrar() {
    setGuardando(true);
    setMensaje("");
    const resultado = await eliminarEvento(evento.id).catch(() => ({ ok: false, mensaje: "No se pudo eliminar." }));
    if (resultado.ok) {
      onGuardado();
      return;
    }
    setMensaje(resultado.mensaje);
    setConfirmandoBorrado(false);
    setGuardando(false);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && cerrar()}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-modal-evento"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id="titulo-modal-evento" className="text-xl font-semibold text-zinc-900">
            {editando ? "Editar evento" : "Agendar"}
          </h2>
          <button type="button" onClick={cerrar} disabled={guardando} aria-label="Cerrar"
            className="rounded-md px-3 py-1 text-xl text-zinc-500 hover:bg-zinc-100 disabled:opacity-50">
            ×
          </button>
        </div>

        <form onSubmit={manejarEnvio} noValidate className="flex flex-col gap-4">
          {editando && <input type="hidden" name="eventoId" value={evento.id} />}

          <Campo id="evento-tipo" etiqueta="¿Qué querés agendar?" error={errores.tipo}>
            <select id="evento-tipo" name="tipo" value={tipo} onChange={(e) => setTipo(e.target.value)} className={ESTILO_CAMPO}>
              {!editando && cursadas.length > 0 && (
                <optgroup label="De una materia (va a su planificación)">
                  {Object.entries(DE_MATERIA).map(([valor, etiqueta]) => (
                    <option key={valor} value={valor}>{etiqueta}</option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Personal">
                {TIPOS_EVENTO_PERSONAL.map((valor) => (
                  <option key={valor} value={valor}>{NOMBRE_TIPO_EVENTO[valor]}</option>
                ))}
              </optgroup>
            </select>
          </Campo>

          {esDeMateria && (
            <Campo id="evento-materia" etiqueta="Materia">
              <select id="evento-materia" name="cursadaId" required className={ESTILO_CAMPO}>
                {cursadas.map((c) => (
                  <option key={c.cursadaId} value={c.cursadaId}>
                    {c.materia} · {c.aula} · {c.institucion}
                  </option>
                ))}
              </select>
            </Campo>
          )}

          <Campo id="evento-titulo" etiqueta="Título" error={errores.titulo}>
            <input id="evento-titulo" name="titulo" required autoFocus maxLength={esDeMateria ? 200 : 150}
              defaultValue={evento?.titulo ?? ""}
              placeholder={esDeMateria ? "Ej.: Prueba de fracciones" : "Ej.: Turno con el dentista"}
              className={ESTILO_CAMPO} />
          </Campo>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Campo id="evento-fecha" etiqueta={esDeMateria ? (tipo === "examen" ? "Fecha del examen" : "Fecha de entrega") : "Fecha"} error={errores.fecha}>
              <input id="evento-fecha" name="fecha" type="date" required defaultValue={valores.fecha} className={ESTILO_CAMPO} />
            </Campo>
            {!esDeMateria && (
              <Campo id="evento-fechaFin" etiqueta="Hasta (si dura varios días)" error={errores.fechaFin}>
                <input id="evento-fechaFin" name="fechaFin" type="date" defaultValue={valores.fechaFin} className={ESTILO_CAMPO} />
              </Campo>
            )}
          </div>

          {!esDeMateria && (
            <>
              <label className="flex items-center gap-2 text-sm text-zinc-700">
                <input type="checkbox" checked={todoElDia} onChange={(e) => setTodoElDia(e.target.checked)} />
                Todo el día
              </label>
              {!todoElDia && (
                <div className="grid grid-cols-2 gap-4">
                  <Campo id="evento-horaInicio" etiqueta="Desde" error={errores.horaInicio}>
                    <input id="evento-horaInicio" name="horaInicio" type="time" required defaultValue={valores.horaInicio} className={ESTILO_CAMPO} />
                  </Campo>
                  <Campo id="evento-horaFin" etiqueta="Hasta" error={errores.horaFin}>
                    <input id="evento-horaFin" name="horaFin" type="time" required defaultValue={valores.horaFin} className={ESTILO_CAMPO} />
                  </Campo>
                </div>
              )}
            </>
          )}

          <Campo id="evento-descripcion" etiqueta="Descripción (opcional)" error={errores.descripcion}>
            <textarea id="evento-descripcion" name="descripcion" rows={3} maxLength={2000}
              defaultValue={evento?.descripcion ?? ""} className={ESTILO_CAMPO} />
          </Campo>

          {esDeMateria && (
            <p className="text-xs text-zinc-500">
              Queda guardado en la planificación de la materia: desde ahí podés agregarle consignas y archivos.
            </p>
          )}

          {mensaje && <p role="alert" className="text-sm text-red-700">{mensaje}</p>}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4">
            <div>
              {editando &&
                (confirmandoBorrado ? (
                  <span className="inline-flex items-center gap-2 text-sm">
                    <span className="text-zinc-600">¿Eliminar el evento?</span>
                    <button type="button" onClick={borrar} disabled={guardando}
                      className="rounded bg-red-600 px-2 py-0.5 font-medium text-white hover:bg-red-700 disabled:opacity-60">
                      Sí
                    </button>
                    <button type="button" onClick={() => setConfirmandoBorrado(false)} disabled={guardando}
                      className="text-zinc-500 hover:underline">
                      No
                    </button>
                  </span>
                ) : (
                  <button type="button" onClick={() => setConfirmandoBorrado(true)} disabled={guardando}
                    className="text-sm text-red-700 underline underline-offset-4 hover:text-red-900">
                    Eliminar
                  </button>
                ))}
            </div>
            <div className="flex gap-3">
              <button type="button" onClick={cerrar} disabled={guardando}
                className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50">
                Cancelar
              </button>
              <button type="submit" disabled={guardando}
                className="rounded-md bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-50">
                {guardando ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </div>
        </form>
      </section>
    </div>
  );
}
