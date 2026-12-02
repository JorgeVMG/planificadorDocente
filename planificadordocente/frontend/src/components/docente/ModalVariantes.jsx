"use client";
/**
 * VARIAR UN EXAMEN O TP CON IA (requisito "variar exámenes", entrega 75%)
 * Vive en la sección "Exámenes y TP", junto a "Revisar con IA" (ModalRevision).
 * -----------------------------------------------------------------------------
 * 1. El docente elige cuántas variantes quiere (y, si quiere, indicaciones).
 * 2. La IA propone variantes con el mismo tema y la misma dificultad.
 * 3. El docente REVISA cada una: puede editar el título y la consigna, y
 *    decide aceptarla (se guarda en la planificación de la materia, vinculada
 *    al examen original) o descartarla. Nada se guarda sin su aprobación.
 *
 * `ia` = { disponible, proveedor } (GET /docente/variantes/estado).
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { generarVariantes, aceptarVariante } from "@/lib/acciones-variantes";

const ESTILO_CAMPO =
  "w-full rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100";

export default function ModalVariantes({ actividad, cursadaId, ia }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [cantidad, setCantidad] = useState("2");
  const [indicaciones, setIndicaciones] = useState("");
  const [generando, setGenerando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [proveedor, setProveedor] = useState("");
  // [{ clave, titulo, consigna, estado: "revisar" | "guardando" | "guardada" | "descartada", error }]
  const [variantes, setVariantes] = useState([]);

  const consigna = (actividad.contenido || actividad.descripcion || "").trim();
  const ocupado = generando || variantes.some((v) => v.estado === "guardando");
  const guardadas = variantes.filter((v) => v.estado === "guardada").length;

  function abrir() {
    setMensaje("");
    setVariantes([]);
    setAbierto(true);
  }

  function cerrar() {
    if (ocupado) return;
    setAbierto(false);
    if (guardadas > 0) router.refresh(); // que aparezcan las variantes guardadas en la lista
  }

  const cambiar = (clave, cambios) => setVariantes((lista) => lista.map((v) => (v.clave === clave ? { ...v, ...cambios } : v)));

  async function generar(e) {
    e.preventDefault();
    setGenerando(true);
    setMensaje("");
    const resultado = await generarVariantes(actividad.id, cantidad, indicaciones).catch(() => ({
      ok: false,
      mensaje: "No hay conexión con el servidor.",
    }));
    if (resultado.ok) {
      setProveedor(resultado.proveedor);
      setVariantes((lista) => [
        ...lista.filter((v) => v.estado === "guardada"), // las ya guardadas quedan a la vista
        ...resultado.variantes.map((v, i) => ({ ...v, clave: `${Date.now()}-${i}`, estado: "revisar", error: "" })),
      ]);
    } else {
      setMensaje(resultado.mensaje);
    }
    setGenerando(false);
  }

  async function aceptar(v) {
    cambiar(v.clave, { estado: "guardando", error: "" });
    const resultado = await aceptarVariante(actividad.id, cursadaId, { titulo: v.titulo, consigna: v.consigna }).catch(() => ({
      ok: false,
      mensaje: "No hay conexión con el servidor.",
    }));
    cambiar(v.clave, resultado.ok ? { estado: "guardada" } : { estado: "revisar", error: resultado.mensaje });
  }

  return (
    <>
      <button type="button" onClick={abrir}
        className="rounded-md border border-violet-200 bg-violet-50 px-3 py-1.5 text-sm font-medium text-violet-800 hover:bg-violet-100">
        Variar con IA
      </button>

      {abierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && cerrar()}>
          <section role="dialog" aria-modal="true" aria-labelledby={`variantes-${actividad.id}`}
            className="flex max-h-[92vh] w-full max-w-3xl flex-col gap-4 overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id={`variantes-${actividad.id}`} className="text-xl font-semibold text-zinc-900">Variantes de “{actividad.titulo}”</h2>
                <p className="mt-1 text-sm text-zinc-500">
                  La IA propone versiones con el mismo tema y la misma dificultad. Revisalas: solo se guardan las que aceptes.
                </p>
              </div>
              <button type="button" onClick={cerrar} disabled={ocupado} aria-label="Cerrar"
                className="rounded-md px-3 py-1 text-xl text-zinc-500 hover:bg-zinc-100 disabled:opacity-50">×</button>
            </div>

            {!ia.disponible ? (
              <p role="alert" className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                La IA no está configurada en el servidor. Hay que cargar GEMINI_API_KEY en backend/.env (o usar IA_PROVEEDOR=&quot;simulado&quot; para probar).
              </p>
            ) : !consigna ? (
              <p role="alert" className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                Este {actividad.tipo === "examen" ? "examen" : "trabajo práctico"} todavía no tiene consigna. Cargala con “Editar” (Consignas o
                contenido) y después pedí las variantes.
              </p>
            ) : (
              <>
                <details className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm">
                  <summary className="cursor-pointer font-medium text-zinc-700">Consigna original</summary>
                  <p className="mt-2 max-h-48 overflow-y-auto whitespace-pre-wrap text-zinc-700">{consigna}</p>
                </details>

                <form onSubmit={generar} className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div className="flex flex-col gap-1">
                    <label htmlFor={`cantidad-${actividad.id}`} className="text-sm font-medium text-zinc-700">Cantidad</label>
                    <select id={`cantidad-${actividad.id}`} value={cantidad} onChange={(e) => setCantidad(e.target.value)} disabled={generando}
                      className={`${ESTILO_CAMPO} sm:w-28`}>
                      {[1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </div>
                  <div className="flex flex-1 flex-col gap-1">
                    <label htmlFor={`indicaciones-${actividad.id}`} className="text-sm font-medium text-zinc-700">Indicaciones (opcional)</label>
                    <input id={`indicaciones-${actividad.id}`} value={indicaciones} onChange={(e) => setIndicaciones(e.target.value)} maxLength={500}
                      disabled={generando} placeholder="Ej.: cambiar los números y usar situaciones de la vida cotidiana" className={ESTILO_CAMPO} />
                  </div>
                  <button type="submit" disabled={generando}
                    className="rounded-md bg-violet-700 px-4 py-2 text-sm font-medium text-white hover:bg-violet-800 disabled:opacity-60">
                    {generando ? "Generando… (puede tardar unos segundos)" : variantes.length > 0 ? "Generar otras" : "Generar variantes"}
                  </button>
                </form>
              </>
            )}

            {mensaje && <p role="alert" className="text-sm text-red-700">{mensaje}</p>}

            {variantes.length > 0 && (
              <div className="flex flex-col gap-3">
                <p className="text-xs text-zinc-500">
                  Generadas con {proveedor}. La IA puede equivocarse: leé cada variante antes de usarla.
                </p>
                {variantes.map((v, i) => (
                  <article key={v.clave}
                    className={`flex flex-col gap-2 rounded-lg border p-4 ${v.estado === "guardada" ? "border-emerald-200 bg-emerald-50" : v.estado === "descartada" ? "border-zinc-200 bg-zinc-50 opacity-60" : "border-zinc-200"}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Variante {i + 1}</span>
                      {v.estado === "guardada" && <span className="text-sm font-medium text-emerald-800">Guardada en la planificación ✓</span>}
                      {v.estado === "descartada" && <span className="text-sm text-zinc-500">Descartada</span>}
                    </div>
                    <label className="sr-only" htmlFor={`titulo-${v.clave}`}>Título de la variante {i + 1}</label>
                    <input id={`titulo-${v.clave}`} value={v.titulo} maxLength={200} disabled={v.estado !== "revisar"}
                      onChange={(e) => cambiar(v.clave, { titulo: e.target.value })} className={`${ESTILO_CAMPO} font-medium`} />
                    <label className="sr-only" htmlFor={`consigna-${v.clave}`}>Consigna de la variante {i + 1}</label>
                    <textarea id={`consigna-${v.clave}`} value={v.consigna} rows={8} disabled={v.estado !== "revisar"}
                      onChange={(e) => cambiar(v.clave, { consigna: e.target.value })} className={ESTILO_CAMPO} />
                    {v.error && <p role="alert" className="text-sm text-red-700">{v.error}</p>}
                    {(v.estado === "revisar" || v.estado === "guardando") && (
                      <div className="flex justify-end gap-3">
                        <button type="button" onClick={() => cambiar(v.clave, { estado: "descartada" })} disabled={v.estado === "guardando"}
                          className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm text-zinc-700 hover:bg-zinc-50 disabled:opacity-50">
                          Descartar
                        </button>
                        <button type="button" onClick={() => aceptar(v)} disabled={v.estado === "guardando" || !v.titulo.trim() || !v.consigna.trim()}
                          className="rounded-md bg-sky-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-50">
                          {v.estado === "guardando" ? "Guardando..." : "Aceptar y guardar"}
                        </button>
                      </div>
                    )}
                    {v.estado === "descartada" && (
                      <div className="flex justify-end">
                        <button type="button" onClick={() => cambiar(v.clave, { estado: "revisar" })} className="text-sm text-zinc-600 underline underline-offset-4">
                          Recuperar
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </>
  );
}
