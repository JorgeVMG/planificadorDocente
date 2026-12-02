"use client";
/**
 * "SOLICITAR LICENCIA" (docente)
 * -----------------------------------------------------------------------------
 * Un botón que despliega el formulario: institución → sus cursos (uno o
 * varios) → desde / hasta → motivo → detalle. Mientras se completa, un resumen
 * dice cuántas clases toca según los horarios ("3 clases en 2 cursos").
 *
 * La licencia queda "En trámite" hasta que la institución la resuelve: el
 * mural del curso no anuncia nada todavía.
 *
 *   cursadas   GET /docente/cursadas (solo las que dicta como titular)
 */

import { useActionState, useState } from "react";
import { solicitarLicencia } from "@/lib/acciones-licencias";
import { NOMBRE_MOTIVO, hoyArgentina } from "@/lib/formatos";
import { contarClases } from "@/lib/licencias";
import Alerta from "@/components/ui/Alerta";
import Boton from "@/components/ui/Boton";

const CAMPO =
  "w-full rounded-lg border bg-white px-3 py-2 text-tinta outline-none focus:ring-2 focus:ring-celeste/20";
const borde = (error) => (error ? "border-red-500" : "border-[#c5d2dd] focus:border-celeste");

function MensajeError({ id, children }) {
  if (!children) return null;
  return <p id={id} className="text-sm text-red-600">{children}</p>;
}

/** Los campos con estado propio: se vuelven a montar (vacíos) después de cada envío. */
function Campos({ cursadas, valores, errores }) {
  const instituciones = [...new Map(cursadas.map((c) => [String(c.institucionId), c.institucion])).entries()];
  const hoy = hoyArgentina();
  const [institucionId, setInstitucionId] = useState(valores.institucionId ?? (instituciones.length === 1 ? instituciones[0][0] : ""));
  const [elegidas, setElegidas] = useState(new Set(valores.cursadaIds ?? []));
  const [desde, setDesde] = useState(valores.fechaDesde ?? hoy);
  const [hasta, setHasta] = useState(valores.fechaHasta ?? hoy);

  const cursos = cursadas.filter((c) => String(c.institucionId) === institucionId);
  const elegidosDeEsta = cursos.filter((c) => elegidas.has(String(c.cursadaId)));
  const clases = contarClases(elegidosDeEsta, desde, hasta);

  function alternar(id) {
    setElegidas((anterior) => {
      const nuevo = new Set(anterior);
      if (nuevo.has(id)) nuevo.delete(id);
      else nuevo.add(id);
      return nuevo;
    });
  }

  return (
    <>
      <div className="flex flex-col gap-1">
        <label htmlFor="institucionId" className="text-sm font-medium text-tinta">Institución</label>
        <select id="institucionId" name="institucionId" value={institucionId}
          onChange={(e) => { setInstitucionId(e.target.value); setElegidas(new Set()); }}
          aria-invalid={errores.institucionId ? true : undefined} aria-describedby="error-institucion"
          className={`${CAMPO} ${borde(errores.institucionId)}`}>
          <option value="">Elegí la institución</option>
          {instituciones.map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
        </select>
        <MensajeError id="error-institucion">{errores.institucionId}</MensajeError>
      </div>

      {institucionId && (
        <fieldset className="flex flex-col gap-1" aria-describedby="error-cursos">
          <legend className="mb-1 text-sm font-medium text-tinta">Cursos en los que no vas a estar</legend>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {cursos.map((c) => {
              const id = String(c.cursadaId);
              return (
                <label key={id}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors ${
                    elegidas.has(id) ? "border-celeste bg-sky-50 text-tinta" : "border-renglon bg-white text-zinc-700 hover:border-[#c5d2dd]"
                  }`}>
                  <input type="checkbox" name="cursadaIds" value={id} checked={elegidas.has(id)} onChange={() => alternar(id)}
                    className="accent-[#0369a1]" />
                  <span><span className="font-medium">{c.materia}</span>, {c.aula}</span>
                </label>
              );
            })}
          </div>
          <MensajeError id="error-cursos">{errores.cursadaIds}</MensajeError>
        </fieldset>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="fechaDesde" className="text-sm font-medium text-tinta">Desde</label>
          <input id="fechaDesde" name="fechaDesde" type="date" value={desde} onChange={(e) => setDesde(e.target.value)}
            aria-invalid={errores.fechaDesde ? true : undefined} aria-describedby="error-desde"
            className={`${CAMPO} ${borde(errores.fechaDesde)}`} />
          <MensajeError id="error-desde">{errores.fechaDesde}</MensajeError>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="fechaHasta" className="text-sm font-medium text-tinta">Hasta</label>
          <input id="fechaHasta" name="fechaHasta" type="date" value={hasta} min={desde} onChange={(e) => setHasta(e.target.value)}
            aria-invalid={errores.fechaHasta ? true : undefined} aria-describedby="error-hasta"
            className={`${CAMPO} ${borde(errores.fechaHasta)}`} />
          <MensajeError id="error-hasta">{errores.fechaHasta}</MensajeError>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="motivo" className="text-sm font-medium text-tinta">Motivo</label>
        <select id="motivo" name="motivo" defaultValue={valores.motivo ?? ""}
          aria-invalid={errores.motivo ? true : undefined} aria-describedby="error-motivo"
          className={`${CAMPO} ${borde(errores.motivo)}`}>
          <option value="">Elegí el motivo</option>
          {Object.entries(NOMBRE_MOTIVO).map(([valor, etiqueta]) => <option key={valor} value={valor}>{etiqueta}</option>)}
        </select>
        <MensajeError id="error-motivo">{errores.motivo}</MensajeError>
        <p className="text-xs text-zinc-500">Lo ven vos y la institución. Los alumnos nunca ven el motivo.</p>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="detalle" className="text-sm font-medium text-tinta">Detalle (opcional)</label>
        <input id="detalle" name="detalle" maxLength={255} defaultValue={valores.detalle} placeholder="Control anual en el hospital"
          aria-invalid={errores.detalle ? true : undefined} aria-describedby="error-detalle"
          className={`${CAMPO} ${borde(errores.detalle)}`} />
        <MensajeError id="error-detalle">{errores.detalle}</MensajeError>
      </div>

      <p className="text-sm text-zinc-600" aria-live="polite">
        {elegidosDeEsta.length === 0
          ? "Elegí al menos un curso."
          : `${clases} ${clases === 1 ? "clase" : "clases"} en ${elegidosDeEsta.length} ${elegidosDeEsta.length === 1 ? "curso" : "cursos"}, según tus horarios.`}
      </p>
    </>
  );
}

function Formulario({ cursadas, alCerrar }) {
  const [estado, accion, cargando] = useActionState(solicitarLicencia, { intento: 0, valores: {}, errores: {} });

  return (
    <form action={accion} noValidate className="flex flex-col gap-4">
      {estado.mensaje && <Alerta>{estado.mensaje}</Alerta>}
      {estado.exito && <Alerta tipo="info">{estado.exito}</Alerta>}

      <Campos key={estado.intento} cursadas={cursadas} valores={estado.valores ?? {}} errores={estado.errores ?? {}} />

      <div className="flex flex-wrap gap-2">
        <Boton cargando={cargando} textoCargando="Enviando...">Enviar a la institución</Boton>
        <Boton type="button" variante="secundario" onClick={alCerrar}>Cerrar</Boton>
      </div>
    </form>
  );
}

export default function FormularioLicencia({ cursadas }) {
  const [abierto, setAbierto] = useState(false);

  if (!abierto) {
    return (
      <button type="button" onClick={() => setAbierto(true)} disabled={cursadas.length === 0}
        title={cursadas.length === 0 ? "Cuando tengas materias asignadas vas a poder pedir licencias" : undefined}
        className="inline-flex items-center gap-2 rounded-lg bg-celeste px-4 py-2 text-sm font-medium text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="size-4">
          <path d="M12 5v14M5 12h14" />
        </svg>
        Solicitar licencia
      </button>
    );
  }

  return (
    <section aria-labelledby="titulo-solicitar" className="w-full rounded-xl bg-white p-5 ring-1 ring-renglon sm:p-6">
      <h2 id="titulo-solicitar" className="mb-4 text-lg font-medium text-tinta">Solicitar licencia</h2>
      <Formulario cursadas={cursadas} alCerrar={() => setAbierto(false)} />
    </section>
  );
}
