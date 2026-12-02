"use client";
/**
 * REVISAR Y ACTUALIZAR UN EXAMEN O TP CON IA (sección "Exámenes y TP")
 * -----------------------------------------------------------------------------
 * 1. El docente pide la revisión (y, si quiere, da indicaciones: "actualizar
 *    los datos a este año", "adaptarlo a 2° año"...).
 * 2. La IA controla la consigna y devuelve observaciones (errores, claridad,
 *    dificultad, datos desactualizados, formato) y una versión corregida.
 * 3. El docente lee las observaciones, puede editar la versión corregida y
 *    decide reemplazar la consigna o descartarla. Nada cambia sin su aprobación.
 *
 * `ia` = { disponible, proveedor } (GET /docente/variantes/estado).
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { revisarConsigna, aplicarRevision } from "@/lib/acciones-variantes";

const ESTILO_CAMPO =
  "w-full rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100";

// Cada tipo de observación con su etiqueta y su color (mismos valores que el backend).
const OBSERVACION = {
  error: { etiqueta: "Error", clase: "bg-red-50 text-red-800" },
  claridad: { etiqueta: "Claridad", clase: "bg-sky-50 text-sky-800" },
  dificultad: { etiqueta: "Dificultad", clase: "bg-amber-50 text-amber-900" },
  actualizacion: { etiqueta: "Actualización", clase: "bg-violet-50 text-violet-800" },
  formato: { etiqueta: "Formato", clase: "bg-zinc-100 text-zinc-700" },
};

export default function ModalRevision({ actividad, ia }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [indicaciones, setIndicaciones] = useState("");
  const [revisando, setRevisando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  // null o { proveedor, resumen, observaciones, consignaOriginal, consignaActualizada, sinCambios }
  const [revision, setRevision] = useState(null);
  const [propuesta, setPropuesta] = useState("");
  const [estado, setEstado] = useState("revisar"); // "revisar" | "guardando" | "guardada" | "descartada"

  const consigna = (actividad.contenido || actividad.descripcion || "").trim();
  const ocupado = revisando || estado === "guardando";

  function abrir() {
    setMensaje("");
    setRevision(null);
    setEstado("revisar");
    setAbierto(true);
  }

  function cerrar() {
    if (ocupado) return;
    setAbierto(false);
    if (estado === "guardada") router.refresh(); // que la tarjeta muestre la consigna nueva
  }

  async function revisar(e) {
    e.preventDefault();
    setRevisando(true);
    setMensaje("");
    const resultado = await revisarConsigna(actividad.id, indicaciones).catch(() => ({
      ok: false,
      mensaje: "No hay conexión con el servidor.",
    }));
    if (resultado.ok) {
      setRevision(resultado);
      setPropuesta(resultado.consignaActualizada);
      setEstado("revisar");
    } else {
      setMensaje(resultado.mensaje);
    }
    setRevisando(false);
  }

  async function aplicar() {
    setEstado("guardando");
    setMensaje("");
    const resultado = await aplicarRevision(actividad.id, actividad.cursadaId, propuesta).catch(() => ({
      ok: false,
      mensaje: "No hay conexión con el servidor.",
    }));
    if (resultado.ok) {
      setEstado("guardada");
    } else {
      setEstado("revisar");
      setMensaje(resultado.mensaje);
    }
  }

  // Escape cierra, esté donde esté el foco (al guardar, el botón desaparece y el foco vuelve al <body>).
  useEffect(() => {
    if (!abierto) return;
    const alTeclear = (e) => e.key === "Escape" && cerrar();
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  });

  const nombreTipo = actividad.tipo === "examen" ? "examen" : "trabajo práctico";

  return (
    <>
      <button type="button" onClick={abrir}
        className="rounded-md border border-violet-200 bg-violet-50 px-3 py-1.5 text-sm font-medium text-violet-800 hover:bg-violet-100">
        Revisar con IA
      </button>

      {abierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(e) => e.target === e.currentTarget && cerrar()}>
          <section role="dialog" aria-modal="true" aria-labelledby={`revision-${actividad.id}`}
            className="flex max-h-[92vh] w-full max-w-3xl flex-col gap-4 overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id={`revision-${actividad.id}`} className="text-xl font-semibold text-zinc-900">
                  Revisar “{actividad.titulo}”
                </h2>
                <p className="mt-1 text-sm text-zinc-500">
                  La IA busca errores, consignas confusas, datos desactualizados y problemas de formato, y te propone una
                  versión corregida. La consigna solo cambia si la aceptás.
                </p>
              </div>
              <button type="button" onClick={cerrar} disabled={ocupado} aria-label="Cerrar"
                className="rounded-md px-3 py-1 text-xl text-zinc-500 hover:bg-zinc-100 disabled:opacity-50">×</button>
            </div>

            {!ia.disponible ? (
              <p role="alert" className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                La IA no está configurada en el servidor. Hay que cargar GEMINI_API_KEY en backend/.env (o usar
                IA_PROVEEDOR=&quot;simulado&quot; para probar).
              </p>
            ) : !consigna ? (
              <p role="alert" className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                Este {nombreTipo} todavía no tiene consigna. Cargala con “Editar” (Consignas o contenido) y después
                pedí la revisión.
              </p>
            ) : (
              <form onSubmit={revisar} className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex flex-1 flex-col gap-1">
                  <label htmlFor={`indicaciones-revision-${actividad.id}`} className="text-sm font-medium text-zinc-700">
                    Indicaciones (opcional)
                  </label>
                  <input id={`indicaciones-revision-${actividad.id}`} value={indicaciones}
                    onChange={(e) => setIndicaciones(e.target.value)} maxLength={500} disabled={ocupado}
                    placeholder="Ej.: actualizar los precios a este año" className={ESTILO_CAMPO} />
                </div>
                <button type="submit" disabled={ocupado}
                  className="rounded-md bg-violet-700 px-4 py-2 text-sm font-medium text-white hover:bg-violet-800 disabled:opacity-60">
                  {revisando ? "Revisando… (puede tardar unos segundos)" : revision ? "Revisar de nuevo" : "Revisar consigna"}
                </button>
              </form>
            )}

            {mensaje && <p role="alert" className="text-sm text-red-700">{mensaje}</p>}

            {revision && (
              <div className="flex flex-col gap-4">
                <p className="text-xs text-zinc-500">
                  Revisado con {revision.proveedor}. La IA puede equivocarse: leé las observaciones antes de aceptar.
                </p>

                <div className="rounded-lg bg-hoja p-4">
                  <p className="text-sm text-zinc-800">{revision.resumen}</p>
                  {revision.observaciones.length > 0 ? (
                    <ul className="mt-3 flex flex-col gap-2">
                      {revision.observaciones.map((o, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-zinc-700">
                          <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${OBSERVACION[o.tipo]?.clase ?? ""}`}>
                            {OBSERVACION[o.tipo]?.etiqueta ?? o.tipo}
                          </span>
                          <span>{o.texto}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm font-medium text-emerald-800">No encontró nada para corregir.</p>
                  )}
                </div>

                {!revision.sinCambios && (
                  <div className="flex flex-col gap-2">
                    <details className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm">
                      <summary className="cursor-pointer font-medium text-zinc-700">Consigna actual</summary>
                      <p className="mt-2 max-h-48 overflow-y-auto whitespace-pre-wrap text-zinc-700">{revision.consignaOriginal}</p>
                    </details>

                    <label htmlFor={`propuesta-${actividad.id}`} className="text-sm font-medium text-zinc-700">
                      Versión corregida <span className="font-normal text-zinc-500">(podés editarla antes de aceptar)</span>
                    </label>
                    <textarea id={`propuesta-${actividad.id}`} value={propuesta} rows={10}
                      onChange={(e) => setPropuesta(e.target.value)} disabled={estado !== "revisar"}
                      className={ESTILO_CAMPO} />

                    {estado === "guardada" ? (
                      <p className="text-sm font-medium text-emerald-800">La consigna quedó actualizada ✓</p>
                    ) : estado === "descartada" ? (
                      <div className="flex items-center justify-end gap-3 text-sm">
                        <span className="text-zinc-500">Descartada: la consigna queda como estaba.</span>
                        <button type="button" onClick={() => setEstado("revisar")} className="text-zinc-600 underline underline-offset-4">
                          Recuperar
                        </button>
                      </div>
                    ) : (
                      <div className="flex justify-end gap-3">
                        <button type="button" onClick={() => setEstado("descartada")} disabled={estado === "guardando"}
                          className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm text-zinc-700 hover:bg-zinc-50 disabled:opacity-50">
                          Descartar
                        </button>
                        <button type="button" onClick={aplicar} disabled={estado === "guardando" || !propuesta.trim()}
                          className="rounded-md bg-sky-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-50">
                          {estado === "guardando" ? "Guardando..." : "Reemplazar la consigna"}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </>
  );
}
