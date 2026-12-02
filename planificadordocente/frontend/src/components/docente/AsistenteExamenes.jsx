"use client";
/**
 * CHAT DEL ASISTENTE DE IA + CONTROL DEL EXAMEN (sección "Exámenes y TP")
 * -----------------------------------------------------------------------------
 * Izquierda: la materia, el chat y el historial de la materia (en el celular,
 * el historial va al final, después del borrador).
 * Derecha: el BORRADOR que propone la IA, ejercicio por ejercicio. El docente
 * aprueba, rechaza o modifica cada uno (modificar = aprobar con su texto). Los
 * rechazados se pueden reemplazar pidiéndoselo al asistente: la IA recibe el
 * borrador con el estado de cada ejercicio y deja los aprobados como están.
 * Cuando no queda ninguno pendiente, se guarda SOLO lo aprobado y aparece el
 * botón para descargar el PDF. Si el docente modifica un ejercicio, el aviso de
 * "se parece a..." se borra: el backend vuelve a comparar todo al guardar.
 *
 * Nada de lo que propone la IA se guarda sin pasar por el docente.
 *
 *   cursadas        GET /docente/cursadas
 *   historial       exámenes y TP ya cargados (de GET /docente/evaluaciones)
 *   ia              { disponible, proveedor }
 *   materiaInicial  cursadaId elegido de entrada ("" = ninguno)
 */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { conversar, guardarExamen } from "@/lib/acciones-asistente";
import { formatoFecha, NOMBRE_EVALUACION } from "@/lib/formatos";

const ESTILO_CAMPO =
  "w-full rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100 disabled:bg-zinc-50";

const SUGERENCIAS = [
  "Armá un examen de 5 ejercicios sobre ",
  "Proponé un trabajo práctico grupal de investigación sobre ",
  "¿Qué exámenes y TP ya tomé en esta materia?",
];

const MAXIMO_MENSAJES = 30; // los últimos que viajan a la IA (el backend acepta hasta 40)

const normalizar = (texto) => String(texto ?? "").replace(/\s+/g, " ").trim().toLowerCase();
const numero = (puntaje) => (puntaje === "" || puntaje === null || puntaje === undefined ? null : Number(String(puntaje).replace(",", ".")));
const textoPuntos = (n) => `${String(n).replace(".", ",")} ${n === 1 ? "punto" : "puntos"}`;

export default function AsistenteExamenes({ cursadas, historial, ia, materiaInicial }) {
  const [cursadaId, setCursadaId] = useState(materiaInicial);
  const [mensajes, setMensajes] = useState([]); // [{ rol: "docente" | "asistente", texto, conPropuesta }]
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [proveedor, setProveedor] = useState(ia.proveedor);
  // null o { tipo, titulo, indicaciones, fecha, editado: { tipo, titulo, indicaciones }, ejercicios: [...] }
  // cada ejercicio: { clave, enunciado, puntaje, estado, modificado, editando, textoEditado, parecido }
  const [borrador, setBorrador] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(null); // { actividadId, parecidos }

  const proximaClave = useRef(1);
  const listaChat = useRef(null);
  const campoTexto = useRef(null);

  const cursada = cursadas.find((c) => String(c.cursadaId) === String(cursadaId)) ?? null;
  const conversacionEmpezada = mensajes.length > 0 || borrador !== null;
  const bloqueado = Boolean(guardado);

  // El chat siempre muestra el último mensaje.
  useEffect(() => {
    if (listaChat.current) listaChat.current.scrollTop = listaChat.current.scrollHeight;
  }, [mensajes.length, enviando]);

  // Si hay un borrador sin guardar, el navegador pregunta antes de salir de la página.
  const hayTrabajoSinGuardar = Boolean(borrador?.ejercicios.length) && !guardado;
  useEffect(() => {
    if (!hayTrabajoSinGuardar) return;
    const avisar = (e) => e.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [hayTrabajoSinGuardar]);

  /** La propuesta nueva de la IA sobre el borrador actual: lo que el docente ya controló no se pierde. */
  function fusionar(anterior, propuesta, parecidos) {
    const controlados = (anterior?.ejercicios ?? []).filter((e) => e.estado === "aprobado");
    const porTexto = new Map(controlados.map((e) => [normalizar(e.enunciado), e]));
    const usados = new Set();
    const ejercicios = propuesta.ejercicios.map((e, i) => {
      const previo = porTexto.get(normalizar(e.enunciado));
      if (previo) {
        usados.add(previo.clave);
        return previo;
      }
      return {
        clave: proximaClave.current++,
        enunciado: e.enunciado,
        puntaje: e.puntaje ?? "",
        estado: "pendiente",
        modificado: false,
        editando: false,
        textoEditado: "",
        parecido: parecidos.find((p) => p.indice === i) ?? null,
      };
    });
    // Si la IA dejó afuera un ejercicio aprobado, vuelve igual: lo aprobó el docente.
    const olvidados = controlados.filter((e) => !usados.has(e.clave));
    const editado = anterior?.editado ?? {};
    return {
      tipo: editado.tipo ? anterior.tipo : propuesta.tipo,
      titulo: editado.titulo ? anterior.titulo : propuesta.titulo,
      indicaciones: editado.indicaciones ? anterior.indicaciones : propuesta.indicaciones ?? "",
      fecha: anterior?.fecha ?? "",
      editado,
      ejercicios: [...olvidados, ...ejercicios],
    };
  }

  async function enviar(contenido) {
    const mensaje = contenido.trim();
    if (!mensaje || enviando || !cursada) return;
    const conversacion = [...mensajes, { rol: "docente", texto: mensaje }];
    setMensajes(conversacion);
    setTexto("");
    setError("");
    setEnviando(true);
    const paraLaIA = borrador && {
      tipo: borrador.tipo,
      titulo: borrador.titulo,
      indicaciones: borrador.indicaciones,
      ejercicios: borrador.ejercicios.map((e) => ({ enunciado: e.enunciado, puntaje: numero(e.puntaje), estado: e.estado })),
    };
    const resultado = await conversar(
      cursada.cursadaId,
      conversacion.slice(-MAXIMO_MENSAJES).map(({ rol, texto: t }) => ({ rol, texto: t })),
      paraLaIA
    ).catch(() => ({ ok: false, mensaje: "No hay conexión con el servidor." }));
    if (resultado.ok) {
      setProveedor(resultado.proveedor);
      setMensajes((lista) => [...lista, { rol: "asistente", texto: resultado.respuesta, conPropuesta: Boolean(resultado.propuesta) }]);
      if (resultado.propuesta) setBorrador((anterior) => fusionar(anterior, resultado.propuesta, resultado.parecidos ?? []));
    } else {
      setError(resultado.mensaje);
    }
    setEnviando(false);
  }

  function reiniciar() {
    setMensajes([]);
    setBorrador(null);
    setGuardado(null);
    setError("");
    setTexto("");
  }

  const cambiarBorrador = (campo, valor) =>
    setBorrador((b) => ({ ...b, [campo]: valor, editado: { ...b.editado, [campo]: true } }));
  const cambiarEjercicio = (clave, cambios) =>
    setBorrador((b) => ({ ...b, ejercicios: b.ejercicios.map((e) => (e.clave === clave ? { ...e, ...cambios } : e)) }));

  const ejercicios = borrador?.ejercicios ?? [];
  const aprobados = ejercicios.filter((e) => e.estado === "aprobado");
  const rechazados = ejercicios.filter((e) => e.estado === "rechazado");
  const pendientes = ejercicios.filter((e) => e.estado === "pendiente" || e.editando);
  const total = aprobados.every((e) => numero(e.puntaje) !== null)
    ? aprobados.reduce((suma, e) => suma + numero(e.puntaje), 0)
    : null;
  const puedeGuardar = aprobados.length > 0 && pendientes.length === 0 && borrador?.titulo.trim() && !guardando;

  async function guardar() {
    setGuardando(true);
    setError("");
    const resultado = await guardarExamen({
      cursadaId: Number(cursada.cursadaId),
      tipo: borrador.tipo,
      titulo: borrador.titulo,
      indicaciones: borrador.indicaciones,
      fecha: borrador.fecha || null,
      ejercicios: aprobados.map((e) => ({ enunciado: e.enunciado, puntaje: numero(e.puntaje) })),
    }).catch(() => ({ ok: false, mensaje: "No hay conexión con el servidor." }));
    if (resultado.ok) setGuardado({ actividadId: resultado.actividadId, parecidos: resultado.parecidos });
    else setError(resultado.mensaje);
    setGuardando(false);
  }

  const historialDeLaMateria = cursada
    ? historial
        .filter((h) => normalizar(h.materia) === normalizar(cursada.materia) && !h.esVariante)
        .sort((a, b) => (b.fecha ?? "").localeCompare(a.fecha ?? ""))
    : [];

  return (
    <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] @5xl:grid-rows-[auto_1fr]">
      {/* ---------------- Columna del chat ---------------- */}
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex min-w-56 flex-1 flex-col gap-1">
            <label htmlFor="asistente-materia" className="text-sm font-medium text-zinc-700">Materia</label>
            <select id="asistente-materia" value={cursadaId} onChange={(e) => setCursadaId(e.target.value)}
              disabled={conversacionEmpezada} className={ESTILO_CAMPO}>
              <option value="">Elegí la materia</option>
              {cursadas.map((c) => (
                <option key={c.cursadaId} value={c.cursadaId}>{c.materia} · {c.aula} · {c.institucion}</option>
              ))}
            </select>
          </div>
          {conversacionEmpezada && (
            <button type="button" onClick={reiniciar} disabled={enviando || guardando}
              className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50 disabled:opacity-50">
              Nueva conversación
            </button>
          )}
        </div>

        <section aria-label="Chat con el asistente" className="flex flex-col overflow-hidden rounded-xl bg-white ring-1 ring-renglon">
          <div ref={listaChat} aria-live="polite" className="flex max-h-[28rem] min-h-64 flex-col gap-3 overflow-y-auto p-4">
            {!ia.disponible && (
              <p role="alert" className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                La IA no está configurada en el servidor. Hay que cargar GEMINI_API_KEY en backend/.env (o usar
                IA_PROVEEDOR=&quot;simulado&quot; para probar).
              </p>
            )}
            {mensajes.length === 0 && ia.disponible && (
              <div className="flex flex-col gap-3 text-sm text-zinc-600">
                <p>{cursada ? `¿Qué necesitás para ${cursada.materia} de ${cursada.aula}? Algunas ideas:` : "Elegí la materia para empezar."}</p>
                {cursada && (
                  <div className="flex flex-wrap gap-2">
                    {SUGERENCIAS.map((s) => (
                      <button key={s} type="button"
                        onClick={() => { setTexto(s); campoTexto.current?.focus(); }}
                        className="rounded-full bg-hoja px-3 py-1 text-left text-zinc-700 ring-1 ring-renglon hover:ring-violet-300">
                        {s.trim()}{s.endsWith(" ") ? "…" : ""}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {mensajes.map((m, i) => (
              <div key={i} className={`flex ${m.rol === "docente" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2 text-sm ${
                  m.rol === "docente" ? "rounded-br-sm bg-tinta text-white" : "rounded-bl-sm bg-violet-50 text-zinc-800"
                }`}>
                  <span className="sr-only">{m.rol === "docente" ? "Vos: " : "Asistente: "}</span>
                  {m.texto}
                  {m.conPropuesta && (
                    <span className="mt-1 block text-xs font-medium text-violet-800">Propuesta actualizada: revisala en el borrador.</span>
                  )}
                </div>
              </div>
            ))}
            {enviando && <p className="text-sm text-violet-800">El asistente está escribiendo… (puede tardar unos segundos)</p>}
          </div>

          <form onSubmit={(e) => { e.preventDefault(); enviar(texto); }} className="flex items-end gap-2 border-t border-renglon p-3">
            <label htmlFor="asistente-mensaje" className="sr-only">Mensaje para el asistente</label>
            <textarea id="asistente-mensaje" ref={campoTexto} value={texto} rows={2} maxLength={6000}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviar(texto); } }}
              disabled={!cursada || !ia.disponible || enviando || bloqueado}
              placeholder={cursada ? "Escribí tu pedido (Enter envía, Shift+Enter baja de renglón)" : "Primero elegí la materia"}
              className={`${ESTILO_CAMPO} resize-none`} />
            <button type="submit" disabled={!cursada || !ia.disponible || enviando || bloqueado || !texto.trim()}
              className="rounded-md bg-violet-700 px-4 py-2 text-sm font-medium text-white hover:bg-violet-800 disabled:opacity-50">
              Enviar
            </button>
          </form>
        </section>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {proveedor && mensajes.length > 0 && (
          <p className="text-xs text-zinc-500">Responde {proveedor}. La IA puede equivocarse: controlá cada ejercicio antes de aprobarlo.</p>
        )}

      </div>

      {/* ---------------- Columna del borrador ---------------- */}
      <section aria-labelledby="titulo-borrador" className="flex min-w-0 flex-col gap-4 rounded-xl bg-white p-5 ring-1 ring-renglon @5xl:col-start-2 @5xl:row-span-2 @5xl:row-start-1">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="titulo-borrador" className="text-lg font-semibold text-zinc-900">Borrador</h2>
          {ejercicios.length > 0 && (
            <p className="text-sm text-zinc-600">
              {aprobados.length} {aprobados.length === 1 ? "aprobado" : "aprobados"} · {rechazados.length}{" "}
              {rechazados.length === 1 ? "rechazado" : "rechazados"} · {pendientes.length}{" "}
              por controlar
              {total !== null && aprobados.length > 0 && ` · ${textoPuntos(Math.round(total * 100) / 100)}`}
            </p>
          )}
        </div>

        {!borrador ? (
          <p className="rounded-lg border border-dashed border-zinc-300 p-6 text-sm text-zinc-600">
            Cuando el asistente proponga un examen o un TP, lo vas a controlar acá, ejercicio por ejercicio.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[11rem_1fr]">
              <div className="flex flex-col gap-1">
                <label htmlFor="borrador-tipo" className="text-sm font-medium text-zinc-700">Tipo</label>
                <select id="borrador-tipo" value={borrador.tipo} disabled={bloqueado}
                  onChange={(e) => cambiarBorrador("tipo", e.target.value)} className={ESTILO_CAMPO}>
                  <option value="examen">Examen</option>
                  <option value="trabajo_practico">Trabajo práctico</option>
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="borrador-titulo" className="text-sm font-medium text-zinc-700">Título</label>
                <input id="borrador-titulo" value={borrador.titulo} maxLength={200} disabled={bloqueado}
                  onChange={(e) => cambiarBorrador("titulo", e.target.value)} className={ESTILO_CAMPO} />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="borrador-fecha" className="text-sm font-medium text-zinc-700">
                  {borrador.tipo === "examen" ? "Fecha del examen" : "Fecha de entrega"}
                </label>
                <input id="borrador-fecha" type="date" value={borrador.fecha} disabled={bloqueado}
                  onChange={(e) => setBorrador((b) => ({ ...b, fecha: e.target.value }))} className={ESTILO_CAMPO} />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="borrador-indicaciones" className="text-sm font-medium text-zinc-700">
                  Indicaciones para los alumnos <span className="font-normal text-zinc-500">(opcional)</span>
                </label>
                <input id="borrador-indicaciones" value={borrador.indicaciones} maxLength={2000} disabled={bloqueado}
                  onChange={(e) => cambiarBorrador("indicaciones", e.target.value)} className={ESTILO_CAMPO} />
              </div>
            </div>

            <ol className="flex flex-col gap-3">
              {ejercicios.map((e, i) => (
                <Ejercicio key={e.clave} ejercicio={e} numero={i + 1} bloqueado={bloqueado} cambiar={(c) => cambiarEjercicio(e.clave, c)} />
              ))}
            </ol>

            {!bloqueado && (
              <div className="flex flex-col gap-3 border-t border-renglon pt-4">
                {rechazados.length > 0 && (
                  <button type="button" disabled={enviando}
                    onClick={() => enviar(rechazados.length === 1
                      ? `Reemplazá el ejercicio rechazado (${ejercicios.indexOf(rechazados[0]) + 1}) por otro distinto. Dejá los aprobados como están.`
                      : `Reemplazá los ejercicios rechazados (${rechazados.map((r) => ejercicios.indexOf(r) + 1).join(", ")}) por otros distintos. Dejá los aprobados como están.`)}
                    className="self-start rounded-md border border-violet-200 bg-violet-50 px-3 py-1.5 text-sm font-medium text-violet-800 hover:bg-violet-100 disabled:opacity-50">
                    Pedir {rechazados.length === 1 ? "otro ejercicio en lugar del rechazado" : "otros ejercicios en lugar de los rechazados"}
                  </button>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-zinc-600">
                    {pendientes.length > 0
                      ? `Controlá ${pendientes.length === 1 ? "el ejercicio que falta" : `los ${pendientes.length} ejercicios que faltan`} para poder guardar.`
                      : aprobados.length === 0
                        ? "Aprobá al menos un ejercicio para poder guardar."
                        : "Se guardan solo los ejercicios aprobados, en este orden."}
                  </p>
                  <button type="button" onClick={guardar} disabled={!puedeGuardar}
                    className="rounded-md bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-50">
                    {guardando ? "Guardando..." : "Guardar y generar PDF"}
                  </button>
                </div>
              </div>
            )}

            {guardado && (
              <div role="status" className="flex flex-col gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
                <p className="font-medium text-emerald-900">
                  Listo: {borrador.tipo === "examen" ? "el examen quedó guardado" : "el trabajo práctico quedó guardado"} en{" "}
                  {cursada.materia} de {cursada.aula}, con {aprobados.length} {aprobados.length === 1 ? "ejercicio" : "ejercicios"}.
                </p>
                {guardado.parecidos.length > 0 && (
                  <p className="text-sm text-amber-900">
                    Ojo: {guardado.parecidos.length === 1 ? "un ejercicio se parece" : `${guardado.parecidos.length} ejercicios se parecen`} a
                    otros del historial. Podés cambiarlo desde Exámenes y TP con “Editar”.
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-3">
                  <a href={`/docente/evaluaciones/${guardado.actividadId}/pdf`}
                    className="rounded-md bg-emerald-800 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-900">
                    Descargar PDF
                  </a>
                  <Link href={`/docente/evaluaciones#evaluacion-${guardado.actividadId}`} className="text-sm font-medium text-emerald-900 underline underline-offset-4">
                    Ver en Exámenes y TP
                  </Link>
                  <button type="button" onClick={reiniciar} className="text-sm text-emerald-900 underline underline-offset-4">
                    Armar otro
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* Historial: en el celular va al final (lo importante es el borrador); en la PC, debajo del chat. */}
      {cursada && (
        <section aria-labelledby="titulo-historial" className="rounded-xl bg-white p-4 ring-1 ring-renglon @5xl:col-start-1">
          <h2 id="titulo-historial" className="font-semibold text-zinc-900">
            Historial de {cursada.materia} <span className="font-normal text-zinc-500">({historialDeLaMateria.length})</span>
          </h2>
          <p className="text-xs text-zinc-500">
            Exámenes y TP que ya cargaste en esta materia, en todos tus cursos. El asistente los tiene en cuenta para no
            repetir ejercicios, y avisa si alguno se parece.
          </p>
          {historialDeLaMateria.length === 0 ? (
            <p className="mt-2 text-sm text-zinc-600">Todavía no hay exámenes ni TP en esta materia.</p>
          ) : (
            <ul className="mt-2 flex max-h-64 flex-col divide-y divide-renglon overflow-y-auto">
              {historialDeLaMateria.map((h) => (
                <li key={h.id} className="flex items-baseline justify-between gap-3 py-2 text-sm">
                  <Link href={`/docente/evaluaciones#evaluacion-${h.id}`} className="min-w-0 hover:underline">
                    <span className="font-medium text-zinc-900">{h.titulo}</span>
                    <span className="text-zinc-500"> · {NOMBRE_EVALUACION[h.tipo]} · {h.aula}</span>
                  </Link>
                  <span className="shrink-0 tabular-nums text-zinc-500">{h.fecha ? formatoFecha(h.fecha) : "Sin fecha"}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

const ESTADO = {
  pendiente: { etiqueta: "Por controlar", clase: "bg-amber-50 text-amber-900", borde: "ring-renglon" },
  aprobado: { etiqueta: "Aprobado", clase: "bg-emerald-50 text-emerald-800", borde: "ring-emerald-300" },
  rechazado: { etiqueta: "Rechazado", clase: "bg-zinc-100 text-zinc-600", borde: "ring-renglon" },
};

/** Un ejercicio del borrador con sus controles: aprobar, rechazar, modificar (y deshacer). */
function Ejercicio({ ejercicio: e, numero: n, bloqueado, cambiar }) {
  const estado = ESTADO[e.estado];
  const id = `ejercicio-${e.clave}`;
  return (
    <li className={`flex flex-col gap-2 rounded-lg p-4 ring-1 ${estado.borde} ${e.estado === "rechazado" ? "bg-zinc-50" : "bg-white"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-tinta">Ejercicio {n}</span>
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${estado.clase}`}>
          {e.editando ? "Modificando" : `${estado.etiqueta}${e.modificado && e.estado === "aprobado" ? " (modificado)" : ""}`}
        </span>
      </div>

      {e.editando ? (
        <>
          <label htmlFor={id} className="sr-only">Enunciado del ejercicio {n}</label>
          <textarea id={id} value={e.textoEditado} rows={5} maxLength={5000}
            onChange={(ev) => cambiar({ textoEditado: ev.target.value })} className={ESTILO_CAMPO} />
        </>
      ) : (
        <p className={`whitespace-pre-wrap text-sm ${e.estado === "rechazado" ? "text-zinc-400 line-through" : "text-zinc-800"}`}>{e.enunciado}</p>
      )}

      {e.parecido && e.estado !== "rechazado" && (
        <details className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <summary className="cursor-pointer">
            Se parece en un {e.parecido.similitud} % a un ejercicio de “{e.parecido.titulo}”
            {e.parecido.fecha ? ` (${formatoFecha(e.parecido.fecha)})` : ""}
          </summary>
          <p className="mt-1 whitespace-pre-wrap text-amber-950">{e.parecido.ejercicio}</p>
        </details>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor={`${id}-puntaje`} className="text-sm text-zinc-600">Puntaje</label>
          <input id={`${id}-puntaje`} inputMode="decimal" value={e.puntaje ?? ""} disabled={bloqueado || e.estado === "rechazado"}
            onChange={(ev) => cambiar({ puntaje: ev.target.value.replace(/[^\d.,]/g, "").slice(0, 5) })}
            className="w-16 rounded-md border border-zinc-300 px-2 py-1 text-sm tabular-nums disabled:bg-zinc-50" />
        </div>

        {!bloqueado && (
          <div className="flex flex-wrap gap-2">
            {e.editando ? (
              <>
                <button type="button" onClick={() => cambiar({ editando: false })}
                  className="rounded-md border border-zinc-300 px-3 py-1 text-sm text-zinc-700 hover:bg-zinc-50">
                  Cancelar
                </button>
                <button type="button" disabled={!e.textoEditado.trim()}
                  onClick={() => cambiar({ enunciado: e.textoEditado.trim(), editando: false, modificado: true, estado: "aprobado", parecido: null })}
                  className="rounded-md bg-emerald-700 px-3 py-1 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50">
                  Guardar cambio y aprobar
                </button>
              </>
            ) : e.estado === "pendiente" ? (
              <>
                <button type="button" onClick={() => cambiar({ estado: "rechazado" })}
                  className="rounded-md border border-zinc-300 px-3 py-1 text-sm text-zinc-700 hover:bg-zinc-50">
                  Rechazar
                </button>
                <button type="button" onClick={() => cambiar({ editando: true, textoEditado: e.enunciado })}
                  className="rounded-md border border-sky-200 bg-sky-50 px-3 py-1 text-sm text-sky-800 hover:bg-sky-100">
                  Modificar
                </button>
                <button type="button" onClick={() => cambiar({ estado: "aprobado" })}
                  className="rounded-md bg-emerald-700 px-3 py-1 text-sm font-medium text-white hover:bg-emerald-800">
                  Aprobar
                </button>
              </>
            ) : (
              <>
                {e.estado === "aprobado" && (
                  <button type="button" onClick={() => cambiar({ editando: true, textoEditado: e.enunciado })}
                    className="rounded-md border border-sky-200 bg-sky-50 px-3 py-1 text-sm text-sky-800 hover:bg-sky-100">
                    Modificar
                  </button>
                )}
                <button type="button" onClick={() => cambiar({ estado: "pendiente" })}
                  className="rounded-md border border-zinc-300 px-3 py-1 text-sm text-zinc-700 hover:bg-zinc-50">
                  Deshacer
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </li>
  );
}
