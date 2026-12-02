"use client";
/**
 * FORMULARIO DE AVISO (nuevo o edición)
 * -----------------------------------------------------------------------------
 * Título y descripción (con contador de caracteres), vigencia (con atajos:
 * "1 semana", "Fin de mes", "Sin vencimiento") y destinatarios:
 *   - institución: el aviso es para TODA la institución, no se eligen cursos.
 *   - docente: elige los cursos (casillas, agrupadas por escuela si dicta en más
 *     de una).
 *
 * Props:
 *   aulas             cursos donde el docente puede publicar (los da la API)
 *   aviso             el aviso que se está editando, o null si es nuevo
 *   aulaInicial       curso que viene marcado (cuando se llega desde un mural)
 *   rutaBase          "/institucion/avisos" o "/docente/avisos"
 *   paraInstitucion   true en el panel de la institución
 */

import Link from "next/link";
import { useActionState, useState } from "react";
import { guardarAviso } from "@/lib/acciones-avisos";
import { NOMBRE_TURNO } from "@/components/institucion/textos";
import { formatoFecha, hoyArgentina } from "@/lib/formatos";
import { sumarDias } from "@/lib/calendario";
import Boton from "@/components/ui/Boton";
import Alerta from "@/components/ui/Alerta";

// Mismos límites que valida la API (avisos.schemas.js).
const MAX_TITULO = 150;
const MAX_CONTENIDO = 5000;

/** { "Escuela 12": [aula, aula], "EPET 8": [aula] } */
function agruparPorInstitucion(aulas) {
  const grupos = {};
  for (const aula of aulas) (grupos[aula.institucion] ??= []).push(aula);
  return grupos;
}

/** "2026-11-18" → "2026-11-30" (el día 0 del mes siguiente es el último de este). */
function finDeMes(texto) {
  const [anio, mes] = texto.split("-").map(Number);
  return new Date(Date.UTC(anio, mes, 0)).toISOString().slice(0, 10);
}

/** "37 / 150", en ámbar cerca del límite y en rojo si se pasa. */
function Contador({ largo, maximo }) {
  const color = largo > maximo ? "text-red-600" : largo > maximo * 0.9 ? "text-amber-600" : "text-zinc-400";
  return <span className={`text-xs tabular-nums ${color}`}>{largo} / {maximo}</span>;
}

const estiloCampo = (conError) =>
  `w-full rounded-lg border px-3 py-2 text-zinc-900 outline-none transition-shadow focus:ring-2 ${
    conError ? "border-red-500 focus:ring-red-200" : "border-zinc-300 focus:border-sky-600 focus:ring-sky-100"
  }`;

/**
 * Los campos con estado propio (contadores y vigencia). Como el <form> tiene
 * `key={intento}`, después de publicar se dibuja de cero y el estado vuelve a cero.
 */
function Campos({ valores, errores }) {
  const hoy = hoyArgentina();
  const [largoTitulo, setLargoTitulo] = useState((valores.titulo ?? "").length);
  const [largoContenido, setLargoContenido] = useState((valores.contenido ?? "").length);
  const [vigencia, setVigencia] = useState(valores.vigenteHasta ?? "");

  const atajos = [
    { etiqueta: "1 semana", valor: sumarDias(hoy, 7) },
    { etiqueta: "Fin de mes", valor: finDeMes(hoy) },
    { etiqueta: "Sin vencimiento", valor: "" },
  ];

  return (
    <>
      <div className="flex flex-col gap-1">
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor="titulo" className="text-sm font-medium text-zinc-700">Título</label>
          <Contador largo={largoTitulo} maximo={MAX_TITULO} />
        </div>
        <input id="titulo" name="titulo" type="text" defaultValue={valores.titulo} maxLength={MAX_TITULO}
          placeholder="Ej.: Suspensión de clases por jornada"
          onChange={(e) => setLargoTitulo(e.target.value.length)}
          aria-invalid={errores.titulo ? true : undefined}
          aria-describedby={errores.titulo ? "titulo-error" : undefined}
          className={estiloCampo(errores.titulo)} />
        {errores.titulo && <p id="titulo-error" className="text-sm text-red-600">{errores.titulo}</p>}
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor="contenido" className="text-sm font-medium text-zinc-700">Descripción</label>
          <Contador largo={largoContenido} maximo={MAX_CONTENIDO} />
        </div>
        <textarea id="contenido" name="contenido" rows={5} defaultValue={valores.contenido} maxLength={MAX_CONTENIDO}
          placeholder="Contá qué pasa, desde cuándo y qué tienen que hacer los cursos."
          onChange={(e) => setLargoContenido(e.target.value.length)}
          aria-invalid={errores.contenido ? true : undefined}
          aria-describedby={errores.contenido ? "contenido-error" : undefined}
          className={`${estiloCampo(errores.contenido)} resize-y`} />
        {errores.contenido && <p id="contenido-error" className="text-sm text-red-600">{errores.contenido}</p>}
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium text-zinc-700">Vigencia</legend>
        <div className="flex flex-wrap gap-1.5">
          {atajos.map(({ etiqueta, valor }) => (
            <button key={etiqueta} type="button" onClick={() => setVigencia(valor)} aria-pressed={vigencia === valor}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                vigencia === valor
                  ? "border-sky-600 bg-sky-50 text-sky-800"
                  : "border-zinc-200 text-zinc-600 hover:border-sky-300 hover:bg-sky-50"
              }`}>
              {etiqueta}
            </button>
          ))}
        </div>
        <label htmlFor="vigenteHasta" className="sr-only">Vigente hasta</label>
        <input id="vigenteHasta" name="vigenteHasta" type="date" min={hoy} value={vigencia}
          onChange={(e) => setVigencia(e.target.value)}
          aria-invalid={errores.vigenteHasta ? true : undefined}
          aria-describedby="vigenteHasta-ayuda"
          className={estiloCampo(errores.vigenteHasta)} />
        <p id="vigenteHasta-ayuda" className={`text-xs ${errores.vigenteHasta ? "text-red-600" : "text-zinc-500"}`}>
          {errores.vigenteHasta ??
            (vigencia
              ? `Se muestra en los murales hasta el ${formatoFecha(vigencia)} inclusive.`
              : "Sin fecha: queda publicado hasta que lo elimines.")}
        </p>
      </fieldset>
    </>
  );
}

/** Docente: casillas con los cursos donde dicta. */
function CursosDestinatarios({ aulas, marcadas, error }) {
  const grupos = agruparPorInstitucion(aulas);
  const variasEscuelas = Object.keys(grupos).length > 1;
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium text-zinc-700">Cursos que lo ven</legend>
      {Object.entries(grupos).map(([institucion, aulasDelGrupo]) => (
        <div key={institucion} className="flex flex-col gap-1">
          {variasEscuelas && <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{institucion}</p>}
          <div className="flex flex-wrap gap-2">
            {aulasDelGrupo.map((a) => (
              <label key={a.id}
                className="flex cursor-pointer items-center gap-2 rounded-md border border-zinc-200 px-2.5 py-1 text-sm text-zinc-700 has-checked:border-sky-600 has-checked:bg-sky-50">
                <input type="checkbox" name="aulas" value={a.id} defaultChecked={marcadas.has(a.id)} />
                {a.nombre} · {NOMBRE_TURNO[a.turno] ?? ""} · {a.anioLectivo}
              </label>
            ))}
          </div>
        </div>
      ))}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </fieldset>
  );
}

/** Institución: en lugar de elegir cursos, se aclara a quién le llega. */
function ParaTodaLaInstitucion() {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-sky-100 bg-sky-50 p-3 text-sm text-sky-900">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
        className="mt-0.5 h-5 w-5 shrink-0 text-sky-600">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 21h18M5 21V10l7-5 7 5v11M9 21v-6h6v6" />
      </svg>
      <p>
        <span className="font-medium">Para toda la institución.</span> Lo verán todos los cursos en su mural.
      </p>
    </div>
  );
}

export default function FormularioAviso({ aulas, aviso = null, aulaInicial = null, rutaBase, paraInstitucion = false }) {
  const [estado, accion, cargando] = useActionState(guardarAviso, { intento: 0, valores: {}, errores: {} });
  const errores = estado?.errores ?? {};

  // Qué se muestra en cada campo: lo que se escribió (si hubo error), o el aviso en edición.
  const valores = estado?.mensaje || Object.keys(errores).length > 0 ? estado.valores : {
    titulo: aviso?.titulo,
    contenido: aviso?.contenido,
    vigenteHasta: aviso?.vigenteHasta ?? "",
    aulas: aviso ? aviso.aulas.map((a) => a.id) : aulaInicial ? [aulaInicial] : [],
  };

  if (!paraInstitucion && aulas.length === 0) {
    return <Alerta tipo="info">Todavía no tenés cursos donde publicar.</Alerta>;
  }

  return (
    <form key={estado?.intento} action={accion} noValidate className="flex flex-col gap-5">
      {aviso && <input type="hidden" name="id" value={aviso.id} />}
      <input type="hidden" name="rutaBase" value={rutaBase} />
      {estado?.mensaje && <Alerta>{estado.mensaje}</Alerta>}
      {estado?.exito && <Alerta tipo="info">{estado.exito}</Alerta>}

      <Campos valores={valores} errores={errores} />

      {paraInstitucion ? (
        <ParaTodaLaInstitucion />
      ) : (
        <CursosDestinatarios aulas={aulas} marcadas={new Set(valores.aulas ?? [])} error={errores.aulas} />
      )}

      {/* [&>button]:w-full: el botón ocupa todo el ancho sin tocar el componente Boton */}
      <div className="flex flex-col items-center gap-2 border-t border-zinc-100 pt-4 [&>button]:w-full">
        <Boton cargando={cargando} textoCargando="Guardando...">{aviso ? "Guardar cambios" : "Publicar aviso"}</Boton>
        {aviso && <Link href={rutaBase} className="text-sm text-zinc-600 hover:underline">Cancelar edición</Link>}
      </div>
    </form>
  );
}
