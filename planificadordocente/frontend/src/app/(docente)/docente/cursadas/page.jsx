/**
 * PÁGINA /docente/cursadas — sección "Mis aulas"
 * -----------------------------------------------------------------------------
 * Tres pestañas (?vista=), como los separadores de una agenda:
 *
 *   Mis aulas (por defecto)
 *     1. Las invitaciones de instituciones que esperan su respuesta.
 *     2. Sus aulas (una materia en un curso), AGRUPADAS POR INSTITUCIÓN (con un
 *        desplegable para ver solo una: ?institucion=<clave>). Cada
 *        institución es una "carpeta" con su color y su número en el lomo
 *        (lib/instituciones.js), su nombre, nivel, domicilio y un resumen
 *        (aulas, cursos y horas por semana); adentro, una tarjeta por aula,
 *        con el mismo color, que abre la planificación, alumnos, etc.
 *
 *   Explorar instituciones (?vista=explorar) — lo que antes era "Nueva aula"
 *     Todas las instituciones, con filtros por nombre, nivel y "solo con
 *     materias sin docente". En cada materia: postularse, anotarse a futuro u
 *     ofrecerse como suplente. Ver ExplorarInstituciones.
 *
 *   Mis postulaciones (?vista=postulaciones)
 *     Sus pedidos y ofrecimientos, con su estado. Ver ListaPostulaciones.
 *
 * Los pedidos se piden siempre (para el número de la pestaña); el resto, solo
 * lo que necesita la pestaña abierta.
 */

import Link from "next/link";
import { exigirUsuario } from "@/lib/sesion";
import { pedirApi } from "@/lib/api";
import Alerta from "@/components/ui/Alerta";
import ResumenCursada from "@/components/docente/ResumenCursada";
import BotonesPropuesta from "@/components/docente/BotonesPropuesta";
import FiltroInstitucion from "@/components/docente/FiltroInstitucion";
import PestanasMisAulas from "@/components/docente/PestanasMisAulas";
import ExplorarInstituciones from "@/components/docente/ExplorarInstituciones";
import ListaPostulaciones from "@/components/docente/ListaPostulaciones";
import { hrefExplorar } from "@/components/docente/enlacesExplorar";
import { NOMBRE_NIVEL } from "@/components/institucion/textos";
import { colorDeInstitucion, marcaDeInstitucion } from "@/lib/instituciones";

export const metadata = {
  title: "Mis aulas | Mi Agenda Docente",
};

const VISTAS = ["aulas", "explorar", "postulaciones"];
const NIVELES = Object.keys(NOMBRE_NIVEL);

/** "08:00" → 480 (minutos desde la medianoche). */
const aMinutos = (hora) => {
  const [horas, minutos] = String(hora).split(":").map(Number);
  return horas * 60 + minutos;
};

/** 150 minutos → "2 h 30 min" · 120 → "2 h" · 40 → "40 min" */
function duracion(minutos) {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  return [horas ? `${horas} h` : null, resto ? `${resto} min` : null].filter(Boolean).join(" ") || "0 h";
}

/**
 * Agrupa las aulas por institución. Devuelve una lista ordenada por nombre:
 *   [{ clave, nombre, nivel, direccion, aulas: [...], cursos: n, minutosSemanales: n }]
 * Adentro, las aulas van por año lectivo (el más nuevo primero), curso y materia.
 * La clave es el id de la institución; si la API todavía no lo manda (backend
 * sin reiniciar), se agrupa por nombre.
 */
function agruparPorInstitucion(cursadas) {
  const grupos = new Map();
  for (const c of cursadas) {
    const clave = String(c.institucionId ?? c.institucion);
    if (!grupos.has(clave)) {
      grupos.set(clave, {
        clave,
        nombre: c.institucion,
        nivel: c.institucionNivel ?? null,
        direccion: c.institucionDireccion ?? null,
        aulas: [],
      });
    }
    grupos.get(clave).aulas.push(c);
  }

  const comparar = (a, b) => String(a).localeCompare(String(b), "es", { numeric: true, sensitivity: "base" });
  return [...grupos.values()]
    .map((g) => ({
      ...g,
      aulas: g.aulas.sort((a, b) => b.anioLectivo - a.anioLectivo || comparar(a.aula, b.aula) || comparar(a.materia, b.materia)),
      cursos: new Set(g.aulas.map((a) => `${a.anioLectivo}|${a.aula}|${a.turno}`)).size,
      minutosSemanales: g.aulas
        .flatMap((a) => a.horarios)
        .reduce((total, h) => total + Math.max(0, aMinutos(h.horaFin) - aMinutos(h.horaInicio)), 0),
    }))
    .sort((a, b) => comparar(a.nombre, b.nombre));
}

/** Lo que llega en la dirección lo escribe cualquiera: se limpia antes de usarlo. */
function leerFiltrosExplorar(parametros) {
  const buscar = String(parametros?.buscar ?? "").trim().slice(0, 100);
  const nivel = NIVELES.includes(parametros?.nivel) ? parametros.nivel : "";
  const libres = parametros?.libres === "1";
  const ver = /^[1-9]\d*$/.test(String(parametros?.ver ?? "")) ? String(parametros.ver) : "";
  return { buscar, nivel, libres, ver };
}

// ---------------------------------------------------------------------------
// Pestaña "Mis aulas"
// ---------------------------------------------------------------------------

function VistaAulas({ materias, propuestas, parametros }) {
  const cursadas = materias.ok ? materias.datos.cursadas : [];
  const grupos = agruparPorInstitucion(cursadas);
  // Filtro del desplegable (?institucion=clave). Si la clave no es de una
  // institución suya (link viejo o tocado a mano), se muestran todas.
  const elegida = grupos.some((g) => g.clave === parametros?.institucion) ? parametros.institucion : "";
  const visibles = elegida ? grupos.filter((g) => g.clave === elegida) : grupos;

  return (
    <>
      {propuestas.length > 0 && (
        <section aria-labelledby="titulo-invitaciones" className="flex flex-col gap-3">
          <h2 id="titulo-invitaciones" className="text-lg font-semibold text-tinta">
            Te invitaron a dictar <span className="font-normal text-zinc-500">({propuestas.length})</span>
          </h2>
          <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @4xl:grid-cols-3">
            {/* ResumenCursada acepta children: abajo van los botones */}
            {propuestas.map((p) => (
              <ResumenCursada key={p.id} cursada={p}>
                <div className="border-t border-renglon pt-3">
                  <BotonesPropuesta id={p.id} materia={p.materia} />
                </div>
              </ResumenCursada>
            ))}
          </div>
        </section>
      )}

      {!materias.ok && <Alerta>{materias.datos.error ?? "No se pudieron cargar tus materias."}</Alerta>}

      {/* Con varias instituciones: desplegable para ver las aulas de una sola */}
      {grupos.length > 1 && (
        <FiltroInstitucion
          opciones={grupos.map((g) => ({ clave: g.clave, nombre: g.nombre, aulas: g.aulas.length }))}
          elegida={elegida}
          total={cursadas.length}
        />
      )}

      <section aria-labelledby="titulo-materias" className="flex flex-col gap-6">
        <h2 id="titulo-materias" className="sr-only">Aulas a mi cargo, por institución</h2>
        {materias.ok && cursadas.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#c5d2dd] bg-white p-8 text-sm text-zinc-600">
            <p className="font-medium text-tinta">Todavía no tenés aulas a tu cargo.</p>
            <p className="mt-1">
              En{" "}
              <Link href={hrefExplorar()} className="font-medium text-celeste hover:underline">Explorar instituciones</Link>{" "}
              buscá la escuela y pedí una materia. También podés abrir el link que te pase la institución, o esperar
              a que te invite. Cuando te acepten, la vas a ver acá con sus horarios.
            </p>
          </div>
        ) : (
          visibles.map((g) => {
            const color = colorDeInstitucion(g.clave);
            const marca = marcaDeInstitucion(g.nombre);
            return (
              // Cada institución es una "carpeta": el lomo de color con su número a la
              // izquierda y el encabezado teñido con el mismo color. --inst y
              // --inst-suave las usan las clases de abajo y las tarjetas.
              <section key={g.clave} id={`institucion-${g.clave}`} aria-labelledby={`titulo-institucion-${g.clave}`}
                style={{ "--inst": color.solido, "--inst-suave": color.suave }}
                className="flex scroll-mt-6 overflow-hidden rounded-xl border border-renglon bg-white">
                {/* Lomo: decorativo (el nombre ya identifica a la escuela) */}
                <div aria-hidden="true" className="flex w-14 shrink-0 justify-center bg-[color:var(--inst)] pt-5 sm:w-20">
                  <span className={`font-semibold leading-none tracking-tight text-white tabular-nums ${
                    marca.length > 3 ? "text-lg sm:text-2xl" : "text-2xl sm:text-3xl"
                  }`}>
                    {marca}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-renglon bg-[color:var(--inst-suave)] px-5 py-4">
                    <div className="min-w-0">
                      <h3 id={`titulo-institucion-${g.clave}`} className="break-words text-lg font-semibold text-tinta sm:text-xl">
                        {g.nombre}
                      </h3>
                      <p className="text-sm text-zinc-600">
                        {[g.nivel && NOMBRE_NIVEL[g.nivel], g.direccion].filter(Boolean).join(", ")}
                      </p>
                    </div>
                    <dl className="flex gap-6 text-sm">
                      <div>
                        <dt className="text-zinc-600">Aulas</dt>
                        <dd className="text-base font-semibold tabular-nums text-[color:var(--inst)]">{g.aulas.length}</dd>
                      </div>
                      <div>
                        <dt className="text-zinc-600">Cursos</dt>
                        <dd className="text-base font-semibold tabular-nums text-[color:var(--inst)]">{g.cursos}</dd>
                      </div>
                      {g.minutosSemanales > 0 && (
                        <div>
                          <dt className="text-zinc-600">Por semana</dt>
                          <dd className="text-base font-semibold tabular-nums text-[color:var(--inst)]">{duracion(g.minutosSemanales)}</dd>
                        </div>
                      )}
                    </dl>
                  </header>
                  <div className="grid grid-cols-1 gap-4 p-4 @2xl:grid-cols-2 @4xl:grid-cols-3">
                    {g.aulas.map((c) => (
                      <ResumenCursada key={c.cursadaId} cursada={c} sinInstitucion color={color}
                        hrefDetalle={`/docente/cursadas/${c.cursadaId}`} />
                    ))}
                  </div>
                </div>
              </section>
            );
          })
        )}
      </section>
    </>
  );
}

// ---------------------------------------------------------------------------

export default async function PaginaCursadas({ searchParams }) {
  await exigirUsuario("profesor");
  const parametros = (await searchParams) ?? {};
  const vista = VISTAS.includes(parametros.vista) ? parametros.vista : "aulas";
  const filtros = leerFiltrosExplorar(parametros);

  // Promise.all: los pedidos salen a la vez. Los que no hacen falta en esta
  // pestaña quedan en null y Promise.all los devuelve tal cual.
  const consultaInstituciones = new URLSearchParams();
  if (filtros.buscar.length >= 2) consultaInstituciones.set("buscar", filtros.buscar);
  if (filtros.nivel) consultaInstituciones.set("nivel", filtros.nivel);
  if (filtros.libres) consultaInstituciones.set("libres", "1");
  const explorar = vista === "explorar";

  const [materias, pedidos, invitaciones, busqueda, detalle] = await Promise.all([
    pedirApi("/docente/cursadas"),
    pedirApi("/docente/solicitudes"),
    vista === "aulas" ? pedirApi("/docente/propuestas") : null,
    explorar ? pedirApi(`/docente/instituciones${consultaInstituciones.size ? `?${consultaInstituciones}` : ""}`) : null,
    explorar && filtros.ver ? pedirApi(`/docente/instituciones/${filtros.ver}/cursos`) : null,
  ]);

  const cursadas = materias.ok ? materias.datos.cursadas : [];
  const postulaciones = pedidos.ok ? pedidos.datos.solicitudes : [];
  const propuestas = invitaciones?.ok ? invitaciones.datos.propuestas : [];
  const esperando = postulaciones.filter((p) => p.estado === "pendiente").length;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
      <header>
        <h1 className="text-2xl font-semibold text-tinta">Mis aulas</h1>
        <p className="text-sm text-zinc-500">
          Las materias que das, las instituciones donde podés postularte y tus pedidos.
        </p>
      </header>

      <PestanasMisAulas elegida={vista} cantidades={{ aulas: cursadas.length, postulaciones: esperando }}>
        {vista === "aulas" && <VistaAulas materias={materias} propuestas={propuestas} parametros={parametros} />}

        {explorar && <ExplorarInstituciones busqueda={busqueda} detalle={detalle} filtros={filtros} />}

        {vista === "postulaciones" &&
          (pedidos.ok ? (
            <ListaPostulaciones postulaciones={postulaciones} />
          ) : (
            <Alerta>{pedidos.datos.error ?? "No se pudieron cargar tus postulaciones."}</Alerta>
          ))}
      </PestanasMisAulas>
    </main>
  );
}
