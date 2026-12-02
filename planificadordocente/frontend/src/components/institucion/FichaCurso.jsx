/**
 * FICHA DE UN CURSO (página /institucion/cursos?curso=<id>)
 * -----------------------------------------------------------------------------
 * Todo lo que caracteriza a un curso, en una sola pantalla y solo para leer:
 *   1. Encabezado: nombre, año lectivo y link al mural público.
 *   2. Datos: turno, nivel, alumnos, materias, docentes y horas por semana.
 *   3. Docentes a cargo: quién dicta cada materia (y cuáles siguen vacantes).
 *   4. Horario semanal: las materias de cada día, en orden de hora.
 *   5. Alumnos: la lista del curso (apellido, nombre y DNI).
 * Para CAMBIAR materias, docentes y horarios está la sección Materias
 * (/institucion/materias?curso=<id> muestra solo las de este curso). Los
 * alumnos los carga cada docente desde su aula.
 *
 * Server Component: solo muestra. Lo único que se puede hacer acá es eliminar
 * el curso, y solo si todavía no tiene docentes ni alumnos.
 *   aula     un elemento de GET /institucion/aulas
 *   alumnos  { ok, lista } — GET /institucion/aulas/:id/alumnos
 */

import Link from "next/link";
import BotonConfirmar from "@/components/ui/BotonConfirmar";
import { NOMBRE_TURNO, NOMBRE_NIVEL, DIAS } from "@/components/institucion/textos";
import { eliminarAula } from "@/lib/acciones-institucion";

/** "08:00" → 480 (minutos desde la medianoche). */
const aMinutos = (hora) => {
  const [horas, minutos] = String(hora).split(":").map(Number);
  return horas * 60 + minutos;
};

/** "Maria Gutierrez" → "MG" */
const iniciales = (nombre) =>
  nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((parte) => parte[0].toUpperCase()).join("");

function Dato({ etiqueta, valor, alerta = false }) {
  return (
    <div className={`rounded-lg border px-4 py-3 ${alerta ? "border-amber-200 bg-amber-50" : "border-zinc-200 bg-zinc-50"}`}>
      <dt className={`text-xs font-medium uppercase tracking-wide ${alerta ? "text-amber-800" : "text-zinc-500"}`}>{etiqueta}</dt>
      <dd className={`mt-0.5 text-lg font-semibold tabular-nums ${alerta ? "text-amber-900" : "text-zinc-900"}`}>{valor}</dd>
    </div>
  );
}

function Bloque({ id, titulo, detalle, children }) {
  return (
    <section aria-labelledby={id} className="border-t border-zinc-100 px-5 py-5">
      <h3 id={id} className="font-semibold text-zinc-900">
        {titulo} {detalle && <span className="font-normal text-zinc-500">{detalle}</span>}
      </h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export default function FichaCurso({ aula, alumnos }) {
  // Docentes del curso, sin repetir, cada uno con las materias que dicta.
  const docentes = new Map();
  for (const m of aula.materias) {
    if (!m.docente) continue;
    if (!docentes.has(m.docente.id)) docentes.set(m.docente.id, { nombre: m.docente.nombre, materias: [] });
    docentes.get(m.docente.id).materias.push(m.materia);
  }
  const listaDocentes = [...docentes.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  const vacantes = aula.materias.filter((m) => !m.docente);

  // Horario semanal: cada bloque con su materia y su docente, por día y por hora.
  const bloques = aula.materias.flatMap((m) =>
    m.horarios.map((h) => ({ ...h, materia: m.materia, docente: m.docente?.nombre ?? null }))
  );
  const minutosSemanales = bloques.reduce((total, b) => total + Math.max(0, aMinutos(b.horaFin) - aMinutos(b.horaInicio)), 0);
  const dias = DIAS.map((d) => ({
    ...d,
    bloques: bloques.filter((b) => b.dia === d.valor).sort((a, b) => a.horaInicio.localeCompare(b.horaInicio)),
  })).filter((d) => d.valor !== "sabado" || d.bloques.length > 0); // el sábado, solo si hay clases

  // La cantidad sale del listado general; si la lista cargó bien, de la lista.
  const cantidadAlumnos = alumnos.ok ? alumnos.lista.length : aula.alumnos ?? 0;

  return (
    <article className="@container overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
      {/* 1. Encabezado */}
      <header className="flex flex-wrap items-start justify-between gap-3 px-5 py-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-sky-700">Año lectivo {aula.anioLectivo}</p>
          <h2 className="mt-1 break-words text-2xl font-semibold text-zinc-900">{aula.nombre}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Link href={`/institucion/materias?curso=${aula.id}`} className="text-sm font-medium text-sky-700 hover:underline">
            Administrar materias
          </Link>
          {/* Mural que ven alumnos y familias sin registrarse (con el QR para imprimir). */}
          {aula.codigoPublico && (
            <Link href={`/murales/${aula.codigoPublico}`} target="_blank" className="text-sm font-medium text-sky-700 hover:underline">
              Mural público ↗
            </Link>
          )}
          {/* Un curso con docentes o con alumnos no se puede borrar: ni mostramos el botón */}
          {listaDocentes.length === 0 && cantidadAlumnos === 0 && (
            <BotonConfirmar accion={eliminarAula} id={aula.id} etiqueta="Eliminar curso"
              descripcion={`Eliminar el curso ${aula.nombre}`} />
          )}
        </div>
      </header>

      {/* 2. Datos */}
      <dl className="grid grid-cols-2 gap-3 px-5 pb-5 @xl:grid-cols-3 @4xl:grid-cols-6">
        <Dato etiqueta="Turno" valor={NOMBRE_TURNO[aula.turno] ?? "—"} />
        <Dato etiqueta="Nivel" valor={aula.nivel ? NOMBRE_NIVEL[aula.nivel] ?? aula.nivel : "—"} />
        <Dato etiqueta="Alumnos" valor={cantidadAlumnos} />
        <Dato etiqueta="Materias" valor={aula.materias.length} />
        <Dato etiqueta="Docentes" valor={listaDocentes.length} alerta={vacantes.length > 0} />
        <Dato etiqueta="Horas cátedra/semana" valor={minutosSemanales / 40} />
      </dl>

      {/* 3. Docentes a cargo */}
      <Bloque id={`docentes-${aula.id}`} titulo="Docentes a cargo"
        detalle={vacantes.length > 0 ? `· ${vacantes.length} ${vacantes.length === 1 ? "materia sin docente" : "materias sin docente"}` : null}>
        {aula.materias.length === 0 ? (
          <p className="text-sm text-zinc-500">
            El curso todavía no tiene materias. Sumalas en{" "}
            <Link href="/institucion/materias" className="font-medium text-sky-700 hover:underline">Materias</Link>.
          </p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 @2xl:grid-cols-2 @4xl:grid-cols-3">
            {listaDocentes.map((d) => (
              <li key={d.nombre} className="flex items-start gap-3 rounded-lg border border-zinc-200 px-3 py-2.5">
                <span aria-hidden="true"
                  className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sky-100 text-xs font-semibold text-sky-800">
                  {iniciales(d.nombre)}
                </span>
                <span className="min-w-0">
                  <span className="block break-words font-medium text-zinc-900">{d.nombre}</span>
                  <span className="block break-words text-sm text-zinc-600">{d.materias.join(" · ")}</span>
                </span>
              </li>
            ))}
            {vacantes.length > 0 && (
              <li className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5">
                <span aria-hidden="true"
                  className="flex size-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-sm font-semibold text-amber-800">
                  ?
                </span>
                <span className="min-w-0">
                  <span className="block font-medium text-amber-900">Sin docente</span>
                  <span className="block break-words text-sm text-amber-800">{vacantes.map((m) => m.materia).join(" · ")}</span>
                </span>
              </li>
            )}
          </ul>
        )}
      </Bloque>

      {/* 4. Horario semanal */}
      <Bloque id={`horario-${aula.id}`} titulo="Horario semanal">
        {bloques.length === 0 ? (
          <p className="text-sm text-zinc-500">
            Todavía no hay horarios cargados. Se agregan en{" "}
            <Link href={`/institucion/materias?curso=${aula.id}`} className="font-medium text-sky-700 hover:underline">Materias</Link>, en cada materia del curso.
          </p>
        ) : (
          <div className={`grid grid-cols-1 gap-3 @xl:grid-cols-2 @3xl:grid-cols-3 ${dias.length > 5 ? "@5xl:grid-cols-6" : "@5xl:grid-cols-5"}`}>
            {dias.map((d) => (
              <div key={d.valor} className="rounded-lg border border-zinc-200">
                <p className="border-b border-zinc-200 bg-zinc-50 px-3 py-1.5 text-sm font-semibold text-zinc-700">{d.etiqueta}</p>
                {d.bloques.length === 0 ? (
                  <p className="px-3 py-3 text-sm text-zinc-400">Sin clases</p>
                ) : (
                  <ul className="divide-y divide-zinc-100">
                    {d.bloques.map((b) => (
                      <li key={b.id} className="px-3 py-2">
                        <p className="text-xs tabular-nums text-zinc-500">{b.horaInicio}–{b.horaFin}</p>
                        <p className="break-words text-sm font-medium text-zinc-900">{b.materia}</p>
                        <p className={`break-words text-xs ${b.docente ? "text-zinc-500" : "text-amber-700"}`}>{b.docente ?? "Sin docente"}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </Bloque>

      {/* 5. Alumnos */}
      <Bloque id={`alumnos-${aula.id}`} titulo="Alumnos" detalle={`(${cantidadAlumnos})`}>
        {!alumnos.ok ? (
          <p className="text-sm text-red-700">{alumnos.error ?? "No se pudo cargar la lista de alumnos."}</p>
        ) : alumnos.lista.length === 0 ? (
          <p className="text-sm text-zinc-500">
            El curso todavía no tiene alumnos. Los carga cada docente desde su aula, en la pestaña Alumnos.
          </p>
        ) : (
          <ol className="grid grid-cols-1 gap-x-8 text-sm @2xl:grid-cols-2 @4xl:grid-cols-3">
            {alumnos.lista.map((a, indice) => (
              <li key={a.matriculaId} className="flex items-baseline gap-3 border-b border-zinc-100 py-1.5">
                <span className="w-6 shrink-0 text-right tabular-nums text-zinc-400">{indice + 1}</span>
                <span className="min-w-0 flex-1 break-words text-zinc-900">{a.apellido}, {a.nombre}</span>
                {a.dni && <span className="shrink-0 tabular-nums text-zinc-500">DNI {a.dni}</span>}
              </li>
            ))}
          </ol>
        )}
      </Bloque>
    </article>
  );
}
