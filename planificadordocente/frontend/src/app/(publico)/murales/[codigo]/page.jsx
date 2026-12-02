/**
 * PÁGINA /murales/[codigo] — mural público del curso (requisito "acceder a mural del curso")
 * -----------------------------------------------------------------------------
 * Sin login y en modo solo lectura: avisos vigentes, licencias resueltas de los docentes,
 * horarios y cronograma de cada materia (de la planificación), y el QR del
 * mural para imprimir y pegar en el aula.
 * Nunca muestra notas, asistencia ni datos de los alumnos (la API ni los manda:
 * ver backend/src/modules/publico/mural.service.js).
 */

import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { pedirApi } from "@/lib/api";
import Alerta from "@/components/ui/Alerta";
import TarjetaAviso from "@/components/avisos/TarjetaAviso";
import { NOMBRE_TURNO, NOMBRE_NIVEL, DIA_CORTO } from "@/components/institucion/textos";
import { formatoFecha, formatoFechaCorta } from "@/lib/formatos";

const CODIGO_VALIDO = /^[a-z0-9]{6,50}$/;

const TIPO = {
  tema: { etiqueta: "Tema", estilo: "bg-slate-100 text-slate-700" },
  examen: { etiqueta: "Examen", estilo: "bg-red-50 text-red-700" },
  trabajo_practico: { etiqueta: "Entrega de TP", estilo: "bg-amber-50 text-amber-800" },
};

// cache(): el título (generateMetadata) y la página piden el mismo mural; así se
// pide una sola vez por visita.
const cargarMural = cache((codigo) => pedirApi(`/publico/murales/${codigo}`));

export async function generateMetadata({ params }) {
  const { codigo } = await params;
  if (!CODIGO_VALIDO.test(codigo)) return { title: "Mural | Mi Agenda Docente" };
  const { ok, datos } = await cargarMural(codigo);
  return { title: ok ? `Mural de ${datos.curso.nombre} · ${datos.curso.institucion}` : "Mural | Mi Agenda Docente" };
}

function Seccion({ id, titulo, descripcion, children }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div>
        <h2 id={id} className="text-lg font-semibold text-zinc-900">{titulo}</h2>
        {descripcion && <p className="text-sm text-zinc-500">{descripcion}</p>}
      </div>
      {children}
    </section>
  );
}

const Vacio = ({ children }) => (
  <p className="rounded-xl border border-dashed border-zinc-300 bg-white p-6 text-center text-sm text-zinc-500">{children}</p>
);

export default async function PaginaMural({ params }) {
  const { codigo } = await params;
  if (!CODIGO_VALIDO.test(codigo)) notFound();

  const [mural, qr] = await Promise.all([cargarMural(codigo), pedirApi(`/publico/murales/${codigo}/qr`)]);
  if (mural.status === 404) notFound();
  if (!mural.ok) {
    return (
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <Alerta>{mural.datos.error ?? "No se pudo cargar el mural. Probá de nuevo en un momento."}</Alerta>
      </main>
    );
  }

  const { curso, hoy, avisos, ausencias, materias } = mural.datos;
  const proximasAusencias = ausencias.filter((a) => a.fecha >= hoy);
  const ausenciasPasadas = ausencias.filter((a) => a.fecha < hoy);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-4 py-8">
      <header className="flex flex-col gap-1">
        <Link href="/murales" className="text-sm font-medium text-sky-700 hover:underline">← Buscar otro curso</Link>
        <p className="mt-2 text-sm text-zinc-500">
          {curso.institucion}
          {curso.direccion ? ` · ${curso.direccion}` : ""}
        </p>
        <h1 className="text-2xl font-semibold text-zinc-900">Mural de {curso.nombre}</h1>
        <p className="text-sm text-zinc-600">
          {[curso.turno && `Turno ${NOMBRE_TURNO[curso.turno]?.toLowerCase()}`, curso.nivel && (NOMBRE_NIVEL[curso.nivel] ?? curso.nivel), curso.anioLectivo]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </header>

      <Seccion id="titulo-avisos" titulo="Avisos" descripcion="Avisos vigentes de la escuela y de los docentes del curso.">
        {avisos.length === 0 ? (
          <Vacio>No hay avisos vigentes.</Vacio>
        ) : (
          <div className="flex flex-col gap-3">
            {avisos.map((aviso) => <TarjetaAviso key={aviso.id} aviso={aviso} />)}
          </div>
        )}
      </Seccion>

      <Seccion id="titulo-ausencias" titulo="Días sin clase o con suplente" descripcion="Días en que un docente no da clase: se suspende o la da un suplente.">
        {ausencias.length === 0 ? (
          <Vacio>No hay cambios de docente ni clases suspendidas para los próximos días.</Vacio>
        ) : (
          <ul className="flex flex-col divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white">
            {[...proximasAusencias, ...ausenciasPasadas].map((a) => (
              <li key={a.id} className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm ${a.fecha < hoy ? "text-zinc-400" : "text-zinc-800"}`}>
                {a.resolucion === "suplente" ? (
                  <span><span className="font-medium">{a.materia}</span>: la da {a.suplente} (suplente)</span>
                ) : (
                  <span>Sin clase de <span className="font-medium">{a.materia}</span></span>
                )}
                <span className="tabular-nums">
                  {formatoFechaCorta(a.fecha)}
                  {a.fecha === hoy && <span className="ml-2 rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-800">Hoy</span>}
                  {a.fecha < hoy && " · ya pasó"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Seccion>

      <Seccion id="titulo-cronograma" titulo="Materias y cronograma" descripcion="Horarios y planificación de cada materia: temas, exámenes y entregas.">
        {materias.length === 0 ? (
          <Vacio>Este curso todavía no tiene materias cargadas.</Vacio>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {materias.map((m) => (
              <article key={m.id} className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <div>
                  <h3 className="text-base font-semibold text-zinc-900">{m.nombre}</h3>
                  <p className="text-sm text-zinc-500">{m.docente ? `Prof. ${m.docente}` : "Docente a confirmar"}</p>
                  {m.horarios.length > 0 && (
                    <p className="mt-1 text-sm text-zinc-600">
                      {m.horarios.map((h) => `${DIA_CORTO[h.dia]} ${h.horaInicio}–${h.horaFin}`).join(" · ")}
                    </p>
                  )}
                </div>

                {m.cronograma.length === 0 ? (
                  <p className="text-sm text-zinc-400">Todavía no hay planificación cargada.</p>
                ) : (
                  <ol className="flex flex-col gap-1.5">
                    {m.cronograma.map((a) => {
                      const paso = a.fecha && a.fecha < hoy;
                      return (
                        <li key={a.id} className={`flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm ${paso ? "opacity-60" : ""}`}>
                          <span className="w-20 shrink-0 tabular-nums text-zinc-500">{a.fecha ? formatoFecha(a.fecha).slice(0, 5) : "Sin fecha"}</span>
                          <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${TIPO[a.tipo]?.estilo ?? TIPO.tema.estilo}`}>
                            {TIPO[a.tipo]?.etiqueta ?? a.tipo}
                          </span>
                          <span className="text-zinc-900">{a.titulo}</span>
                          {a.duracionClases && (
                            <span className="text-xs text-zinc-500">({a.duracionClases} {a.duracionClases === 1 ? "clase" : "clases"})</span>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                )}
              </article>
            ))}
          </div>
        )}
      </Seccion>

      {qr.ok && (
        <Seccion id="titulo-qr" titulo="Compartí este mural" descripcion="Imprimí el código y pegalo en el aula: se abre con la cámara del celular.">
          <div className="flex flex-col items-start gap-3 rounded-xl border border-zinc-200 bg-white p-5 sm:flex-row sm:items-center">
            {/* El SVG lo genera nuestra API (librería qrcode); como <img> no ejecuta nada. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`data:image/svg+xml;utf8,${encodeURIComponent(qr.datos.svg)}`} alt={`Código QR del mural de ${curso.nombre}`}
              width={160} height={160} className="h-40 w-40" />
            <div className="flex flex-col gap-1 text-sm">
              <span className="text-zinc-600">Link del mural:</span>
              <a href={qr.datos.url} className="break-all font-medium text-sky-700 hover:underline">{qr.datos.url}</a>
            </div>
          </div>
        </Seccion>
      )}
    </main>
  );
}
