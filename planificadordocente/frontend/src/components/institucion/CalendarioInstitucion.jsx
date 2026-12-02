"use client";
/**
 * CALENDARIO DE LA INSTITUCIÓN
 * -----------------------------------------------------------------------------
 * Usa FullCalendar v7, igual que el calendario del docente (ver
 * components/docente/CalendarioDocente.jsx: ahí está explicado por qué los
 * eventos se pasan como arreglo y por qué se dibuja solo en el navegador).
 *
 * Qué muestra (ver lib/calendario.js → calendarioInstitucionAEventos):
 *   - los eventos de la institución (actos, jornadas, salidas...) y los nacionales;
 *   - los exámenes, entregas de TP y temas con fecha que cargaron los docentes;
 *   - los días de licencia de los docentes (con suplente, suspendidos o sin resolver).
 *
 * Cómo se usa:
 *   - "+ Nuevo evento", o clic/arrastre sobre un día → cargar un evento ahí;
 *   - clic en un evento de la institución → editarlo o eliminarlo;
 *   - arrastrar o estirar un evento de la institución → cambia su fecha;
 *   - clic en un examen, tema o ausencia → muestra su detalle (solo lectura:
 *     eso lo administra cada docente).
 *   - filtros: por curso y por clase de cosa (se aplican sin volver a pedir datos).
 *
 * Los datos se piden a GET /api/calendario-institucion para el rango visible.
 */

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import FullCalendar from "@fullcalendar/react";
import classicTheme from "@fullcalendar/react/themes/classic";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import timeGridPlugin from "@fullcalendar/react/timegrid";
import listPlugin from "@fullcalendar/react/list";
import interactionPlugin from "@fullcalendar/react/interaction";
import esLocale from "@fullcalendar/react/locales/es";
import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/classic/theme.css";
import "@fullcalendar/react/themes/classic/palette.css";

import ModalEventoInstitucion from "@/components/institucion/ModalEventoInstitucion";
import { NOMBRE_TURNO } from "@/components/institucion/textos";
import { guardarEventoInstitucion } from "@/lib/acciones-calendario-institucion";
import { hoyArgentina, formatoFecha } from "@/lib/formatos";
import {
  ZONA_ARGENTINA,
  COLORES,
  calendarioInstitucionAEventos,
  rangoParaApi,
  camposDesdeCalendario,
  valoresDesdeSeleccion,
} from "@/lib/calendario";

// En el celular arranca en la vista de lista, que se lee mejor en pantalla angosta.
const CONSULTA_CELULAR = "(max-width: 767px)";
function suscribirAlTamano(avisar) {
  const media = window.matchMedia(CONSULTA_CELULAR);
  media.addEventListener("change", avisar);
  return () => media.removeEventListener("change", avisar);
}
const useEsCelular = () =>
  useSyncExternalStore(suscribirAlTamano, () => window.matchMedia(CONSULTA_CELULAR).matches, () => false);

// true solo en el navegador ya hidratado (en el servidor y al hidratar: false).
const sinSuscripcion = () => () => {};
const useMontado = () => useSyncExternalStore(sinSuscripcion, () => true, () => false);

/** Pide el calendario del rango a nuestro Route Handler. Tira un Error con un mensaje para mostrar. */
async function pedirCalendario({ desde, hasta }, signal) {
  let respuesta;
  try {
    respuesta = await fetch(`/api/calendario-institucion?desde=${desde}&hasta=${hasta}`, { cache: "no-store", signal });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new Error("No hay conexión con el servidor.");
  }
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) throw new Error(datos.error ?? "No se pudo cargar el calendario.");
  return datos;
}

const HORA_24 = { hour: "2-digit", minute: "2-digit", hour12: false };

// Las clases de cosas que se pueden mostrar u ocultar. `de` dice a qué dato corresponde cada una.
const CAPAS = [
  { clave: "institucional", etiqueta: "Eventos de la institución", color: COLORES.institucional },
  { clave: "nacional", etiqueta: "Feriados nacionales", color: COLORES.nacional },
  { clave: "examen", etiqueta: "Exámenes", color: COLORES.examen },
  { clave: "trabajo_practico", etiqueta: "Entregas de TP", color: COLORES.trabajo_practico },
  { clave: "tema", etiqueta: "Temas", color: COLORES.tema },
  { clave: "ausencia", etiqueta: "Licencias de docentes", color: COLORES.ausencia },
];
const TODAS_LAS_CAPAS = Object.fromEntries(CAPAS.map((c) => [c.clave, true]));

export default function CalendarioInstitucion() {
  const calendario = useRef(null);
  const esCelular = useEsCelular();
  const montado = useMontado();
  const [modal, setModal] = useState(null); // { clave, inicial } mientras está abierto
  const [ficha, setFicha] = useState(null); // detalle de lo que se tocó (solo lectura)
  const [aviso, setAviso] = useState({ tipo: "", texto: "" }); // resultado de la última acción
  const [rango, setRango] = useState(null); // { desde, hasta } visible, lo informa datesSet
  const [version, setVersion] = useState(0); // +1 = volver a pedir el mismo rango
  const [datos, setDatos] = useState({ eventos: [], actividades: [], ausencias: [], aulas: [], error: "" });
  const [curso, setCurso] = useState(""); // filtro por curso ("" = todos)
  const [capas, setCapas] = useState(TODAS_LAS_CAPAS);

  const refrescar = () => setVersion((v) => v + 1);
  const abrirModal = (inicial) => {
    setFicha(null);
    setModal({ clave: Date.now(), inicial });
  };

  // FullCalendar avisa el rango visible DESPUÉS de montarse o de cambiar de vista.
  const alCambiarFechas = useCallback((info) => {
    const nuevo = rangoParaApi(info.startStr, info.endStr);
    setRango((actual) => (actual?.desde === nuevo.desde && actual?.hasta === nuevo.hasta ? actual : nuevo));
  }, []);

  // Pide los datos del rango visible. Si el rango cambia antes de que llegue la
  // respuesta (o el componente se desmonta), el pedido se cancela.
  useEffect(() => {
    if (!rango) return undefined;
    const control = new AbortController();
    pedirCalendario(rango, control.signal)
      .then((respuesta) => setDatos({ ...respuesta, error: "" }))
      .catch((error) => {
        if (error.name !== "AbortError") setDatos((actual) => ({ ...actual, error: error.message }));
      });
    return () => control.abort();
  }, [rango, version]);

  // Los filtros se aplican acá, sobre lo que ya llegó: no hace falta volver a pedir.
  // Memorizado: un arreglo nuevo en cada render haría que FullCalendar redibuje todo.
  const eventos = useMemo(() => {
    const delCurso = (item) => !curso || String(item.aulaId) === curso;
    return calendarioInstitucionAEventos({
      eventos: datos.eventos.filter((ev) => capas[ev.ambito]),
      actividades: datos.actividades.filter((a) => capas[a.tipo] && delCurso(a)),
      ausencias: capas.ausencia ? datos.ausencias.filter(delCurso) : [],
    });
  }, [datos, curso, capas]);

  function alSeleccionar(info) {
    calendario.current?.getApi().unselect();
    abrirModal(valoresDesdeSeleccion(info));
  }

  function alHacerClic({ event }) {
    const props = event.extendedProps;
    if (props.clase === "fondo") return; // el color de fondo de un feriado: no hace nada
    if (props.clase === "evento") {
      if (props.evento.editable) abrirModal({ evento: props.evento });
      else setFicha({ clase: "evento", nombreTipo: props.evento.descripcion || "Feriado nacional", titulo: props.evento.titulo, fecha: props.evento.fecha });
      return;
    }
    setFicha(props.ficha);
  }

  // Arrastrar o estirar un evento de la institución: se guarda enseguida; si falla, vuelve a su lugar.
  async function alMover({ event, revert }) {
    const ev = event.extendedProps.evento;
    const campos = camposDesdeCalendario({ allDay: event.allDay, startStr: event.startStr, endStr: event.endStr });
    const formulario = new FormData();
    formulario.set("eventoId", String(ev.id));
    formulario.set("tipo", ev.tipo);
    formulario.set("titulo", ev.titulo);
    formulario.set("descripcion", ev.descripcion ?? "");
    for (const [campo, valor] of Object.entries(campos)) formulario.set(campo, valor);

    const resultado = await guardarEventoInstitucion(formulario).catch(() => ({ ok: false }));
    if (!resultado.ok) {
      revert();
      setAviso({ tipo: "error", texto: resultado.mensaje ?? "No se pudo mover el evento." });
      return;
    }
    setAviso({ tipo: "info", texto: "Se cambió la fecha del evento. Si querés avisar a los docentes, abrilo y marcá «Avisar el cambio»." });
    refrescar();
  }

  function alGuardar(resultado) {
    setModal(null);
    if (resultado.eliminado) setAviso({ tipo: "info", texto: "El evento se eliminó." });
    else if (resultado.avisados > 0) {
      setAviso({ tipo: "info", texto: `El evento quedó guardado y se avisó a ${resultado.avisados} ${resultado.avisados === 1 ? "docente" : "docentes"}.` });
    } else setAviso({ tipo: "info", texto: "El evento quedó guardado." });
    refrescar();
  }

  const error = datos.error || (aviso.tipo === "error" ? aviso.texto : "");

  return (
    <section aria-labelledby="titulo-calendario" className="flex flex-col gap-4">
      <h2 id="titulo-calendario" className="sr-only">Calendario</h2>

      {error && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>
      )}
      {!error && aviso.tipo === "info" && (
        <p role="status" className="rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-900">{aviso.texto}</p>
      )}

      {/* Filtros */}
      <div className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-1 sm:max-w-xs">
          <label htmlFor="calendario-curso" className="text-sm font-medium text-zinc-700">Curso</label>
          <select id="calendario-curso" value={curso} onChange={(e) => setCurso(e.target.value)}
            className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100">
            <option value="">Todos los cursos</option>
            {datos.aulas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nombre}{a.turno ? ` · Turno ${NOMBRE_TURNO[a.turno]?.toLowerCase()}` : ""} · {a.anioLectivo}
              </option>
            ))}
          </select>
        </div>
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-zinc-700">Qué se muestra</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-zinc-700">
            {CAPAS.map((c) => (
              <label key={c.clave} className="flex items-center gap-2">
                <input type="checkbox" checked={capas[c.clave]}
                  onChange={(e) => setCapas((actual) => ({ ...actual, [c.clave]: e.target.checked }))} />
                <span className="size-2.5 rounded-full" style={{ backgroundColor: c.color }} aria-hidden="true" />
                {c.etiqueta}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      {/* Detalle de lo que se tocó (lo cargó un docente: solo lectura) */}
      {ficha && (
        <div role="status" className="flex items-start justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <dl className="grid min-w-0 flex-1 grid-cols-1 gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
            <div className="sm:col-span-2">
              <dt className="text-zinc-500">{ficha.nombreTipo}</dt>
              <dd className="break-words text-base font-semibold text-zinc-900">
                {ficha.clase === "ausencia" ? ficha.docente ?? "Docente" : ficha.titulo}
              </dd>
            </div>
            <div><dt className="text-zinc-500">Fecha</dt><dd className="text-zinc-900">{formatoFecha(ficha.fecha)}</dd></div>
            {ficha.curso && <div><dt className="text-zinc-500">Curso</dt><dd className="text-zinc-900">{ficha.curso}</dd></div>}
            {ficha.materia && <div><dt className="text-zinc-500">Materia</dt><dd className="break-words text-zinc-900">{ficha.materia}</dd></div>}
            {ficha.clase === "actividad" && (
              <div><dt className="text-zinc-500">Docente</dt><dd className="text-zinc-900">{ficha.docente ?? "Sin docente"}</dd></div>
            )}
            {ficha.duracionClases ? (
              <div><dt className="text-zinc-500">Duración</dt><dd className="text-zinc-900">{ficha.duracionClases} {ficha.duracionClases === 1 ? "clase" : "clases"}</dd></div>
            ) : null}
            {ficha.clase === "ausencia" && (
              <div><dt className="text-zinc-500">Clase</dt><dd className="text-zinc-900">
                {ficha.resolucion === "suplente" ? `La da ${ficha.suplente} (suplente)` : ficha.resolucion === "suspendida" ? "Suspendida" : "Sin resolver: ver Licencias"}
              </dd></div>
            )}
          </dl>
          <button type="button" onClick={() => setFicha(null)} aria-label="Cerrar el detalle"
            className="rounded-md px-3 py-1 text-xl text-zinc-500 hover:bg-zinc-100">
            ×
          </button>
        </div>
      )}

      <div className="calendario-docente rounded-xl border border-zinc-200 bg-white p-3 shadow-sm">
        {!montado ? (
          <div className="flex h-[720px] items-center justify-center text-sm text-zinc-500">Cargando calendario…</div>
        ) : (
          <FullCalendar
            key={esCelular ? "celular" : "escritorio"}
            ref={calendario}
            plugins={[classicTheme, dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
            locale={esLocale}
            timeZone={ZONA_ARGENTINA}
            firstDay={1}
            initialView={esCelular ? "listWeek" : "dayGridMonth"}
            headerToolbar={
              esCelular
                ? { start: "prev,next today", center: "title", end: "listWeek,dayGridMonth nuevo" }
                : { start: "prev,next today", center: "title", end: "dayGridMonth,timeGridWeek,listWeek nuevo" }
            }
            buttons={{
              nuevo: { text: "+ Nuevo evento", hint: "Cargar un acto, una jornada u otro evento", click: () => abrirModal({ fecha: hoyArgentina() }) },
              prev: { hint: "Anterior" },
              next: { hint: "Siguiente" },
              timeGridWeek: { hint: "Ver por semana" },
              dayGridMonth: { hint: "Ver por mes" },
              listWeek: { hint: "Ver como lista" },
            }}
            views={{ timeGridWeek: { titleFormat: { day: "numeric", month: "long", year: "numeric" } } }}
            events={eventos}
            datesSet={alCambiarFechas}
            height={esCelular ? "auto" : 720}
            slotMinTime="06:00:00"
            slotMaxTime="24:00:00"
            scrollTime="07:00:00"
            nowIndicator
            navLinks
            dayMaxEvents
            selectable
            selectMirror
            eventTimeFormat={HORA_24}
            slotHeaderFormat={HORA_24}
            select={alSeleccionar}
            eventClick={alHacerClic}
            eventDrop={alMover}
            eventResize={alMover}
            eventDidMount={({ event, el }) => {
              // Tooltip con el detalle al pasar el mouse.
              if (event.display === "background") return; // el fondo de un feriado no lleva tooltip
              const detalle = event.extendedProps.detalle;
              el.title = detalle ? `${event.title} — ${detalle}` : event.title;
            }}
          />
        )}
      </div>

      <p className="text-xs text-zinc-600">
        Hacé clic (o arrastrá) sobre un día para cargar un evento ahí. Los eventos de la institución se pueden mover
        arrastrándolos. Los exámenes, temas y licencias los carga cada docente: un clic muestra su detalle.
      </p>

      {modal && (
        <ModalEventoInstitucion key={modal.clave} inicial={modal.inicial} onCerrar={() => setModal(null)} onGuardado={alGuardar} />
      )}
    </section>
  );
}
