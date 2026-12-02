"use client";
/**
 * PLANIFICACIÓN ANUAL DE LA MATERIA (encabezado) — pestaña "Planificación"
 * -----------------------------------------------------------------------------
 * Fundamentación, objetivos, criterios de evaluación y acreditación y
 * bibliografía. Se ve en modo lectura; con "Editar" pasa a formulario y, al
 * guardar bien, vuelve a la lectura. Los temas y su duración en clases se
 * cargan abajo, como actividades.
 *
 * `accionGuardar` viene de la página ya atada al id de la materia:
 *   guardarPlanificacion.bind(null, cursadaId)
 * `hrefPdf` (opcional): link para descargar la planificación en PDF.
 */

import { useActionState, useState } from "react";
import Boton from "@/components/ui/Boton";
import Alerta from "@/components/ui/Alerta";
import { formatoFechaHora } from "@/lib/formatos";

const SECCIONES = [
  {
    campo: "fundamentacion",
    titulo: "Fundamentación",
    ayuda: "Por qué y para qué se enseña la materia en este curso.",
    maximo: 10000,
  },
  {
    campo: "objetivos",
    titulo: "Objetivos",
    ayuda: "Qué se espera que logren los alumnos al terminar el año.",
    maximo: 10000,
  },
  {
    campo: "criteriosAcreditacion",
    titulo: "Criterios de evaluación y acreditación",
    ayuda: "Cómo vas a evaluar y qué hace falta para aprobar. Ej.: 75 % de asistencia, todos los TP entregados y nota mínima 6.",
    maximo: 10000,
  },
  {
    campo: "bibliografia",
    titulo: "Bibliografía",
    ayuda: "Libros, apuntes o sitios que usa el curso.",
    maximo: 5000,
  },
];

export default function PlanificacionAnual({ planificacion, accionGuardar, hrefPdf = null }) {
  const [estado, accion, cargando] = useActionState(accionGuardar, {
    intento: 0,
    guardado: planificacion ?? {}, // lo que está en la base (modo lectura)
    valores: planificacion ?? {}, // lo que se muestra en el formulario (puede tener errores)
    errores: {},
    editando: false,
    mensaje: null,
  });

  // Número de envío en el que se abrió el formulario (null = cerrado). Sigue
  // abierto mientras no haya un envío nuevo, o si el último volvió con errores.
  const [abiertoEn, setAbiertoEn] = useState(null);
  const editando = abiertoEn !== null && (estado.intento === abiertoEn || estado.editando);

  const guardado = estado.guardado ?? {};
  const valores = estado.valores ?? {};
  const errores = estado.errores ?? {};
  const vacia = SECCIONES.every((s) => !guardado[s.campo]);

  return (
    <section aria-labelledby="titulo-planificacion-anual" className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="titulo-planificacion-anual" className="text-lg font-semibold text-zinc-900">
            Planificación anual
          </h2>
          {guardado.fechaActualizacion && !editando && (
            <p className="text-xs text-zinc-500">Actualizada el {formatoFechaHora(guardado.fechaActualizacion)}</p>
          )}
        </div>
        {!editando && (
          <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2">
            {/* <a> y no <Link>: es una descarga (route handler), no una página */}
            {hrefPdf && (
              <a href={hrefPdf} className="text-sm text-sky-700 underline underline-offset-4 hover:text-sky-900">
                Descargar PDF
              </a>
            )}
            <button
              type="button"
              onClick={() => setAbiertoEn(estado.intento)}
              className="text-sm text-sky-700 underline underline-offset-4 hover:text-sky-900"
            >
              {vacia ? "Completar" : "Editar"}
            </button>
          </div>
        )}
      </div>

      {estado.exito && !editando && (
        <div className="mb-4">
          <Alerta tipo="info">La planificación quedó guardada.</Alerta>
        </div>
      )}

      {editando ? (
        <form key={estado.intento} action={accion} noValidate className="flex flex-col gap-4">
          {estado.mensaje && <Alerta>{estado.mensaje}</Alerta>}

          {SECCIONES.map((s) => (
            <div key={s.campo} className="flex flex-col gap-1">
              <label htmlFor={`plan-${s.campo}`} className="text-sm font-medium text-zinc-700">
                {s.titulo} <span className="font-normal text-zinc-500">(opcional)</span>
              </label>
              <p id={`plan-${s.campo}-ayuda`} className="text-xs text-zinc-500">{s.ayuda}</p>
              <textarea
                id={`plan-${s.campo}`}
                name={s.campo}
                rows={4}
                maxLength={s.maximo}
                defaultValue={valores[s.campo] ?? ""}
                aria-invalid={errores[s.campo] ? true : undefined}
                aria-describedby={`plan-${s.campo}-ayuda`}
                className={`rounded-md border px-3 py-2 text-sm text-zinc-900 outline-none focus:ring-2 ${
                  errores[s.campo]
                    ? "border-red-500 focus:ring-red-200"
                    : "border-zinc-300 focus:border-sky-600 focus:ring-sky-100"
                }`}
              />
              {errores[s.campo] && <p className="text-sm text-red-600">{errores[s.campo]}</p>}
            </div>
          ))}

          <div className="flex justify-end gap-3 border-t border-zinc-100 pt-4">
            <Boton type="button" variante="secundario" onClick={() => setAbiertoEn(null)} disabled={cargando}>
              Cancelar
            </Boton>
            <Boton cargando={cargando} textoCargando="Guardando...">
              Guardar planificación
            </Boton>
          </div>
        </form>
      ) : vacia ? (
        <p className="rounded-lg border border-dashed border-zinc-300 p-4 text-sm text-zinc-500">
          Todavía no cargaste la fundamentación, los objetivos, los criterios de evaluación y acreditación ni la
          bibliografía de esta materia.
        </p>
      ) : (
        <dl className="flex flex-col gap-4">
          {SECCIONES.map((s) => (
            <div key={s.campo}>
              <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{s.titulo}</dt>
              <dd className="mt-1 whitespace-pre-wrap text-sm text-zinc-800">
                {guardado[s.campo] || <span className="text-zinc-400">Sin completar</span>}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
