"use client";
/**
 * FORMULARIO DE DATOS DE LA INSTITUCIÓN (sección de "Mi cuenta", /cuenta)
 * -----------------------------------------------------------------------------
 * Los datos que caracterizan a una escuela, un instituto terciario o una
 * universidad, en cuatro grupos (<fieldset>):
 *   Identificación → nombre, CUE, gestión, nivel, modalidad, turnos, fundación
 *   Ubicación y contacto → domicilio, localidad, provincia, CP, teléfono, email, web
 *   Autoridades → director/a, vicedirector/a, secretario/a
 *   Reseña → presentación corta
 * Salvo el nombre, todo es opcional: se puede ir completando de a poco.
 *
 * `perfil` (lo que vino de la API) es el valor inicial. Después de cada envío,
 * el formulario se vuelve a dibujar (key) con lo que devolvió la acción: lo
 * escrito si hubo errores, o lo guardado si salió bien.
 *
 * El CUE identifica al establecimiento: se puede cargar si está vacío; una vez
 * guardado queda de solo lectura. El email de la cuenta tampoco se edita.
 */

import { useActionState } from "react";
import { guardarDatosInstitucion } from "@/lib/acciones-institucion";
import { NOMBRE_NIVEL, NOMBRE_GESTION, NOMBRE_TURNO } from "@/components/institucion/textos";
import CampoTexto from "@/components/ui/CampoTexto";
import CampoSelector from "@/components/ui/CampoSelector";
import Boton from "@/components/ui/Boton";
import Alerta from "@/components/ui/Alerta";

const aOpciones = (mapa) => Object.entries(mapa).map(([valor, etiqueta]) => ({ valor, etiqueta }));
const OPCIONES_NIVEL = aOpciones(NOMBRE_NIVEL);
const OPCIONES_GESTION = aOpciones(NOMBRE_GESTION);
const OPCIONES_TURNO = aOpciones(NOMBRE_TURNO);

const SOLO_LECTURA = "rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-zinc-500";
const DOS_COLUMNAS = "grid grid-cols-1 gap-4 sm:grid-cols-2";

/** Un grupo de campos con su título. */
function Grupo({ titulo, children }) {
  return (
    <fieldset className="flex flex-col gap-4 border-t border-zinc-100 pt-5 first:border-t-0 first:pt-0">
      <legend className="float-left mb-1 w-full text-sm font-semibold uppercase tracking-wide text-zinc-500">{titulo}</legend>
      {children}
    </fieldset>
  );
}

export default function FormularioDatosInstitucion({ perfil }) {
  const [estado, accion, cargando] = useActionState(guardarDatosInstitucion, {
    intento: 0,
    valores: perfil,
    errores: {},
    mensaje: null,
  });
  const valores = estado?.valores ?? {};
  const errores = estado?.errores ?? {};
  const turnos = valores.turnos ?? [];
  const hayErrores = Object.keys(errores).length > 0;

  return (
    <form key={estado?.intento} action={accion} noValidate className="flex flex-col gap-6">
      {estado?.mensaje && <Alerta>{estado.mensaje}</Alerta>}
      {hayErrores && <Alerta>Revisá los campos marcados en rojo.</Alerta>}
      {estado?.exito && <Alerta tipo="info">Los datos de la institución quedaron guardados.</Alerta>}

      <Grupo titulo="Identificación">
        <CampoTexto nombre="nombre" etiqueta="Nombre de la institución" autoComplete="organization"
          valorInicial={valores.nombre ?? ""} error={errores.nombre} />

        <div className={DOS_COLUMNAS}>
          {perfil.cue ? (
            <CampoTexto nombre="cue-solo-lectura" etiqueta="CUE" valorInicial={perfil.cue} readOnly className={SOLO_LECTURA} />
          ) : (
            <CampoTexto nombre="cue" etiqueta="CUE (opcional)" inputMode="numeric" maxLength={9}
              placeholder="9 números" valorInicial={valores.cue ?? ""} error={errores.cue} />
          )}
          <CampoTexto nombre="email-solo-lectura" etiqueta="Email de la cuenta" valorInicial={perfil.email} readOnly
            className={SOLO_LECTURA} />
        </div>

        <div className={DOS_COLUMNAS}>
          <CampoSelector nombre="gestion" etiqueta="Gestión" opciones={OPCIONES_GESTION} textoVacio="Sin especificar"
            valorInicial={valores.gestion ?? ""} error={errores.gestion} />
          <CampoSelector nombre="nivel" etiqueta="Nivel" opciones={OPCIONES_NIVEL} textoVacio="Sin especificar"
            valorInicial={valores.nivel ?? ""} error={errores.nivel} />
        </div>

        <div className={DOS_COLUMNAS}>
          <CampoTexto nombre="modalidad" etiqueta="Modalidad u orientación (opcional)"
            placeholder="Ej.: Bachiller en Ciencias Naturales"
            valorInicial={valores.modalidad ?? ""} error={errores.modalidad} />
          <CampoTexto nombre="anioFundacion" etiqueta="Año de fundación (opcional)" inputMode="numeric" maxLength={4}
            placeholder="Ej.: 1985" valorInicial={valores.anioFundacion ?? ""} error={errores.anioFundacion} />
        </div>

        {/* Casillas con el mismo name: la acción las lee todas con getAll("turnos") */}
        <div className="flex flex-col gap-1">
          <span id="turnos-etiqueta" className="text-sm font-medium text-zinc-700">Turnos en los que funciona</span>
          <div role="group" aria-labelledby="turnos-etiqueta" className="flex flex-wrap gap-x-5 gap-y-2">
            {OPCIONES_TURNO.map((turno) => (
              <label key={turno.valor} className="inline-flex items-center gap-2 text-sm text-zinc-800">
                <input type="checkbox" name="turnos" value={turno.valor} defaultChecked={turnos.includes(turno.valor)}
                  className="size-4 rounded border-zinc-300 accent-sky-700" />
                {turno.etiqueta}
              </label>
            ))}
          </div>
          {errores.turnos && <p className="text-sm text-red-600">{errores.turnos}</p>}
        </div>
      </Grupo>

      <Grupo titulo="Ubicación y contacto">
        <CampoTexto nombre="direccion" etiqueta="Domicilio" autoComplete="street-address" placeholder="Calle y número"
          valorInicial={valores.direccion ?? ""} error={errores.direccion} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_1fr_8rem]">
          <CampoTexto nombre="localidad" etiqueta="Localidad" autoComplete="address-level2"
            valorInicial={valores.localidad ?? ""} error={errores.localidad} />
          <CampoTexto nombre="provincia" etiqueta="Provincia" autoComplete="address-level1"
            valorInicial={valores.provincia ?? ""} error={errores.provincia} />
          <CampoTexto nombre="codigoPostal" etiqueta="Cód. postal" autoComplete="postal-code" maxLength={10}
            valorInicial={valores.codigoPostal ?? ""} error={errores.codigoPostal} />
        </div>
        <div className={DOS_COLUMNAS}>
          <CampoTexto nombre="telefono" etiqueta="Teléfono" tipo="tel" autoComplete="tel"
            valorInicial={valores.telefono ?? ""} error={errores.telefono} />
          <CampoTexto nombre="emailContacto" etiqueta="Email de contacto" tipo="email" autoComplete="email"
            placeholder="El que ven las familias"
            valorInicial={valores.emailContacto ?? ""} error={errores.emailContacto} />
        </div>
        <CampoTexto nombre="sitioWeb" etiqueta="Sitio web (opcional)" tipo="url" placeholder="https://"
          valorInicial={valores.sitioWeb ?? ""} error={errores.sitioWeb} />
      </Grupo>

      <Grupo titulo="Autoridades">
        <CampoTexto nombre="director" etiqueta="Director/a (o rector/a)" placeholder="Nombre y apellido"
          valorInicial={valores.director ?? ""} error={errores.director} />
        <div className={DOS_COLUMNAS}>
          <CampoTexto nombre="vicedirector" etiqueta="Vicedirector/a (opcional)"
            valorInicial={valores.vicedirector ?? ""} error={errores.vicedirector} />
          <CampoTexto nombre="secretario" etiqueta="Secretario/a (opcional)"
            valorInicial={valores.secretario ?? ""} error={errores.secretario} />
        </div>
      </Grupo>

      <Grupo titulo="Reseña">
        <div className="flex flex-col gap-1">
          <label htmlFor="resena" className="text-sm font-medium text-zinc-700">Presentación de la institución (opcional)</label>
          <textarea
            id="resena"
            name="resena"
            rows={4}
            maxLength={2000}
            defaultValue={valores.resena ?? ""}
            aria-invalid={errores.resena ? true : undefined}
            aria-describedby={errores.resena ? "resena-error" : undefined}
            placeholder="Unas líneas sobre la institución: historia, proyecto educativo, lo que la distingue."
            className={`rounded-md border px-3 py-2 text-zinc-900 outline-none placeholder:text-zinc-400 focus:ring-2 ${
              errores.resena ? "border-red-500 focus:ring-red-200" : "border-zinc-300 focus:border-sky-600 focus:ring-sky-100"
            }`}
          />
          {errores.resena && <p id="resena-error" className="text-sm text-red-600">{errores.resena}</p>}
        </div>
      </Grupo>

      <div>
        <Boton cargando={cargando} textoCargando="Guardando...">Guardar cambios</Boton>
      </div>
    </form>
  );
}
