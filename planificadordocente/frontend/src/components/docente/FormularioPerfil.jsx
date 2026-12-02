"use client";
/**
 * FORMULARIO DE DATOS PERSONALES DEL DOCENTE (sección de "Mi cuenta", /cuenta)
 * -----------------------------------------------------------------------------
 * `perfil` (lo que vino de la API) es el valor inicial. Después de cada envío,
 * el formulario se vuelve a dibujar (key) con lo que devolvió la acción: lo
 * escrito si hubo errores, o lo guardado si salió bien.
 *
 * DNI y email se muestran pero no se editan: identifican a la persona y a su
 * cuenta.
 */

import { useActionState } from "react";
import { guardarPerfil } from "@/lib/acciones-perfil";
import CampoTexto from "@/components/ui/CampoTexto";
import Boton from "@/components/ui/Boton";
import Alerta from "@/components/ui/Alerta";

export default function FormularioPerfil({ perfil }) {
  const [estado, accion, cargando] = useActionState(guardarPerfil, {
    intento: 0,
    valores: perfil,
    errores: {},
    mensaje: null,
  });
  const valores = estado?.valores ?? {};
  const errores = estado?.errores ?? {};
  const cargosVista = (valores.cargos ?? perfil.cargos ?? []).map((cargo) => ({
    ...perfil.cargos?.find((original) => original.id === cargo.id),
    ...cargo,
  }));

  return (
    <form key={estado?.intento} action={accion} noValidate className="flex flex-col gap-4">
      {estado?.mensaje && <Alerta>{estado.mensaje}</Alerta>}
      {estado?.exito && <Alerta tipo="info">Tus datos quedaron guardados.</Alerta>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoTexto nombre="nombre" etiqueta="Nombre" autoComplete="given-name"
          valorInicial={valores.nombre} error={errores.nombre} />
        <CampoTexto nombre="apellido" etiqueta="Apellido" autoComplete="family-name"
          valorInicial={valores.apellido} error={errores.apellido} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* readOnly: se ve pero no se edita. La acción ni siquiera lo lee (no está en CAMPOS). */}
        <CampoTexto nombre="dni-solo-lectura" etiqueta="DNI" valorInicial={perfil.dni} readOnly
          className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-zinc-500" />
        <CampoTexto nombre="email-solo-lectura" etiqueta="Email" valorInicial={perfil.email} readOnly
          className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-zinc-500" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoTexto nombre="telefono" etiqueta="Teléfono (opcional)" tipo="tel" autoComplete="tel"
          valorInicial={valores.telefono ?? ""} error={errores.telefono} />
        <CampoTexto nombre="fechaNacimiento" etiqueta="Fecha de nacimiento (opcional)" tipo="date"
          valorInicial={valores.fechaNacimiento ?? ""} error={errores.fechaNacimiento} />
      </div>

      <CampoTexto nombre="titulo" etiqueta="Título docente (opcional)" placeholder="Ej.: Profesor de Matemática"
        valorInicial={valores.titulo ?? ""} error={errores.titulo} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_8rem]">
        <CampoTexto nombre="domicilio" etiqueta="Calle (opcional)" autoComplete="address-line1"
          valorInicial={valores.domicilio ?? ""} error={errores.domicilio} />
        <CampoTexto nombre="domicilioNumero" etiqueta="Número" autoComplete="address-line2"
          valorInicial={valores.domicilioNumero ?? ""} error={errores.domicilioNumero} />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoTexto nombre="localidad" etiqueta="Localidad (opcional)" autoComplete="address-level2"
          valorInicial={valores.localidad ?? ""} error={errores.localidad} />
        <CampoTexto nombre="provincia" etiqueta="Provincia (opcional)" autoComplete="address-level1"
          valorInicial={valores.provincia ?? ""} error={errores.provincia} />
      </div>

      <CampoTexto nombre="numeroEmpleado" etiqueta="Número de empleado (opcional)" placeholder="Podés completarlo cuando te lo asignen"
        valorInicial={valores.numeroEmpleado ?? ""} error={errores.numeroEmpleado} />

      <fieldset className="flex flex-col gap-4 border-t border-zinc-200 pt-5">
        <legend className="text-lg font-semibold text-zinc-900">Cargos para la declaración jurada</legend>
        <p className="text-sm text-zinc-500">Indicá cuándo empezaste cada curso y tu situación de revista. Las horas cátedra se calculan con los horarios cargados.</p>
        {cargosVista.length === 0 ? (
          <p className="text-sm text-zinc-600">Todavía no tenés cursos asignados.</p>
        ) : cargosVista.map((cargo, indice) => (
          <section key={cargo.id} className="rounded-lg border border-zinc-200 p-4">
            <input type="hidden" name="cargoId" value={cargo.id} />
            <h3 className="font-medium text-zinc-900">{cargo.institucion} · {cargo.materia} · {cargo.curso}</h3>
            <p className="mb-3 text-sm text-zinc-500">{cargo.horasCatedra ? `${String(cargo.horasCatedra).replace(".", ",")} horas cátedra semanales` : "Sin horarios cargados"} · {cargo.anioLectivo}</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <CampoTexto nombre={`fechaInicio-${cargo.id}`} etiqueta="Fecha de inicio" tipo="date"
                valorInicial={cargo.fechaInicio ?? ""} error={errores[`cargos.${indice}.fechaInicio`]} />
              <div className="flex flex-col gap-1">
                <label htmlFor={`situacionRevista-${cargo.id}`} className="text-sm font-medium text-zinc-700">Situación de revista</label>
                <select id={`situacionRevista-${cargo.id}`} name={`situacionRevista-${cargo.id}`} defaultValue={cargo.situacionRevista ?? ""}
                  aria-invalid={errores[`cargos.${indice}.situacionRevista`] ? true : undefined}
                  className="rounded-md border border-zinc-300 px-3 py-2 text-zinc-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100">
                  <option value="">Seleccioná una opción</option>
                  <option value="titular">Titular</option>
                  <option value="interino">Interino/a</option>
                  <option value="suplente">Suplente</option>
                </select>
                {errores[`cargos.${indice}.situacionRevista`] && <p className="text-sm text-red-600">{errores[`cargos.${indice}.situacionRevista`]}</p>}
              </div>
            </div>
          </section>
        ))}
      </fieldset>

      <div>
        <Boton cargando={cargando} textoCargando="Guardando...">Guardar cambios</Boton>
      </div>
    </form>
  );
}
