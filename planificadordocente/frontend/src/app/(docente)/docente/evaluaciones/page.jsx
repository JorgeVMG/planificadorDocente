/**
 * PÁGINA /docente/evaluaciones — sección "Exámenes y TP"
 * -----------------------------------------------------------------------------
 * Todos los exámenes y trabajos prácticos del docente, de todas sus materias,
 * en un solo lugar, con el ASISTENTE DE IA:
 *   - Chat (/docente/evaluaciones/asistente): pedirle exámenes y TP nuevos,
 *     controlarlos ejercicio por ejercicio, guardarlos y bajar el PDF.
 *   - Revisar con IA: busca errores, consignas confusas, datos viejos y
 *     problemas de formato, y propone una versión corregida (ModalRevision).
 *   - Variar con IA: genera versiones equivalentes (ModalVariantes).
 * En los dos casos la IA propone y el docente decide: nada se guarda solo.
 *
 * Se agrupan por fecha: próximos, sin fecha y el historial (los que ya se
 * tomaron, que el asistente usa para no repetir ejercicios). Cada uno se puede
 * bajar en PDF. Los filtros
 * (materia y tipo) van en la URL (?materia=11&tipo=examen): son links, sin
 * estado en el navegador, y se pueden compartir o guardar.
 */

import Link from "next/link";
import { exigirUsuario } from "@/lib/sesion";
import { pedirApi } from "@/lib/api";
import Alerta from "@/components/ui/Alerta";
import FormularioActividad from "@/components/docente/FormularioActividad";
import TarjetaEvaluacion from "@/components/docente/TarjetaEvaluacion";
import { hoyArgentina } from "@/lib/formatos";

export const metadata = {
  title: "Exámenes y TP | Mi Agenda Docente",
};

const FILTROS_TIPO = [
  { valor: "", etiqueta: "Todos" },
  { valor: "examen", etiqueta: "Exámenes" },
  { valor: "trabajo_practico", etiqueta: "Trabajos prácticos" },
];

/** Arma el link de un filtro conservando el otro. */
function hrefFiltro({ materia, tipo }) {
  const parametros = new URLSearchParams();
  if (materia) parametros.set("materia", materia);
  if (tipo) parametros.set("tipo", tipo);
  const texto = parametros.toString();
  return `/docente/evaluaciones${texto ? `?${texto}` : ""}`;
}

function Chip({ href, activo, children }) {
  return (
    <Link href={href} aria-current={activo ? "page" : undefined}
      className={`rounded-full px-3 py-1 text-sm ${activo ? "bg-tinta font-medium text-white" : "bg-white text-zinc-700 ring-1 ring-renglon hover:ring-sky-400"}`}>
      {children}
    </Link>
  );
}

function Grupo({ id, titulo, evaluaciones, variantesDe, hoy, ia }) {
  if (evaluaciones.length === 0) return null;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="text-lg font-semibold text-zinc-900">
        {titulo} <span className="text-zinc-500">({evaluaciones.length})</span>
      </h2>
      {evaluaciones.map((e) => (
        <TarjetaEvaluacion key={e.id} evaluacion={e} variantes={variantesDe.get(e.id) ?? []} hoy={hoy} ia={ia} />
      ))}
    </section>
  );
}

export default async function PaginaEvaluaciones({ searchParams }) {
  await exigirUsuario("profesor");
  const parametros = await searchParams;
  const hoy = hoyArgentina();

  const [respuesta, materias, estadoIA] = await Promise.all([
    pedirApi("/docente/evaluaciones"),
    pedirApi("/docente/cursadas"),
    pedirApi("/docente/variantes/estado"),
  ]);
  const todas = respuesta.ok ? respuesta.datos.evaluaciones : [];
  const cursadas = materias.ok ? materias.datos.cursadas : [];
  const ia = estadoIA.ok ? { disponible: estadoIA.datos.disponible, proveedor: estadoIA.datos.proveedor } : { disponible: false, proveedor: "" };

  // Filtros de la URL: solo valores conocidos (un valor raro = sin filtro).
  const materiasConEvaluaciones = [...new Map(todas.map((e) => [String(e.cursadaId), e])).values()];
  const materia = materiasConEvaluaciones.some((e) => String(e.cursadaId) === parametros?.materia) ? parametros.materia : "";
  const tipo = FILTROS_TIPO.some((f) => f.valor && f.valor === parametros?.tipo) ? parametros.tipo : "";
  const filtradas = todas.filter((e) => (!materia || String(e.cursadaId) === materia) && (!tipo || e.tipo === tipo));

  // Las variantes van dentro de su original; si el original no está (no debería
  // pasar), la variante se muestra sola.
  const ids = new Set(filtradas.map((e) => e.id));
  const variantesDe = new Map();
  const principales = [];
  for (const e of filtradas) {
    if (e.actividad_referencia_id && ids.has(e.actividad_referencia_id)) {
      variantesDe.set(e.actividad_referencia_id, [...(variantesDe.get(e.actividad_referencia_id) ?? []), e]);
    } else {
      principales.push(e);
    }
  }
  const proximas = principales.filter((e) => e.fecha && e.fecha >= hoy).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const sinFecha = principales.filter((e) => !e.fecha);
  const pasadas = principales.filter((e) => e.fecha && e.fecha < hoy).sort((a, b) => b.fecha.localeCompare(a.fecha));

  const examenes = todas.filter((e) => e.tipo === "examen" && !e.actividad_referencia_id).length;
  const practicos = todas.filter((e) => e.tipo === "trabajo_practico" && !e.actividad_referencia_id).length;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-900">Exámenes y trabajos prácticos</h1>
          {todas.length > 0 && (
            <p className="text-sm text-zinc-500">
              {examenes} {examenes === 1 ? "examen" : "exámenes"} · {practicos}{" "}
              {practicos === 1 ? "trabajo práctico" : "trabajos prácticos"}
            </p>
          )}
        </div>
        {cursadas.length > 0 && (
          <FormularioActividad cursadas={cursadas} tipos={["examen", "trabajo_practico"]} textoBoton="+ Nuevo examen o TP" />
        )}
      </header>

      {/* El asistente de IA de la sección: qué hace y si está disponible. */}
      <section aria-labelledby="titulo-asistente"
        className="flex flex-col gap-3 rounded-xl border border-violet-200 bg-violet-50 px-5 py-4 @3xl:flex-row @3xl:items-center @3xl:justify-between">
        <div>
          <h2 id="titulo-asistente" className="font-semibold text-violet-950">Asistente de IA</h2>
          {ia.disponible ? (
            <p className="mt-1 text-sm text-violet-900">
              Pedile por chat un examen o TP nuevo: lo controlás ejercicio por ejercicio y bajás el PDF. Y en cada
              examen o TP: <strong className="font-semibold">Revisar con IA</strong> controla la consigna
              (errores, claridad, dificultad, datos desactualizados y formato) y te propone una versión corregida;{" "}
              <strong className="font-semibold">Variar con IA</strong> arma versiones equivalentes para otros cursos o
              filas. Nada se guarda sin que lo aceptes. Funciona con {ia.proveedor}.
            </p>
          ) : (
            <p className="mt-1 text-sm text-violet-900">
              No está configurado en el servidor: hay que cargar GEMINI_API_KEY en backend/.env (o usar
              IA_PROVEEDOR=&quot;simulado&quot; para probar). Mientras tanto podés ver y editar tus exámenes y TP.
            </p>
          )}
        </div>
        {cursadas.length > 0 && (
          <Link href={`/docente/evaluaciones/asistente${materia ? `?materia=${materia}` : ""}`}
            className="shrink-0 self-start rounded-md bg-violet-700 px-4 py-2 text-sm font-medium text-white hover:bg-violet-800 @3xl:self-center">
            Abrir el chat del asistente
          </Link>
        )}
      </section>

      {!respuesta.ok && <Alerta>{respuesta.datos.error ?? "No se pudieron cargar los exámenes y trabajos prácticos."}</Alerta>}

      {todas.length > 0 && (
        <nav aria-label="Filtros" className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <Chip href={hrefFiltro({ tipo })} activo={!materia}>Todas las materias</Chip>
            {materiasConEvaluaciones.map((e) => (
              <Chip key={e.cursadaId} href={hrefFiltro({ materia: String(e.cursadaId), tipo })} activo={materia === String(e.cursadaId)}>
                {e.materia} {e.aula}
              </Chip>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {FILTROS_TIPO.map((f) => (
              <Chip key={f.valor} href={hrefFiltro({ materia, tipo: f.valor })} activo={tipo === f.valor}>{f.etiqueta}</Chip>
            ))}
          </div>
        </nav>
      )}

      {respuesta.ok && todas.length === 0 && (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-sm text-zinc-600">
          <p className="font-medium text-zinc-900">Todavía no cargaste exámenes ni trabajos prácticos.</p>
          <p className="mt-1">
            {cursadas.length > 0
              ? "Creá el primero con “+ Nuevo examen o TP”, o desde la planificación de cada materia."
              : "Primero necesitás una materia: pedila en "}
            {cursadas.length === 0 && (
              <Link href="/docente/cursadas?vista=explorar" className="font-medium text-sky-700 hover:underline">Explorar instituciones</Link>
            )}
          </p>
        </div>
      )}

      {todas.length > 0 && filtradas.length === 0 && (
        <p className="rounded-xl border border-dashed border-zinc-300 bg-white p-4 text-sm text-zinc-600">
          No hay nada con esos filtros.{" "}
          <Link href="/docente/evaluaciones" className="font-medium text-sky-700 hover:underline">Ver todos</Link>
        </p>
      )}

      <Grupo id="titulo-proximas" titulo="Próximos" evaluaciones={proximas} variantesDe={variantesDe} hoy={hoy} ia={ia} />
      <Grupo id="titulo-sin-fecha" titulo="Sin fecha" evaluaciones={sinFecha} variantesDe={variantesDe} hoy={hoy} ia={ia} />
      <Grupo id="titulo-pasadas" titulo="Historial: ya tomados" evaluaciones={pasadas} variantesDe={variantesDe} hoy={hoy} ia={ia} />
    </main>
  );
}
