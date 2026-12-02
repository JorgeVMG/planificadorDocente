/**
 * PÁGINA /institucion/cursos — CURSOS de la institución (requisito "Crear aula")
 * Terminología: en pantalla "Curso" (3° B); en la base y en la API, "aula".
 * -----------------------------------------------------------------------------
 * La pantalla se lee de arriba hacia abajo:
 *   1. Resumen: cuántos cursos y materias hay, y cuántas siguen sin docente.
 *   2. "Nuevo curso": panel plegable (<details>), no ocupa lugar hasta que se
 *      necesita.
 *   3. Sin curso elegido: los cursos en BLOQUES por año de estudio. Del nombre
 *      "3° B" se saca el año (3°) y la división (B): arriba va un bloque por
 *      año (1°, 2°, 3°...) y, al elegir uno, abajo aparecen sus divisiones.
 *      Cada división abre la ficha del curso. Lo elegido vive en la dirección:
 *        ?lectivo=2026  el año lectivo (si hay más de uno; por defecto, el último)
 *        ?grado=3       el bloque abierto (por defecto, el primero)
 *   4. Con un curso elegido (?curso=<id>): su FICHA completa (FichaCurso:
 *      datos, docentes a cargo, horario semanal y alumnos) y un desplegable
 *      para saltar a otro curso sin volver al listado.
 *
 * Las materias (alta, cambio de nombre, sumarlas a un curso, docentes y
 * horarios) se administran en la sección Materias (/institucion/materias).
 * La barra de navegación y "Cerrar sesión" vienen del layout del grupo.
 */

import Link from "next/link";
import { exigirUsuario } from "@/lib/sesion";
import { pedirApi } from "@/lib/api";
import Alerta from "@/components/ui/Alerta";
import FormularioAula from "@/components/institucion/FormularioAula";
import SelectorCurso from "@/components/institucion/SelectorCurso";
import FichaCurso from "@/components/institucion/FichaCurso";
import { NOMBRE_TURNO, NOMBRE_NIVEL } from "@/components/institucion/textos";

export const metadata = {
  title: "Cursos | Mi Agenda Docente",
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

/**
 * Panel plegable. <details>/<summary> es HTML puro: se abre y se cierra sin
 * JavaScript ni estado de React. La flechita gira con group-open.
 */
function Panel({ titulo, detalle, abierto = false, idTitulo, children }) {
  return (
    <details open={abierto} className="group min-w-0 rounded-xl border border-zinc-200 bg-white shadow-sm">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-5 py-4 hover:bg-zinc-50 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-col">
          <span id={idTitulo} className="font-semibold text-zinc-900">{titulo}</span>
          <span className="text-sm text-zinc-500">{detalle}</span>
        </span>
        <span aria-hidden="true" className="text-zinc-400 transition-transform group-open:rotate-180">▾</span>
      </summary>
      <div className="border-t border-zinc-100 px-5 py-5">{children}</div>
    </details>
  );
}

/** "1° A · Turno mañana" */
const etiquetaDeCurso = (aula) => [aula.nombre, aula.turno ? `Turno ${NOMBRE_TURNO[aula.turno]?.toLowerCase()}` : null].filter(Boolean).join(" · ");

/**
 * Los cursos agrupados por año lectivo (el más nuevo primero). Adentro, por
 * nombre con orden "humano" (2° A antes que 10° A) y después por turno.
 *   [{ anio, cursos: [aula, ...] }]
 */
function agruparPorAnio(aulas) {
  const comparar = (a, b) => String(a).localeCompare(String(b), "es", { numeric: true, sensitivity: "base" });
  const grupos = new Map();
  for (const aula of aulas) {
    if (!grupos.has(aula.anioLectivo)) grupos.set(aula.anioLectivo, []);
    grupos.get(aula.anioLectivo).push(aula);
  }
  return [...grupos.entries()]
    .sort(([a], [b]) => b - a)
    .map(([anio, cursos]) => ({ anio, cursos: cursos.sort((a, b) => comparar(a.nombre, b.nombre) || comparar(a.turno ?? "", b.turno ?? "")) }));
}

const RUTA = "/institucion/cursos";

/**
 * "3° B" → { grado: 3, division: "B" }. Acepta las formas usuales de escribir
 * un curso: "3°B", "3º B", "3ro B", "3er año B", "3 B", "3° grado A".
 * Si el nombre no empieza con un número ("Sala verde", "Ingreso"), grado es
 * null y el curso va al bloque "Otros".
 */
function partesDelCurso(nombre) {
  const partes = String(nombre).trim().match(/^(\d{1,2})\s*(?:°|º|ro|do|to|mo|vo|no|er)?\.?\s*(?:años?|grados?)?\s*(.*)$/i);
  if (!partes) return { grado: null, division: String(nombre).trim() };
  return { grado: Number(partes[1]), division: partes[2].replace(/^(división|division|div\.?)\s*/i, "").trim() };
}

/** En primaria los cursos son "grados"; en el resto de los niveles, "años". */
const unidadDeGrado = (nivel) => (nivel === "primario" ? "grado" : "año");

/**
 * Los cursos de un año lectivo, en bloques por año de estudio (1°, 2°, ...; al
 * final "Otros"). Adentro, las divisiones en orden (A, B, C) y después por turno.
 *   [{ clave: "3", grado: 3, unidad: "año", cursos: [{ aula, division }], alumnos, vacantes }]
 */
function bloquesPorGrado(cursos, nivelInstitucion) {
  const comparar = (a, b) => String(a).localeCompare(String(b), "es", { numeric: true, sensitivity: "base" });
  const bloques = new Map();
  for (const aula of cursos) {
    const { grado, division } = partesDelCurso(aula.nombre);
    const clave = grado === null ? "otros" : String(grado);
    if (!bloques.has(clave)) {
      bloques.set(clave, { clave, grado, unidad: unidadDeGrado(aula.nivel ?? nivelInstitucion), cursos: [], alumnos: 0, vacantes: 0 });
    }
    const bloque = bloques.get(clave);
    bloque.cursos.push({ aula, division });
    bloque.alumnos += aula.alumnos ?? 0;
    bloque.vacantes += aula.materias.filter((m) => !m.docente).length;
  }
  return [...bloques.values()]
    .map((b) => ({ ...b, cursos: b.cursos.sort((x, y) => comparar(x.division, y.division) || comparar(x.aula.turno ?? "", y.aula.turno ?? "")) }))
    .sort((a, b) => (a.grado ?? Infinity) - (b.grado ?? Infinity)); // "Otros" al final
}

/** La dirección del listado con un año lectivo y un bloque elegidos. */
const rutaDeBloque = (lectivo, grado) => `${RUTA}?lectivo=${lectivo}&grado=${grado}`;

/**
 * Bloque de un año de estudio ("1° año"). Es un link: al tocarlo se abre y
 * muestra sus divisiones abajo. El elegido va en tinta, como la pestaña activa
 * del menú. El punto ámbar avisa que le faltan docentes.
 */
function BloqueDeGrado({ bloque, lectivo, activo }) {
  const divisiones = bloque.cursos.length;
  return (
    <Link href={rutaDeBloque(lectivo, bloque.clave)} scroll={false} aria-current={activo ? "true" : undefined}
      className={`relative flex min-h-28 flex-col justify-between rounded-xl border px-4 py-3 transition-colors ${
        activo
          ? "border-tinta bg-tinta text-white shadow-md"
          : "border-renglon bg-white text-tinta hover:border-sky-500 hover:bg-sky-50"
      }`}>
      <span className="flex items-baseline gap-1.5">
        <span className="text-4xl font-semibold leading-none tabular-nums">{bloque.grado === null ? "Otros" : `${bloque.grado}°`}</span>
        {bloque.grado !== null && <span className="text-sm font-medium">{bloque.unidad}</span>}
      </span>
      <span className={`text-sm ${activo ? "text-sky-100" : "text-zinc-600"}`}>
        {divisiones} {bloque.grado === null ? (divisiones === 1 ? "curso" : "cursos") : divisiones === 1 ? "división" : "divisiones"}
        <span className="block">{bloque.alumnos} {bloque.alumnos === 1 ? "alumno" : "alumnos"}</span>
      </span>
      {bloque.vacantes > 0 && (
        <span className="absolute right-3 top-3 flex items-center gap-1.5 text-xs font-medium">
          <span aria-hidden="true" className="size-2.5 rounded-full bg-amber-400 ring-2 ring-white/70" />
          <span className="sr-only">{bloque.vacantes} {bloque.vacantes === 1 ? "materia sin docente" : "materias sin docente"}</span>
        </span>
      )}
    </Link>
  );
}

/**
 * Tarjeta de una división dentro del bloque abierto: la letra grande para
 * ubicarla de un vistazo y los datos del curso al lado. Toda la tarjeta abre
 * la ficha del curso.
 */
function TarjetaDivision({ aula, division }) {
  const vacantes = aula.materias.filter((m) => !m.docente).length;
  const materias = aula.materias.length;
  // La letra de la división ("A"); si es larga ("Bilingüe"), su inicial; si no tiene, un guion.
  const sigla = division ? (division.length <= 3 ? division.toUpperCase() : division[0].toUpperCase()) : "–";

  return (
    <Link href={`${RUTA}?curso=${aula.id}`} scroll={false}
      className="group flex items-stretch gap-4 rounded-xl border border-renglon bg-white p-4 transition-colors hover:border-sky-500 hover:bg-sky-50">
      <span aria-hidden="true"
        className="flex w-16 shrink-0 items-center justify-center rounded-lg bg-hoja text-3xl font-semibold text-tinta group-hover:bg-white">
        {sigla}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="break-words text-lg font-semibold leading-tight text-zinc-900">{aula.nombre}</span>
        <span className="text-sm text-zinc-600">
          {aula.turno ? `Turno ${NOMBRE_TURNO[aula.turno]?.toLowerCase()}` : "Sin turno"}
          {aula.nivel ? `, ${(NOMBRE_NIVEL[aula.nivel] ?? aula.nivel).toLowerCase()}` : ""}
        </span>
        <span className="text-sm text-zinc-600">
          {aula.alumnos ?? 0} {aula.alumnos === 1 ? "alumno" : "alumnos"}, {materias} {materias === 1 ? "materia" : "materias"}
        </span>
        <span className="mt-auto pt-1">
          {materias === 0 ? (
            <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-600">Sin materias</span>
          ) : vacantes === 0 ? (
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 ring-1 ring-inset ring-emerald-200">
              Todas con docente
            </span>
          ) : (
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-200">
              {vacantes} sin docente
            </span>
          )}
        </span>
      </span>
    </Link>
  );
}

export default async function PaginaInstitucion({ searchParams }) {
  // El layout ya lo verifica, pero la página lo repite: es la verificación que
  // cuenta (ver la explicación en LayoutPanel).
  await exigirUsuario("institucion");
  const { ok, datos } = await pedirApi("/institucion/aulas");
  const aulas = ok ? datos.aulas : [];
  const nivelInstitucion = ok ? datos.nivelInstitucion : null;

  // Curso elegido en el selector (?curso=<id>). Si el id no es de un curso de
  // la institución (link viejo, curso borrado), se muestra el listado.
  const parametros = await searchParams;
  const elegido = aulas.find((a) => String(a.id) === String(parametros?.curso ?? "")) ?? null;
  const porAnio = agruparPorAnio(aulas);

  // Listado en bloques: el año lectivo abierto (?lectivo=, por defecto el más
  // nuevo) y, adentro, el año de estudio abierto (?grado=, por defecto el primero).
  const lectivoAbierto = porAnio.find((g) => String(g.anio) === String(parametros?.lectivo ?? "")) ?? porAnio[0] ?? null;
  const bloques = lectivoAbierto ? bloquesPorGrado(lectivoAbierto.cursos, nivelInstitucion) : [];
  const bloqueAbierto = bloques.find((b) => b.clave === String(parametros?.grado ?? "")) ?? bloques[0] ?? null;
  // Para volver de la ficha de un curso al bloque de donde salió.
  const origen = elegido
    ? rutaDeBloque(elegido.anioLectivo, partesDelCurso(elegido.nombre).grado ?? "otros")
    : RUTA;
  let alumnos = null;
  if (elegido) {
    const respuesta = await pedirApi(`/institucion/aulas/${elegido.id}/alumnos`);
    alumnos = respuesta.ok
      ? { ok: true, lista: respuesta.datos.alumnos ?? [] }
      : { ok: false, lista: [], error: respuesta.datos?.error };
  }

  // Año lectivo sugerido: el actual en hora argentina.
  const anioActual = Number(
    new Intl.DateTimeFormat("es-AR", { year: "numeric", timeZone: "America/Argentina/Buenos_Aires" }).format(new Date())
  );

  const totalMaterias = aulas.reduce((total, a) => total + a.materias.length, 0);
  const sinDocente = aulas.reduce((total, a) => total + a.materias.filter((m) => !m.docente).length, 0);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
      <header>
        <h1 className="text-2xl font-semibold text-zinc-900">Cursos</h1>
        <p className="text-sm text-zinc-500">
          Los cursos de la institución, las materias de cada uno y el docente a cargo.
        </p>
      </header>

      {!ok && <Alerta>{datos.error ?? "No se pudieron cargar los cursos."}</Alerta>}

      {/* 1. Resumen */}
      <dl className="grid grid-cols-3 gap-3">
        <Dato valor={aulas.length} etiqueta={aulas.length === 1 ? "Curso" : "Cursos"} />
        <Dato valor={totalMaterias} etiqueta={totalMaterias === 1 ? "Materia" : "Materias"} />
        <Dato valor={sinDocente} etiqueta="Sin docente" alerta={sinDocente > 0} />
      </dl>

      {/* 2. "Nuevo curso" arranca abierto solo si todavía no hay ninguno. */}
      <Panel titulo="+ Nuevo curso" detalle="Año y división, turno y nivel" abierto={aulas.length === 0}>
        <FormularioAula anioActual={anioActual} nivelInstitucion={nivelInstitucion} />
      </Panel>

      {elegido ? (
        /* 4. La ficha del curso elegido */
        <section aria-label={`Curso ${elegido.nombre}`} className="flex min-w-0 flex-col gap-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <Link href={origen} scroll={false} className="text-sm font-medium text-sky-700 hover:underline">
              Volver a los cursos
            </Link>
            <SelectorCurso
              etiqueta="Cambiar de curso"
              grupos={porAnio.map((g) => ({ anio: g.anio, cursos: g.cursos.map((a) => ({ id: String(a.id), etiqueta: etiquetaDeCurso(a) })) }))}
              elegido={String(elegido.id)}
            />
          </div>
          <FichaCurso aula={elegido} alumnos={alumnos} />
        </section>
      ) : aulas.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-300 p-10 text-center text-sm text-zinc-500">
          Todavía no hay cursos. Creá el primero con &quot;Nuevo curso&quot;.
        </p>
      ) : (
        /* 3. Los cursos en bloques por año de estudio */
        <section aria-labelledby="titulo-aulas" className="flex min-w-0 flex-col gap-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="titulo-aulas" className="text-lg font-semibold text-zinc-900">Elegí el año y la división</h2>
              <p className="text-sm text-zinc-500">
                Año lectivo {lectivoAbierto.anio}: {lectivoAbierto.cursos.length} {lectivoAbierto.cursos.length === 1 ? "curso" : "cursos"}
              </p>
            </div>
            {/* Con más de un año lectivo: un botón por cada uno */}
            {porAnio.length > 1 && (
              <nav aria-label="Año lectivo" className="flex flex-wrap gap-1 rounded-lg border border-renglon bg-white p-1 text-sm">
                {porAnio.map((g) => {
                  const activo = g.anio === lectivoAbierto.anio;
                  return (
                    <Link key={g.anio} href={`${RUTA}?lectivo=${g.anio}`} scroll={false} aria-current={activo ? "true" : undefined}
                      className={`rounded-md px-3 py-1.5 font-medium tabular-nums ${activo ? "bg-tinta text-white" : "text-zinc-700 hover:bg-hoja"}`}>
                      {g.anio}
                    </Link>
                  );
                })}
              </nav>
            )}
          </div>

          {/* Un bloque por año de estudio */}
          <nav aria-label="Años de estudio" className="grid grid-cols-2 gap-3 @lg:grid-cols-3 @3xl:grid-cols-5 @5xl:grid-cols-6">
            {bloques.map((b) => (
              <BloqueDeGrado key={b.clave} bloque={b} lectivo={lectivoAbierto.anio} activo={b.clave === bloqueAbierto.clave} />
            ))}
          </nav>

          {/* Las divisiones del bloque abierto */}
          <section aria-labelledby="titulo-divisiones" className="rounded-xl border border-renglon bg-hoja p-4 @lg:p-5">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h3 id="titulo-divisiones" className="text-xl font-semibold text-tinta">
                {bloqueAbierto.grado === null ? "Otros cursos" : `${bloqueAbierto.grado}° ${bloqueAbierto.unidad}`}
              </h3>
              <p className="text-sm text-zinc-600">
                {bloqueAbierto.vacantes > 0
                  ? `${bloqueAbierto.vacantes} ${bloqueAbierto.vacantes === 1 ? "materia sin docente" : "materias sin docente"}`
                  : "Tocá una división para ver su ficha"}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 @2xl:grid-cols-2 @5xl:grid-cols-3">
              {bloqueAbierto.cursos.map(({ aula, division }) => (
                <TarjetaDivision key={aula.id} aula={aula} division={division} />
              ))}
            </div>
          </section>
        </section>
      )}
    </main>
  );
}
