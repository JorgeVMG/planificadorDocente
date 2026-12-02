"use client";
/**
 * MODAL PARA CARGAR O EDITAR UN EVENTO DE LA INSTITUCIÓN
 * -----------------------------------------------------------------------------
 * Lo abre CalendarioInstitucion: con "+ Nuevo evento", al seleccionar un día u
 * horario (viene con la fecha y la hora ya puestas) o al hacer clic en un
 * evento institucional (viene `inicial.evento` y se edita).
 *
 * Un evento es un acto (patrio, aniversario...), una jornada, una salida u
 * otra fecha que la institución propone. Aparece en la agenda de todos los
 * docentes de la escuela, que planifican a partir de lo que se pide en la
 * descripción. La casilla "Avisar a los docentes" les deja además un aviso en
 * sus notificaciones.
 *
 * El padre lo monta solo mientras está abierto (con una key nueva cada vez),
 * así el estado arranca siempre de cero con los valores iniciales.
 */

import { useState } from "react";
import { guardarEventoInstitucion, eliminarEventoInstitucion } from "@/lib/acciones-calendario-institucion";
import { NOMBRE_TIPO_EVENTO } from "@/lib/formatos";

// Los tipos de evento que carga la institución (los mismos que acepta la API:
// TIPOS_EVENTO_INSTITUCIONAL en backend/.../institucion/calendario.service.js).
// Viven acá porque este formulario es el único lugar que los usa.
const TIPOS_EVENTO_INSTITUCIONAL = ["acto", "jornada", "salida", "evento", "otro"];

const ESTILO_CAMPO =
  "rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100";

function Campo({ id, etiqueta, ayuda, error, children }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-zinc-700">{etiqueta}</label>
      {children}
      {error ? <p className="text-sm text-red-600">{error}</p> : ayuda ? <p className="text-xs text-zinc-500">{ayuda}</p> : null}
    </div>
  );
}

export default function ModalEventoInstitucion({ inicial = {}, onCerrar, onGuardado }) {
  const evento = inicial.evento ?? null;
  const editando = evento !== null;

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

  const [todoElDia, setTodoElDia] = useState(!valores.horaInicio);
  const [guardando, setGuardando] = useState(false);
  const [confirmandoBorrado, setConfirmandoBorrado] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [errores, setErrores] = useState({});

  function cerrar() {
    if (!guardando) onCerrar();
  }

  async function manejarEnvio(e) {
    e.preventDefault();
    setGuardando(true);
    setMensaje("");
    setErrores({});

    try {
      const resultado = await guardarEventoInstitucion(new FormData(e.currentTarget));
      if (resultado.ok) {
        onGuardado(resultado);
        return;
      }
      setErrores(resultado.errores ?? {});
      setMensaje(Object.keys(resultado.errores ?? {}).length > 0 ? "" : resultado.mensaje ?? "No se pudo guardar.");
    } catch {
      setMensaje("No se pudo guardar. Probá de nuevo.");
    }
    setGuardando(false);
  }

  async function borrar() {
    setGuardando(true);
    setMensaje("");
    const resultado = await eliminarEventoInstitucion(evento.id).catch(() => ({ ok: false, mensaje: "No se pudo eliminar." }));
    if (resultado.ok) {
      onGuardado({ eliminado: true });
      return;
    }
    setMensaje(resultado.mensaje);
    setConfirmandoBorrado(false);
    setGuardando(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && cerrar()}>
      <section role="dialog" aria-modal="true" aria-labelledby="titulo-modal-evento-inst"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 id="titulo-modal-evento-inst" className="text-xl font-semibold text-zinc-900">
              {editando ? "Editar evento" : "Nuevo evento de la institución"}
            </h2>
            <p className="mt-1 text-sm text-zinc-500">Lo ven todos los docentes de la escuela en su agenda.</p>
          </div>
          <button type="button" onClick={cerrar} disabled={guardando} aria-label="Cerrar"
            className="rounded-md px-3 py-1 text-xl text-zinc-500 hover:bg-zinc-100 disabled:opacity-50">
            ×
          </button>
        </div>

        <form onSubmit={manejarEnvio} noValidate className="flex flex-col gap-4">
          {editando && <input type="hidden" name="eventoId" value={evento.id} />}

          <Campo id="evento-inst-tipo" etiqueta="Tipo" error={errores.tipo}>
            <select id="evento-inst-tipo" name="tipo" defaultValue={evento?.tipo ?? "acto"} className={ESTILO_CAMPO}>
              {TIPOS_EVENTO_INSTITUCIONAL.map((valor) => (
                <option key={valor} value={valor}>{NOMBRE_TIPO_EVENTO[valor] ?? valor}</option>
              ))}
            </select>
          </Campo>

          <Campo id="evento-inst-titulo" etiqueta="Título" error={errores.titulo}>
            <input id="evento-inst-titulo" name="titulo" required autoFocus maxLength={150}
              defaultValue={evento?.titulo ?? ""} placeholder="Ej.: Acto del 25 de Mayo" className={ESTILO_CAMPO} />
          </Campo>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Campo id="evento-inst-fecha" etiqueta="Fecha" error={errores.fecha}>
              <input id="evento-inst-fecha" name="fecha" type="date" required defaultValue={valores.fecha} className={ESTILO_CAMPO} />
            </Campo>
            <Campo id="evento-inst-fechaFin" etiqueta="Hasta (si dura varios días)" error={errores.fechaFin}>
              <input id="evento-inst-fechaFin" name="fechaFin" type="date" defaultValue={valores.fechaFin} className={ESTILO_CAMPO} />
            </Campo>
          </div>

          <label className="flex items-center gap-2 text-sm text-zinc-700">
            <input type="checkbox" checked={todoElDia} onChange={(e) => setTodoElDia(e.target.checked)} />
            Todo el día
          </label>
          {!todoElDia && (
            <div className="grid grid-cols-2 gap-4">
              <Campo id="evento-inst-horaInicio" etiqueta="Desde" error={errores.horaInicio}>
                <input id="evento-inst-horaInicio" name="horaInicio" type="time" required defaultValue={valores.horaInicio} className={ESTILO_CAMPO} />
              </Campo>
              <Campo id="evento-inst-horaFin" etiqueta="Hasta" error={errores.horaFin}>
                <input id="evento-inst-horaFin" name="horaFin" type="time" required defaultValue={valores.horaFin} className={ESTILO_CAMPO} />
              </Campo>
            </div>
          )}

          <Campo id="evento-inst-descripcion" etiqueta="Qué se pide a los docentes (opcional)" error={errores.descripcion}
            ayuda="Ej.: cada curso prepara un número; 3° B tiene a cargo las palabras alusivas.">
            <textarea id="evento-inst-descripcion" name="descripcion" rows={4} maxLength={2000}
              defaultValue={evento?.descripcion ?? ""} className={ESTILO_CAMPO} />
          </Campo>

          <label className="flex items-start gap-2 text-sm text-zinc-700">
            <input type="checkbox" name="avisar" defaultChecked={!editando} className="mt-0.5" />
            <span>
              {editando ? "Avisar el cambio a los docentes" : "Avisar a los docentes"}
              <span className="block text-xs text-zinc-500">Les llega un aviso a sus notificaciones.</span>
            </span>
          </label>

          {mensaje && <p role="alert" className="text-sm text-red-700">{mensaje}</p>}

          <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4">
            <div>
              {editando &&
                (confirmandoBorrado ? (
                  <span className="flex items-center gap-2 text-sm">
                    ¿Eliminar el evento?
                    <button type="button" onClick={borrar} disabled={guardando} className="font-medium text-red-700 hover:underline disabled:opacity-50">Sí, eliminar</button>
                    <button type="button" onClick={() => setConfirmandoBorrado(false)} disabled={guardando} className="text-zinc-600 hover:underline">No</button>
                  </span>
                ) : (
                  <button type="button" onClick={() => setConfirmandoBorrado(true)} disabled={guardando}
                    className="text-sm text-red-700 underline underline-offset-4 hover:text-red-900 disabled:opacity-50">
                    Eliminar evento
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
                {guardando ? "Guardando..." : editando ? "Guardar cambios" : "Guardar evento"}
              </button>
            </div>
          </div>
        </form>
      </section>
    </div>
  );
}
