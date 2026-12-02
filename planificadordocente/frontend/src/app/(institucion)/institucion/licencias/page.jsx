/**
 * PÁGINA /institucion/licencias — "Licencias docentes"
 * -----------------------------------------------------------------------------
 * Las licencias que piden los docentes de la institución, de UN año por vez:
 *   - "Para resolver" (lo que empieza antes, primero): por curso se asigna un
 *     suplente o se suspende la clase, y se marca la justificación.
 *   - "Resueltas", por mes, con opción de corregir.
 * La institución ve el motivo; los alumnos nunca (el aviso del mural no lo lleva).
 *
 * Filtro en la URL: ?anio=<año>. Diseño: docs/superpowers/specs/2026-11-20-licencias-design.md
 */

import { exigirUsuario } from "@/lib/sesion";
import { pedirApi } from "@/lib/api";
import { NOMBRE_MOTIVO, hoyArgentina } from "@/lib/formatos";
import { agruparPorMes, diaMesDeInstante, partesDeFecha } from "@/lib/licencias";
import Alerta from "@/components/ui/Alerta";
import LineaDeTiempo from "@/components/licencias/LineaDeTiempo";
import { LeyendaTira } from "@/components/licencias/TiraDeDias";
import FiltrosLicencias from "@/components/licencias/FiltrosLicencias";
import ResolverCurso from "@/components/licencias/ResolverCurso";
import JustificarLicencia from "@/components/licencias/JustificarLicencia";

export const metadata = {
  title: "Licencias docentes | Mi Agenda Docente",
};

const diasEntre = (a, b) => Math.round((new Date(`${b}T00:00:00Z`) - new Date(`${a}T00:00:00Z`)) / 86400000);

/** Debajo de la fecha, en "Para resolver": cuánto falta. */
function cuantoFalta(licencia, hoy) {
  const dias = diasEntre(hoy, licencia.desde);
  if (dias > 1) return `en ${dias} días`;
  if (dias === 1) return "mañana";
  if (dias === 0) return "empieza hoy";
  return licencia.hasta >= hoy ? "en curso" : partesDeFecha(licencia.desde, licencia.hasta).resto;
}

export default async function PaginaLicenciasInstitucion({ searchParams }) {
  await exigirUsuario("institucion");
  const { anio } = await searchParams;
  const conAnio = /^\d{4}$/.test(anio ?? "") ? `&anio=${anio}` : "";

  const [porResolver, resueltas] = await Promise.all([
    pedirApi(`/institucion/licencias?estado=por_resolver${conAnio}`),
    pedirApi(`/institucion/licencias?estado=resueltas${conAnio}`),
  ]);
  const ok = porResolver.ok && resueltas.ok;
  const pendientes = ok ? porResolver.datos.licencias : [];
  const cerradas = ok ? resueltas.datos.licencias : [];
  const hoy = hoyArgentina();

  const comunes = {
    titular: (l) => l.docente.nombre,
    subtitulo: (l) =>
      `${NOMBRE_MOTIVO[l.motivo] ?? l.motivo}${l.detalle ? `: ${l.detalle}` : ""}, pedida el ${diaMesDeInstante(l.fechaSolicitud)}`,
    extraCurso: (curso, licencia) => <ResolverCurso licenciaId={licencia.id} curso={curso} />,
    pie: (l) => <JustificarLicencia licencia={l} />,
  };

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-tinta">Licencias docentes</h1>
          <p className="text-sm text-zinc-500">
            {pendientes.length === 0
              ? "No hay licencias para resolver."
              : `${pendientes.length} para resolver. Las que empiezan antes, primero.`}
          </p>
        </div>
        {ok && <FiltrosLicencias ruta="/institucion/licencias" anios={porResolver.datos.anios} anio={porResolver.datos.anio} />}
      </header>

      {!ok && <Alerta>{(porResolver.ok ? resueltas : porResolver).datos.error ?? "No se pudieron cargar las licencias."}</Alerta>}

      {pendientes.length > 0 && (
        <LineaDeTiempo grupos={[{ clave: "por-resolver", titulo: "Para resolver", licencias: pendientes }]}
          debajoFecha={(l) => cuantoFalta(l, hoy)} {...comunes} />
      )}

      {cerradas.length > 0 && <LineaDeTiempo grupos={agruparPorMes(cerradas)} {...comunes} />}

      {ok && pendientes.length + cerradas.length === 0 && (
        <p className="rounded-xl border border-dashed border-[#c5d2dd] bg-white p-8 text-center text-sm text-zinc-500">
          Tus docentes no pidieron licencias en {porResolver.datos.anio}.
        </p>
      )}

      {pendientes.length + cerradas.length > 0 && <LeyendaTira />}
    </main>
  );
}
