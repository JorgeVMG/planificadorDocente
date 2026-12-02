"use client";
/**
 * CALENDARIO DEL DOCENTE — "Mis horarios" (requisito "organizar horarios")
 * -----------------------------------------------------------------------------
 * Usa FullCalendar v7 (@fullcalendar/react, licencia MIT): vistas de semana,
 * mes, día y agenda (lista), en castellano y en hora argentina.
 *
 * Qué muestra (ver lib/calendario.js):
 *   - las clases de cada materia, todas las semanas del año lectivo;
 *   - los temas, exámenes y entregas de TP con fecha de la planificación;
 *   - los días de licencia (propios y los que cubre como suplente);
 *   - los eventos personales (salidas, turnos médicos, licencias...) y los
 *     institucionales o nacionales.
 *
 * Cómo se usa:
 *   - clic o arrastre sobre un horario/día libre → agendar ahí (ModalEvento);
 *   - clic en un evento personal → editarlo o eliminarlo;
 *   - arrastrar o estirar un evento personal → cambia su fecha u horario;
 *   - clic en una clase, tema o examen → va a la planificación de la materia;
 *   - clic en un evento de la institución (acto, jornada...) → muestra qué
 *     pide la escuela, para planificar a partir de eso.
 *
 * De dónde salen los datos:
 *   - las clases vienen ya cargadas (props);
 *   - lo demás se pide a GET /api/agenda (app/api/agenda/route.js) para el
 *     rango visible. FullCalendar avisa el rango con `datesSet` (después de
 *     montarse) y el pedido se hace en un useEffect de ESTE componente; a
 *     FullCalendar se le pasa un arreglo de eventos ya listo.
 *   - guardar, mover y eliminar usan Server Actions: pasan en clics.
 *
 * Por qué así (dos errores que ya aparecieron):
 *   1. Si FullCalendar recibe una FUNCIÓN como fuente de eventos, la llama
 *      mientras se dibuja. Si React descarta ese dibujo (Fast Refresh,
 *      hidratación, una navegación interrumpida), la respuesta llega a un
 *      componente que nunca se montó: "Can't perform a React state update on
 *      a component that hasn't mounted yet". Con un arreglo no hay pedidos
 *      dentro de FullCalendar.
 *   2. El calendario se dibuja SOLO en el navegador (montado): en el servidor
 *      FullCalendar deja temporizadores andando, y su "hora actual" nunca
 *      coincide con la del navegador al hidratar.
 */

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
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

import ModalEvento from "@/components/docente/ModalEvento";
import { guardarEvento } from "@/lib/acciones-agenda";
import { hoyArgentina, formatoFecha, NOMBRE_TIPO_EVENTO } from "@/lib/formatos";
import {
  ZONA_ARGENTINA,
  COLORES,
  colorDeMateria,
  clasesAEventos,
  agendaAEventos,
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

/** Pide la agenda del rango a nuestro Route Handler. Tira un Error con un mensaje para mostrar. */
async function pedirAgenda({ desde, hasta }, signal) {
  let respuesta;
  try {
    respuesta = await fetch(`/api/agenda?desde=${desde}&hasta=${hasta}`, { cache: "no-store", signal });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new Error("No hay conexión con el servidor."); // fetch tira TypeError sin respuesta
  }
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) throw new Error(datos.error ?? "No se pudo cargar la agenda.");
  return datos;
}

const HORA_24 = { hour: "2-digit", minute: "2-digit", hour12: false };

const REFERENCIAS = [
  { etiqueta: "Examen", color: COLORES.examen },
  { etiqueta: "Entrega de TP", color: COLORES.trabajo_practico },
  { etiqueta: "Tema", color: COLORES.tema },
  { etiqueta: "Personal", color: COLORES.personal },
  { etiqueta: "Institucional", color: COLORES.institucional },
  { etiqueta: "Feriado", color: COLORES.nacional },
  { etiqueta: "Licencia", color: COLORES.ausencia },
];

export default function CalendarioDocente({ cursadas }) {
  const router = useRouter();
  const calendario = useRef(null);
  const esCelular = useEsCelular();
  const montado = useMontado();
  const [modal, setModal] = useState(null); // { clave, inicial } mientras está abierto
  const [aviso, setAviso] = useState(""); // error al mover un evento
  const [info, setInfo] = useState(null); // evento institucional o nacional que se tocó (solo lectura)
  const [rango, setRango] = useState(null); // { desde, hasta } visible, lo informa datesSet
  const [version, setVersion] = useState(0); // +1 = volver a pedir el mismo rango
  const [agenda, setAgenda] = useState({ eventos: [], error: "" });

  const refrescar = () => setVersion((v) => v + 1);
  const abrirModal = (inicial) => setModal({ clave: Date.now(), inicial });

  // FullCalendar avisa el rango visible DESPUÉS de montarse o de cambiar de vista.
  // Si es el mismo rango (StrictMode lo avisa dos veces), no cambia el estado.
  const alCambiarFechas = useCallback((info) => {
    const nuevo = rangoParaApi(info.startStr, info.endStr);
    setRango((actual) => (actual?.desde === nuevo.desde && actual?.hasta === nuevo.hasta ? actual : nuevo));
  }, []);

  // Pide la agenda del rango visible. El estado se actualiza recién cuando llega la
  // respuesta; si el rango cambia antes (o el componente se desmonta), se cancela.
  useEffect(() => {
    if (!rango) return;
    const control = new AbortController();
    pedirAgenda(rango, control.signal)
      .then((datos) => setAgenda({ eventos: agendaAEventos(datos), error: "" }))
      .catch((error) => {
        if (error.name !== "AbortError") setAgenda((actual) => ({ ...actual, error: error.message }));
      });
    return () => control.abort();
  }, [rango, version]);

  // Memorizado: un arreglo nuevo en cada render haría que FullCalendar redibuje todo.
  const clases = useMemo(() => clasesAEventos(cursadas), [cursadas]);
  const eventos = useMemo(() => [...clases, ...agenda.eventos], [clases, agenda.eventos]);

  function alSeleccionar(info) {
    calendario.current?.getApi().unselect();
    abrirModal(valoresDesdeSeleccion(info));
  }

  function alHacerClic({ event }) {
    const datos = event.extendedProps;
    if (datos.clase === "fondo") return; // el color de fondo de un feriado: no hace nada
    if (datos.clase === "evento") {
      if (datos.evento.editable) abrirModal({ evento: datos.evento });
      else setInfo(datos.evento); // de la institución o nacional: se lee, no se edita
      return;
    }
    if (datos.cursadaId) router.push(`/docente/cursadas/${datos.cursadaId}`);
    else if (datos.clase === "ausencia") router.push("/docente/licencias");
  }

  // Arrastrar o estirar un evento personal: se guarda enseguida; si falla, vuelve a su lugar.
  async function alMover({ event, revert }) {
    const ev = event.extendedProps.evento;
    const campos = camposDesdeCalendario({ allDay: event.allDay, startStr: event.startStr, endStr: event.endStr });
    const formulario = new FormData();
    formulario.set("eventoId", String(ev.id));
    formulario.set("tipo", ev.tipo);
    formulario.set("titulo", ev.titulo);
    formulario.set("descripcion", ev.descripcion ?? "");
    for (const [campo, valor] of Object.entries(campos)) formulario.set(campo, valor);

    const resultado = await guardarEvento(formulario).catch(() => ({ ok: false }));
    if (!resultado.ok) {
      revert();
      setAviso(resultado.mensaje ?? "No se pudo mover el evento.");
      return;
    }
    setAviso("");
    refrescar(); // trae el evento actualizado (fechas, horas)
  }

  return (
    <section aria-labelledby="titulo-calendario" className="flex flex-col gap-3">
      <h2 id="titulo-calendario" className="sr-only">Calendario</h2>

      {(aviso || agenda.error) && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {aviso || agenda.error}
        </p>
      )}

      {/* Lo que propone la institución para esa fecha: el docente planifica a partir de esto. */}
      {info && (
        <div role="status" className="flex items-start justify-between gap-4 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-950">
          <div className="min-w-0">
            <p className="text-teal-800">
              {NOMBRE_TIPO_EVENTO[info.tipo] ?? "Evento"}
              {info.institucion ? ` de ${info.institucion}` : ""}
            </p>
            <p className="break-words text-base font-semibold">{info.titulo}</p>
            <p>
              {formatoFecha(info.fecha)}
              {info.fechaFin !== info.fecha ? ` al ${formatoFecha(info.fechaFin)}` : ""}
              {info.todoElDia ? "" : `, de ${info.horaInicio} a ${info.horaFin}`}
            </p>
            {info.descripcion && <p className="mt-2 whitespace-pre-line break-words">{info.descripcion}</p>}
          </div>
          <button type="button" onClick={() => setInfo(null)} aria-label="Cerrar el detalle"
            className="rounded-md px-3 py-1 text-xl text-teal-800 hover:bg-teal-100">
            ×
          </button>
        </div>
      )}

      <div className="calendario-docente rounded-xl border border-zinc-200 bg-white p-3 shadow-sm">
        {!montado ? (
          // En el servidor y durante la hidratación: un lugar reservado del mismo alto.
          <div className="flex h-[720px] items-center justify-center text-sm text-zinc-500">Cargando calendario…</div>
        ) : (
          <FullCalendar
            key={esCelular ? "celular" : "escritorio"}
            ref={calendario}
            plugins={[classicTheme, dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
            locale={esLocale}
            timeZone={ZONA_ARGENTINA}
            firstDay={1}
            initialView={esCelular ? "listWeek" : "timeGridWeek"}
            headerToolbar={
              esCelular
                ? { start: "prev,next today", center: "title", end: "listWeek,dayGridMonth agendar" }
                : { start: "prev,next today", center: "title", end: "timeGridWeek,dayGridMonth,timeGridDay,listWeek agendar" }
            }
            buttons={{
              agendar: { text: "+ Agendar", hint: "Agendar un examen o un evento", click: () => abrirModal({ fecha: hoyArgentina() }) },
              // Descripciones para lectores de pantalla: las de la traducción de FullCalendar
              // salen mal armadas ("Vista del semana", "Semana antes").
              prev: { hint: "Anterior" },
              next: { hint: "Siguiente" },
              timeGridWeek: { hint: "Ver por semana" },
              dayGridMonth: { hint: "Ver por mes" },
              timeGridDay: { hint: "Ver por día" },
              listWeek: { hint: "Ver como lista" },
            }}
            // La vista semanal muestra los días en el título ("2–8 de noviembre de 2026");
            // FullCalendar 7, de fábrica, pone solo el mes.
            views={{ timeGridWeek: { titleFormat: { day: "numeric", month: "long", year: "numeric" } } }}
            events={eventos}
            datesSet={alCambiarFechas}
            height={esCelular ? "auto" : 720}
            slotMinTime="06:00:00"
            slotMaxTime="24:00:00"
            slotDuration="00:40:00"
            snapDuration="00:40:00"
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
              // Tooltip con el detalle (institución, descripción) al pasar el mouse.
              if (event.display === "background") return; // el fondo de un feriado no lleva tooltip
              const detalle = event.extendedProps.detalle;
              el.title = detalle ? `${event.title} — ${detalle}` : event.title;
            }}
          />
        )}
      </div>

      <div className="flex flex-col gap-2 text-xs text-zinc-600">
        <ul className="flex flex-wrap gap-x-4 gap-y-1" aria-label="Referencias de colores">
          {/* El índice es el de la lista completa: así coincide con el color de sus clases. */}
          {cursadas.map((c, i) =>
            c.horarios.length === 0 ? null : (
              <li key={c.cursadaId} className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colorDeMateria(i) }} aria-hidden="true" />
                {c.materia} · {c.aula}
              </li>
            )
          )}
          {REFERENCIAS.map((r) => (
            <li key={r.etiqueta} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: r.color }} aria-hidden="true" />
              {r.etiqueta}
            </li>
          ))}
        </ul>
        <p>
          Hacé clic (o arrastrá) sobre un horario libre para agendar ahí. Tus eventos personales se pueden mover
          arrastrándolos. Un clic en una clase, tema o examen te lleva a la planificación de la materia.
        </p>
      </div>

      {modal && (
        <ModalEvento
          key={modal.clave}
          inicial={modal.inicial}
          cursadas={cursadas}
          onCerrar={() => setModal(null)}
          onGuardado={() => {
            setModal(null);
            setAviso("");
            refrescar();
          }}
        />
      )}
    </section>
  );
}
