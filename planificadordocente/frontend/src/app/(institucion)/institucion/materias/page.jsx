/**
 * PÁGINA /institucion/materias — MATERIAS de la institución
 * Terminología: "Materia" = lo que se dicta (Matemática); "Curso" = 3° B.
 * Una materia sumada a un curso es el AULA de un docente (en la base, una cursada).
 * -----------------------------------------------------------------------------
 * Acá vive todo lo de materias (antes estaba repartido en la página Cursos):
 *   1. Resumen: cuántas materias hay, en cuántos cursos se dictan y cuántas
 *      siguen sin docente.
 *   2. "Nueva materia": alta de una materia de la institución (panel plegable).
 *   3. Filtro por curso (?curso=<id>): solo las materias de ese curso.
 *   4. Las materias en BLOQUES seleccionables (igual que los años en Cursos):
 *      un bloque por materia con su nombre, en cuántos cursos se dicta y un
 *      punto ámbar si le faltan docentes. El bloque elegido (?materia=<id>,
 *      por defecto el primero) muestra abajo sus datos: los cursos donde se
 *      dicta, el docente a cargo y los horarios; desde ahí se cambia el
 *      nombre, se quita, se suma a otro curso, se invita a un docente y se
 *      cargan horarios (ver TarjetaMateria).
 * La barra de navegación y "Cerrar sesión" vienen del layout del grupo.
 */

import Link from "next/link";
import { exigirUsuario } from "@/lib/sesion";
import { pedirApi } from "@/lib/api";
import Alerta from "@/components/ui/Alerta";
import SelectorCurso from "@/components/institucion/SelectorCurso";
import TarjetaMateria from "@/components/institucion/TarjetaMateria";
import { FormularioNuevaMateria } from "@/components/institucion/FormulariosMateria";
import { NOMBRE_TURNO } from "@/components/institucion/textos";

export const metadata = {
  title: "Materias | Mi Agenda Docente",
};

/** Un número grande con su etiqueta (fila de resumen). `alerta` lo pinta en ámbar. */
function Dato({ valor, etiqueta, alerta = false }) {
  return (
    <div className={`rounded-xl border px-4 py-3 ${alerta ? "border-amber-200 bg-amber-50" : "border-zinc-200 bg-white"}`}>
      <dd className={`text-2xl font-semibold tabular-nums ${alerta ? "text-amber-800" : "text-zinc-900"}`}>{valor}</dd>
      <dt className={`text-sm ${alerta ? "text-amber-800" : "text-zinc-500"}`}>{etiqueta}</dt>
    </div>
  );
}

/** "1° A · Turno mañana" */
const etiquetaDeCurso = (aula) => [aula.nombre, aula.turno ? `Turno ${NOMBRE_TURNO[aula.turno]?.toLowerCase()}` : null].filter(Boolean).join(" · ");

/** Los cursos por año lectivo, con la forma que espera SelectorCurso (ya vienen ordenados). */
function gruposDeCursos(aulas) {
  const anios = [...new Set(aulas.map((a) => a.anioLectivo))];
  return anios.map((anio) => ({
    anio,
    cursos: aulas.filter((a) => a.anioLectivo === anio).map((a) => ({ id: String(a.id), etiqueta: etiquetaDeCurso(a) })),
  }));
}

/**
 * Bloque de una materia. Es un link: al tocarlo se abre y muestra sus datos
 * abajo. El elegido va en tinta, como la pestaña activa del menú. El punto
 * ámbar avisa que en algún curso le falta docente.
 *   href    la dirección con esta materia elegida (conserva el filtro de curso)
 *   cursos  los cursos que se cuentan (todos, o solo el del filtro)
 */
function BloqueDeMateria({ materia, cursos, href, activo }) {
  const vacantes = cursos.filter((c) => !c.docente).length;
  return (
    <Link href={href} scroll={false} aria-current={activo ? "true" : undefined}
      className={`relative flex min-h-24 flex-col justify-between gap-2 rounded-xl border px-4 py-3 transition-colors ${
        activo
          ? "border-tinta bg-tinta text-white shadow-md"
          : "border-renglon bg-white text-tinta hover:border-sky-500 hover:bg-sky-50"
      }`}>
      <span className={`break-words text-lg font-semibold leading-tight ${vacantes > 0 ? "pr-5" : ""}`}>{materia.nombre}</span>
      <span className={`text-sm ${activo ? "text-sky-100" : "text-zinc-600"}`}>
        {cursos.length === 0 ? "Sin cursos todavía" : `En ${cursos.length} ${cursos.length === 1 ? "curso" : "cursos"}`}
      </span>
      {vacantes > 0 && (
        <span className="absolute right-3 top-3.5">
          <span aria-hidden="true" className="block size-2.5 rounded-full bg-amber-400 ring-2 ring-white/70" />
          <span className="sr-only">{vacantes} {vacantes === 1 ? "curso sin docente" : "cursos sin docente"}</span>
        </span>
      )}
    </Link>
  );
}

export default async function PaginaMaterias({ searchParams }) {
  await exigirUsuario("institucion");
  const [{ ok, datos }, parametros] = await Promise.all([pedirApi("/institucion/materias"), searchParams]);
  const materias = ok ? datos.materias ?? [] : [];
  const aulas = ok ? datos.aulas ?? [] : [];
  const sugerencias = ok ? datos.sugerencias ?? [] : [];

  // Filtro por curso (?curso=<id>). Si el id no es de un curso de la
  // institución (link viejo, curso borrado), se muestran todas.
  const cursoElegido = aulas.find((a) => String(a.id) === String(parametros?.curso ?? "")) ?? null;
  const visibles = cursoElegido
    ? materias.filter((m) => m.cursos.some((c) => c.aulaId === cursoElegido.id))
    : materias;

  // Materia elegida (?materia=<id>). Si no viene, o no está entre las visibles
  // (cambió el filtro, se quitó), se abre la primera.
  const elegida = visibles.find((m) => String(m.id) === String(parametros?.materia ?? "")) ?? visibles[0] ?? null;
  const rutaDeMateria = (id) => `/institucion/materias?${cursoElegido ? `curso=${cursoElegido.id}&` : ""}materia=${id}`;
  // Con el filtro de curso, cada bloque cuenta solo ese curso.
  const cursosContados = (m) => (cursoElegido ? m.cursos.filter((c) => c.aulaId === cursoElegido.id) : m.cursos);

  const enCursos = materias.reduce((total, m) => total + m.cursos.length, 0);
  const sinDocente = materias.reduce((total, m) => total + m.cursos.filter((c) => !c.docente).length, 0);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
      <header>
        <h1 className="text-2xl font-semibold text-zinc-900">Materias</h1>
        <p className="text-sm text-zinc-500">
          Las materias de la institución, los cursos donde se dicta cada una y el docente a cargo.
        </p>
      </header>

      {!ok && <Alerta>{datos.error ?? "No se pudieron cargar las materias."}</Alerta>}

      {/* 1. Resumen */}
      <dl className="grid grid-cols-3 gap-3">
        <Dato valor={materias.length} etiqueta={materias.length === 1 ? "Materia" : "Materias"} />
        <Dato valor={enCursos} etiqueta={enCursos === 1 ? "Aula (materia en un curso)" : "Aulas (materias en cursos)"} />
        <Dato valor={sinDocente} etiqueta="Sin docente" alerta={sinDocente > 0} />
      </dl>

      {/* 2. Nueva materia. Arranca abierto solo si todavía no hay ninguna. */}
      <details open={ok && materias.length === 0} className="group min-w-0 rounded-xl border border-zinc-200 bg-white shadow-sm">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-5 py-4 hover:bg-zinc-50 [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 flex-col">
            <span className="font-semibold text-zinc-900">+ Nueva materia</span>
            <span className="text-sm text-zinc-500">Del catálogo sugerido o una propia de la institución</span>
          </span>
          <span aria-hidden="true" className="text-zinc-400 transition-transform group-open:rotate-180">▾</span>
        </summary>
        <div className="border-t border-zinc-100 px-5 py-5">
          <FormularioNuevaMateria sugerencias={sugerencias} />
        </div>
      </details>

      {/* 3. Filtro por curso */}
      {aulas.length > 0 && materias.length > 0 && (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <SelectorCurso
            ruta="/institucion/materias"
            etiqueta="Filtrar por curso"
            textoTodos={`Todas las materias (${materias.length})`}
            grupos={gruposDeCursos(aulas)}
            elegido={cursoElegido ? String(cursoElegido.id) : ""}
          />
          {cursoElegido && (
            <Link href={`/institucion/cursos?curso=${cursoElegido.id}`} className="text-sm font-medium text-sky-700 hover:underline">
              Ver la ficha de {cursoElegido.nombre} →
            </Link>
          )}
        </div>
      )}

      {/* 4. Las materias en bloques y, debajo, los datos de la elegida */}
      <section aria-labelledby="titulo-materias" className="flex min-w-0 flex-col gap-5">
        {!ok ? null : materias.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-300 p-10 text-center text-sm text-zinc-500">
            Todavía no hay materias. Agregá la primera con &quot;Nueva materia&quot;.
          </p>
        ) : visibles.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-300 p-10 text-center text-sm text-zinc-500">
            {cursoElegido.nombre} todavía no tiene materias. Elegí &quot;Todas las materias&quot; y sumale las que se dictan ahí.
          </p>
        ) : (
          <>
            <div>
              <h2 id="titulo-materias" className="text-lg font-semibold text-zinc-900">Elegí la materia</h2>
              <p className="text-sm text-zinc-500">
                {cursoElegido
                  ? `${visibles.length} ${visibles.length === 1 ? "materia" : "materias"} en ${cursoElegido.nombre}`
                  : `${visibles.length} ${visibles.length === 1 ? "materia" : "materias"} de la institución`}
              </p>
            </div>

            <nav aria-label="Materias" className="grid grid-cols-2 gap-3 @lg:grid-cols-3 @3xl:grid-cols-4 @5xl:grid-cols-5">
              {visibles.map((m) => (
                <BloqueDeMateria key={m.id} materia={m} cursos={cursosContados(m)} href={rutaDeMateria(m.id)} activo={m.id === elegida.id} />
              ))}
            </nav>

            {/* key: al cambiar de materia los formularios de la tarjeta arrancan limpios */}
            <TarjetaMateria key={elegida.id} materia={elegida} aulas={aulas} soloAula={cursoElegido?.id ?? null} />
          </>
        )}
      </section>
    </main>
  );
}
