"use client";
/**
 * FORMULARIOS DE LA SECCIÓN MATERIAS (/institucion/materias)
 * -----------------------------------------------------------------------------
 *   FormularioNuevaMateria     alta de una materia de la institución
 *   FormularioRenombrarMateria cambia el nombre de una materia
 *   FormularioAsignarCurso     suma una materia a un curso (crea su aula)
 *
 * Los tres usan useActionState con el molde de lib/acciones-institucion.js:
 *   estado = { intento, valores, errores, mensaje }
 * `key={estado.intento}`: después de cada envío el formulario se monta de
 * nuevo — vacío si salió bien, con lo escrito si hubo un error.
 */

import { useActionState } from "react";
import { crearMateria, renombrarMateria, agregarMateria } from "@/lib/acciones-institucion";
import { NOMBRE_TURNO } from "@/components/institucion/textos";

const INICIAL = { intento: 0, valores: {}, errores: {}, mensaje: null };
const CAMPO = "min-w-0 flex-1 rounded-md border bg-white px-3 py-1.5 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:ring-2";
const borde = (error) => (error ? "border-red-500 focus:ring-red-200" : "border-zinc-300 focus:border-sky-600 focus:ring-sky-100");
const BOTON = "rounded-md bg-sky-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-60";

/**
 * Alta de una materia. Se puede escribir cualquier nombre ("Robótica"); el
 * campo sugiere las del catálogo común que la institución todavía no tiene.
 *   sugerencias  ["Biología", "Física", ...]
 */
export function FormularioNuevaMateria({ sugerencias = [] }) {
  const [estado, accion, cargando] = useActionState(crearMateria, INICIAL);
  const error = estado?.errores?.materia ?? estado?.mensaje;

  return (
    <form key={estado?.intento} action={accion} noValidate className="flex flex-col gap-1">
      <label htmlFor="materia-nueva" className="text-sm font-medium text-zinc-700">Nombre de la materia</label>
      <div className="flex flex-wrap gap-2">
        <input id="materia-nueva" name="materia" maxLength={100} list="materias-sugeridas" autoComplete="off"
          defaultValue={estado?.valores?.materia ?? ""} placeholder="Ej.: Matemática, Robótica"
          aria-invalid={error ? true : undefined} aria-describedby={error ? "materia-nueva-error" : "materia-nueva-ayuda"}
          className={`${CAMPO} ${borde(error)}`} />
        <datalist id="materias-sugeridas">
          {sugerencias.map((nombre) => <option key={nombre} value={nombre} />)}
        </datalist>
        <button type="submit" disabled={cargando} className={BOTON}>{cargando ? "..." : "Agregar materia"}</button>
      </div>
      {error ? (
        <p id="materia-nueva-error" className="text-sm text-red-600">{error}</p>
      ) : (
        <p id="materia-nueva-ayuda" className="text-sm text-zinc-500">
          Elegí una de las sugeridas o escribí una propia. Después la sumás a los cursos donde se dicta.
        </p>
      )}
    </form>
  );
}

/** Cambia el nombre de una materia. El cambio se ve en todos los cursos donde se dicta. */
export function FormularioRenombrarMateria({ id, nombre }) {
  const [estado, accion, cargando] = useActionState(renombrarMateria, INICIAL);
  const error = estado?.errores?.materia ?? estado?.mensaje;
  const idCampo = `renombrar-${id}`;

  return (
    <form key={estado?.intento} action={accion} noValidate className="flex flex-col gap-1">
      <input type="hidden" name="id" value={id} />
      <label htmlFor={idCampo} className="text-sm font-medium text-zinc-700">Nuevo nombre de {nombre}</label>
      <div className="flex flex-wrap gap-2">
        <input id={idCampo} name="materia" maxLength={100} autoComplete="off"
          defaultValue={estado?.valores?.materia ?? nombre}
          aria-invalid={error ? true : undefined} aria-describedby={error ? `${idCampo}-error` : undefined}
          className={`${CAMPO} ${borde(error)}`} />
        <button type="submit" disabled={cargando} className={BOTON}>{cargando ? "..." : "Guardar nombre"}</button>
      </div>
      {error && <p id={`${idCampo}-error`} className="text-sm text-red-600">{error}</p>}
    </form>
  );
}

/**
 * Suma la materia a un curso. Solo aparecen los cursos que todavía no la tienen.
 *   materia  { id, nombre }
 *   aulas    [{ id, nombre, turno, anioLectivo }]  (los cursos disponibles)
 */
export function FormularioAsignarCurso({ materia, aulas }) {
  const [estado, accion, cargando] = useActionState(agregarMateria, INICIAL);
  const error = estado?.errores?.materia ?? estado?.mensaje;
  const idCampo = `asignar-${materia.id}`;

  // Los cursos agrupados por año lectivo (ya vienen ordenados: el más nuevo primero).
  const anios = [...new Set(aulas.map((a) => a.anioLectivo))];

  return (
    <form key={estado?.intento} action={accion} noValidate className="flex flex-col gap-1">
      <input type="hidden" name="materia" value={materia.nombre} />
      <label htmlFor={idCampo} className="text-sm font-medium text-zinc-700">Agregar {materia.nombre} a un curso</label>
      <div className="flex flex-wrap gap-2">
        <select id={idCampo} name="aulaId" defaultValue="" required
          aria-invalid={error ? true : undefined} aria-describedby={error ? `${idCampo}-error` : undefined}
          className={`${CAMPO} sm:max-w-xs ${borde(error)}`}>
          <option value="" disabled>Elegí el curso…</option>
          {anios.map((anio) => (
            <optgroup key={anio} label={`Año lectivo ${anio}`}>
              {aulas.filter((a) => a.anioLectivo === anio).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nombre}{a.turno ? ` · Turno ${NOMBRE_TURNO[a.turno]?.toLowerCase()}` : ""}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <button type="submit" disabled={cargando} className={BOTON}>{cargando ? "..." : "Agregar al curso"}</button>
      </div>
      {error && <p id={`${idCampo}-error`} className="text-sm text-red-600">{error}</p>}
    </form>
  );
}
