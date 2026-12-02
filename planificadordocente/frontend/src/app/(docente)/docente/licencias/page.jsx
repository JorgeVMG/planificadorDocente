/**
 * PÁGINA /docente/licencias — "Mis licencias"
 * -----------------------------------------------------------------------------
 * El docente pide una licencia (uno o varios cursos de una institución, desde /
 * hasta) y ve su historial de UN año por vez, como línea de tiempo agrupada por
 * mes. Cada licencia muestra si la institución la justificó y, por curso, si
 * hay suplente o la clase se suspende (tira de días).
 *
 * Filtros en la URL: ?institucion=<id>&anio=<año> (los resuelve la API).
 * Diseño: docs/superpowers/specs/2026-11-20-licencias-design.md
 */

import { exigirUsuario } from "@/lib/sesion";
import { pedirApi } from "@/lib/api";
import { NOMBRE_MOTIVO } from "@/lib/formatos";
import { agruparPorMes, diaMesDeInstante } from "@/lib/licencias";
import { cancelarLicencia } from "@/lib/acciones-licencias";
import Alerta from "@/components/ui/Alerta";
import BotonConfirmar from "@/components/ui/BotonConfirmar";
import LineaDeTiempo from "@/components/licencias/LineaDeTiempo";
import { LeyendaTira } from "@/components/licencias/TiraDeDias";
import FiltrosLicencias from "@/components/licencias/FiltrosLicencias";
import FormularioLicencia from "@/components/licencias/FormularioLicencia";

export const metadata = {
  title: "Mis licencias | Mi Agenda Docente",
};

const esNumero = (valor) => /^[1-9]\d*$/.test(valor ?? "");

export default async function PaginaLicencias({ searchParams }) {
  await exigirUsuario("profesor");
  const { institucion, anio } = await searchParams;
  const filtro = new URLSearchParams();
  if (esNumero(institucion)) filtro.set("institucionId", institucion);
  if (/^\d{4}$/.test(anio ?? "")) filtro.set("anio", anio);

  const [respuesta, respuestaCursadas] = await Promise.all([
    pedirApi(`/docente/licencias${filtro.size ? `?${filtro}` : ""}`),
    pedirApi("/docente/cursadas"),
  ]);
  const datos = respuesta.ok ? respuesta.datos : { licencias: [], anios: [], instituciones: [], anio: Number(anio) || null };
  // Solo las materias propias: las que cubre como suplente no se piden de licencia.
  const cursadas = respuestaCursadas.ok ? respuestaCursadas.datos.cursadas.filter((c) => !c.cubre) : [];

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-medium tracking-tight text-tinta">Mis licencias</h1>
          <FormularioLicencia cursadas={cursadas} />
        </div>
        {respuesta.ok && (
          <FiltrosLicencias ruta="/docente/licencias" instituciones={datos.instituciones}
            institucion={esNumero(institucion) ? institucion : ""} anios={datos.anios} anio={datos.anio} />
        )}
      </header>

      {!respuesta.ok && <Alerta>{respuesta.datos.error ?? "No se pudieron cargar tus licencias."}</Alerta>}

      {respuesta.ok && datos.licencias.length === 0 && (
        <p className="rounded-xl border border-dashed border-[#c5d2dd] bg-white p-8 text-center text-sm text-zinc-500">
          No tenés licencias en {datos.anio}.
        </p>
      )}

      {datos.licencias.length > 0 && (
        <>
          <LineaDeTiempo
            grupos={agruparPorMes(datos.licencias)}
            titular={(l) => l.institucion.nombre}
            subtitulo={(l) => `${NOMBRE_MOTIVO[l.motivo] ?? l.motivo}${l.detalle ? `: ${l.detalle}` : ""}, pedida el ${diaMesDeInstante(l.fechaSolicitud)}`}
            pie={(l) =>
              l.cancelable ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {l.cursos.some((c) => c.resolucion === "pendiente") && (
                    <p className="text-xs text-zinc-500">Si llega el día sin resolver, el mural avisa la clase suspendida.</p>
                  )}
                  <BotonConfirmar accion={cancelarLicencia} id={l.id} etiqueta="Cancelar licencia"
                    descripcion={`Cancelar la licencia del ${l.desde.split("-").reverse().join("/")}`} />
                </div>
              ) : null
            }
          />
          <LeyendaTira />
        </>
      )}
    </main>
  );
}
