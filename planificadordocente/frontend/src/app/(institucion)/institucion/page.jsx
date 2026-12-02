/**
 * PÁGINA /institucion — INICIO del panel de la institución
 * -----------------------------------------------------------------------------
 * La "ficha" de la institución y un resumen para ubicarse:
 *   1. Quién es: nombre, nivel y gestión, domicilio y director/a a cargo
 *      (más contacto y otras autoridades, si están cargados).
 *   2. Si faltan datos básicos, un aviso que lleva a "Mi cuenta".
 *   3. Números del año: cursos, materias, docentes, y lo que espera una acción
 *      (materias sin docente, solicitudes por responder). Cada uno es un link
 *      a su sección.
 * Los datos se cargan y se modifican en "Mi cuenta" (/cuenta#datos-institucion).
 */

import Link from "next/link";
import { exigirUsuario } from "@/lib/sesion";
import { pedirApi } from "@/lib/api";
import Alerta from "@/components/ui/Alerta";
import { NOMBRE_NIVEL, NOMBRE_GESTION, NOMBRE_TURNO } from "@/components/institucion/textos";

export const metadata = {
  title: "Inicio | Mi Agenda Docente",
};

const EDITAR = "/cuenta#datos-institucion";

/** Un dato de la ficha: etiqueta chica arriba, valor abajo. Sin valor → "Sin cargar". */
function Campo({ etiqueta, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500">{etiqueta}</dt>
      <dd className="mt-0.5 break-words text-zinc-900">
        {children || <span className="text-zinc-400">Sin cargar</span>}
      </dd>
    </div>
  );
}

/** Un número del resumen; toda la tarjeta es un link a su sección. `alerta` lo pinta en ámbar. */
function Numero({ valor, etiqueta, href, alerta = false }) {
  return (
    <Link href={href}
      className={`rounded-xl border px-4 py-3 transition-colors ${
        alerta ? "border-amber-200 bg-amber-50 hover:bg-amber-100" : "border-zinc-200 bg-white hover:bg-zinc-50"
      }`}>
      <p className={`text-2xl font-semibold tabular-nums ${alerta ? "text-amber-800" : "text-zinc-900"}`}>{valor}</p>
      <p className={`text-sm ${alerta ? "text-amber-800" : "text-zinc-500"}`}>{etiqueta}</p>
    </Link>
  );
}

function Etiqueta({ children }) {
  return <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium text-white ring-1 ring-inset ring-white/25">{children}</span>;
}

export default async function PaginaInicioInstitucion() {
  await exigirUsuario("institucion");
  const { ok, datos } = await pedirApi("/institucion/perfil");

  if (!ok) {
    return (
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
        <h1 className="text-2xl font-semibold text-zinc-900">Inicio</h1>
        <Alerta>{datos.error ?? "No se pudieron cargar los datos de la institución."}</Alerta>
      </main>
    );
  }

  const { perfil, resumen } = datos;

  // "Av. Argentina 1400, Neuquén, Neuquén (8300)": solo las partes cargadas.
  const lugar = [perfil.localidad, perfil.provincia].filter(Boolean).join(", ");
  const domicilio = [perfil.direccion, lugar].filter(Boolean).join(" · ") + (perfil.codigoPostal && (perfil.direccion || lugar) ? ` (${perfil.codigoPostal})` : "");
  const turnos = perfil.turnos.map((t) => NOMBRE_TURNO[t]).filter(Boolean).join(", ");

  // Lo mínimo que tiene que tener la ficha. Si falta algo, se avisa.
  const faltan = [
    !perfil.direccion && "el domicilio",
    !perfil.director && "el director/a",
    !perfil.telefono && "el teléfono",
  ].filter(Boolean);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
      {/* 1. La ficha de la institución */}
      <section aria-labelledby="titulo-institucion" className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
        <header className="flex flex-wrap items-start justify-between gap-4 bg-sky-900 px-6 py-6 text-white">
          <div className="flex min-w-0 flex-col gap-2">
            <p className="text-sm font-medium text-sky-200">Institución</p>
            <h1 id="titulo-institucion" className="break-words text-2xl font-semibold sm:text-3xl">{perfil.nombre}</h1>
            <div className="flex flex-wrap gap-1.5">
              {perfil.nivel && <Etiqueta>{NOMBRE_NIVEL[perfil.nivel] ?? perfil.nivel}</Etiqueta>}
              {perfil.gestion && <Etiqueta>Gestión {NOMBRE_GESTION[perfil.gestion]?.toLowerCase()}</Etiqueta>}
              {perfil.cue && <Etiqueta>CUE {perfil.cue}</Etiqueta>}
            </div>
          </div>
          <Link href={EDITAR}
            className="shrink-0 rounded-md bg-white px-3 py-1.5 text-sm font-medium text-sky-900 hover:bg-sky-50">
            Editar datos
          </Link>
        </header>

        <dl className="grid grid-cols-1 gap-x-8 gap-y-5 px-6 py-6 @2xl:grid-cols-2">
          <Campo etiqueta="Domicilio">{domicilio}</Campo>
          <Campo etiqueta="Director/a a cargo">{perfil.director}</Campo>
          <Campo etiqueta="Teléfono">{perfil.telefono}</Campo>
          <Campo etiqueta="Email de contacto">{perfil.emailContacto ?? perfil.email}</Campo>
          {/* Lo que sigue es opcional: se muestra solo si está cargado */}
          {perfil.vicedirector && <Campo etiqueta="Vicedirector/a">{perfil.vicedirector}</Campo>}
          {perfil.secretario && <Campo etiqueta="Secretario/a">{perfil.secretario}</Campo>}
          {perfil.modalidad && <Campo etiqueta="Modalidad u orientación">{perfil.modalidad}</Campo>}
          {turnos && <Campo etiqueta="Turnos">{turnos}</Campo>}
          {perfil.anioFundacion && <Campo etiqueta="Año de fundación">{perfil.anioFundacion}</Campo>}
          {perfil.sitioWeb && (
            <Campo etiqueta="Sitio web">
              <a href={perfil.sitioWeb} target="_blank" rel="noopener noreferrer" className="text-sky-700 hover:underline">
                {perfil.sitioWeb.replace(/^https?:\/\//i, "")}
              </a>
            </Campo>
          )}
        </dl>

        {perfil.resena && (
          <p className="whitespace-pre-line border-t border-zinc-100 px-6 py-5 text-sm leading-relaxed text-zinc-700">
            {perfil.resena}
          </p>
        )}
      </section>

      {/* 2. Aviso si a la ficha le falta lo básico */}
      {faltan.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4">
          <p className="text-sm text-amber-900">
            <span className="font-semibold">Completá los datos de la institución.</span>{" "}
            Falta cargar {new Intl.ListFormat("es", { type: "conjunction" }).format(faltan)}.
          </p>
          <Link href={EDITAR}
            className="rounded-md bg-amber-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-950">
            Completar en Mi cuenta
          </Link>
        </div>
      )}

      {/* 3. Resumen en números */}
      <section aria-labelledby="titulo-resumen" className="flex flex-col gap-3">
        <h2 id="titulo-resumen" className="text-lg font-semibold text-zinc-900">Resumen</h2>
        <div className="grid grid-cols-2 gap-3 @2xl:grid-cols-5">
          <Numero valor={resumen.cursos} etiqueta={resumen.cursos === 1 ? "Curso" : "Cursos"} href="/institucion/cursos" />
          <Numero valor={resumen.materias} etiqueta={resumen.materias === 1 ? "Materia" : "Materias"} href="/institucion/materias" />
          <Numero valor={resumen.docentes} etiqueta={resumen.docentes === 1 ? "Docente" : "Docentes"} href="/institucion/docentes" />
          <Numero valor={resumen.sinDocente} etiqueta="Materias sin docente" href="/institucion/materias" alerta={resumen.sinDocente > 0} />
          <Numero valor={resumen.solicitudes} etiqueta={resumen.solicitudes === 1 ? "Solicitud por responder" : "Solicitudes por responder"}
            href="/institucion/solicitudes" alerta={resumen.solicitudes > 0} />
        </div>
      </section>
    </main>
  );
}
