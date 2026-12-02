/**
 * CELDAS DE UNA MATERIA EN UN CURSO: "Docente a cargo" y "Horarios"
 * -----------------------------------------------------------------------------
 * Las dos columnas con las que la institución administra una materia en un
 * curso (en la base, una cursada). Las usa la sección Materias (TarjetaMateria).
 * Server Components: las partes interactivas (copiar link, invitar, borrar,
 * agregar horario) son componentes de cliente chicos, uno por acción.
 *
 * Una materia sin docente se puede cubrir de dos formas:
 *   - copiar el link y mandárselo a alguien (él pide, la escuela acepta), o
 *   - invitar a un docente desde acá (la escuela elige, él acepta).
 *
 * `materia` = un elemento con la forma de la API:
 *   { cursadaId, materia, docente, codigoInvitacion, solicitudesPendientes, invitacion, horarios }
 * `lugar` (opcional) = dónde se dicta ("1° A"), para que los textos de los
 * lectores de pantalla distingan la misma materia en dos cursos.
 */

import Link from "next/link";
import BotonConfirmar from "@/components/ui/BotonConfirmar";
import BotonCopiarLink from "@/components/institucion/BotonCopiarLink";
import FormularioHorario from "@/components/institucion/FormularioHorario";
import FormularioInvitar from "@/components/institucion/FormularioInvitar";
import { DIA_CORTO } from "@/components/institucion/textos";
import { eliminarHorario } from "@/lib/acciones-institucion";
import { cancelarInvitacion } from "@/lib/acciones-invitaciones";

/** "Maria Gutierrez" → "MG" (primera letra de las dos primeras palabras). */
const iniciales = (nombre) =>
  nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((parte) => parte[0].toUpperCase()).join("");

/** "Matemática" o "Matemática de 1° A" */
const nombreCompleto = (materia, lugar) => (lugar ? `${materia.materia} de ${lugar}` : materia.materia);

/**
 * Qué se ve de la invitación de una materia SIN docente:
 *   - pendiente → "Invitaste a X" + cancelar (no se puede invitar a otro a la vez)
 *   - rechazada → aviso + descartar, y el formulario para invitar a otro
 *   - ninguna   → solo el formulario
 */
function Invitacion({ materia, lugar }) {
  const inv = materia.invitacion;

  if (inv?.estado === "pendiente") {
    return (
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-full bg-violet-50 px-2 py-0.5 font-medium text-violet-800">
          Invitaste a {inv.docente} · esperando que acepte
        </span>
        <BotonConfirmar accion={cancelarInvitacion} id={inv.id} etiqueta="Cancelar invitación"
          descripcion={`Cancelar la invitación a ${inv.docente} para ${nombreCompleto(materia, lugar)}`} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {inv?.estado === "rechazada" && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-red-700">{inv.docente} no aceptó la invitación.</span>
          <BotonConfirmar accion={cancelarInvitacion} id={inv.id} etiqueta="Ocultar aviso"
            descripcion={`Ocultar el aviso de ${inv.docente} en ${nombreCompleto(materia, lugar)}`} />
        </div>
      )}
      <FormularioInvitar cursadaId={materia.cursadaId} materia={nombreCompleto(materia, lugar)} />
    </div>
  );
}

/** Columna "Docente a cargo": quién la dicta o, si está vacante, cómo cubrirla. */
export function CeldaDocente({ materia, lugar }) {
  const solicitudes = materia.solicitudesPendientes > 0 && (
    <Link href="/institucion/solicitudes"
      className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-700 hover:bg-sky-100">
      {materia.solicitudesPendientes} solicitud{materia.solicitudesPendientes === 1 ? "" : "es"} para revisar
    </Link>
  );

  if (materia.docente) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sky-100 text-xs font-semibold text-sky-800">
          {iniciales(materia.docente.nombre)}
        </span>
        <span className="min-w-0 break-words text-sm font-medium text-zinc-900">{materia.docente.nombre}</span>
        {solicitudes}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-200">
          Sin docente
        </span>
        {solicitudes}
        <BotonCopiarLink codigo={materia.codigoInvitacion} materia={nombreCompleto(materia, lugar)} />
      </div>
      <Invitacion materia={materia} lugar={lugar} />
    </div>
  );
}

/** Columna "Horarios": los bloques cargados y, plegado, el formulario para sumar otro. */
export function CeldaHorarios({ materia, lugar }) {
  const nombre = nombreCompleto(materia, lugar);
  return (
    <div className="flex flex-col gap-2">
      {materia.horarios.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5" aria-label={`Horarios de ${nombre}`}>
          {materia.horarios.map((h) => (
            <li key={h.id}
              className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 py-0.5 pl-2.5 pr-1 text-sm text-zinc-700">
              <span className="tabular-nums">{DIA_CORTO[h.dia]} {h.horaInicio}–{h.horaFin}</span>
              <BotonConfirmar accion={eliminarHorario} id={h.id} compacto
                descripcion={`Borrar el horario ${DIA_CORTO[h.dia]} ${h.horaInicio} de ${nombre}`} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-zinc-400">Sin horarios cargados</p>
      )}
      {/* Plegado: el formulario aparece recién cuando se quiere agregar un horario */}
      <details className="group/horario">
        <summary className="inline-flex cursor-pointer list-none text-sm font-medium text-sky-700 hover:underline [&::-webkit-details-marker]:hidden">
          <span className="group-open/horario:hidden">+ Agregar horario</span>
          <span className="hidden group-open/horario:inline">Cerrar</span>
        </summary>
        <div className="mt-2">
          <FormularioHorario cursadaId={materia.cursadaId} materia={nombre} />
        </div>
      </details>
    </div>
  );
}
