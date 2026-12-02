"use client";
/**
 * FORMULARIO DE ALTA DE INSTITUCIÓN (superadmin)
 * -----------------------------------------------------------------------------
 * Crea la cuenta con la que va a ingresar el departamento de la institución
 * (email + contraseña inicial) y los datos del establecimiento.
 */

import { useActionState } from "react";
import { crearInstitucion } from "@/lib/acciones-plataforma";
import CampoTexto from "@/components/ui/CampoTexto";
import CampoSelector from "@/components/ui/CampoSelector";
import Boton from "@/components/ui/Boton";
import Alerta from "@/components/ui/Alerta";

const ESTADO_INICIAL = { intento: 0, valores: {}, errores: {}, mensaje: null, exito: null };

const OPCIONES_GESTION = [
  { valor: "publica", etiqueta: "Pública" },
  { valor: "privada", etiqueta: "Privada" },
];

const OPCIONES_NIVEL = [
  { valor: "primario", etiqueta: "Primario" },
  { valor: "secundario", etiqueta: "Secundario" },
  { valor: "tecnico", etiqueta: "Técnico" },
  { valor: "superior", etiqueta: "Terciario" },
  { valor: "universitario", etiqueta: "Universitario" },
];

export default function FormularioInstitucion() {
  const [estado, accion, cargando] = useActionState(crearInstitucion, ESTADO_INICIAL);

  const valores = estado?.valores ?? {};
  const errores = estado?.errores ?? {};

  return (
    // key={estado.intento}: React vuelve a crear el formulario después de cada
    // envío; con error conserva lo escrito, con éxito queda en blanco.
    <form key={estado?.intento} action={accion} noValidate className="flex flex-col gap-4">
      {estado?.exito && <Alerta tipo="info">{estado.exito}</Alerta>}
      {estado?.mensaje && <Alerta>{estado.mensaje}</Alerta>}

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 text-sm font-semibold text-zinc-900">Establecimiento</legend>
        <CampoTexto nombre="nombre" etiqueta="Nombre" placeholder="Ej.: EPET N° 20"
          valorInicial={valores.nombre} error={errores.nombre} />
        <div className="grid grid-cols-2 gap-3">
          <CampoSelector nombre="gestion" etiqueta="Gestión" opciones={OPCIONES_GESTION} textoVacio="Elegí"
            valorInicial={valores.gestion} error={errores.gestion} />
          <CampoSelector nombre="nivel" etiqueta="Nivel" opciones={OPCIONES_NIVEL} textoVacio="Elegí"
            valorInicial={valores.nivel} error={errores.nivel} />
        </div>
        <CampoTexto nombre="cue" etiqueta="CUE (opcional)" inputMode="numeric"
          valorInicial={valores.cue} error={errores.cue} />
        <CampoTexto nombre="direccion" etiqueta="Dirección (opcional)"
          valorInicial={valores.direccion} error={errores.direccion} />
        <CampoTexto nombre="telefono" etiqueta="Teléfono (opcional)" tipo="tel"
          valorInicial={valores.telefono} error={errores.telefono} />
      </fieldset>

      {/* Separador visual entre los dos bloques (un <legend> no se lleva bien con bordes) */}
      <div className="border-t border-zinc-200" />

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 text-sm font-semibold text-zinc-900">Acceso de la institución</legend>
        <CampoTexto nombre="email" etiqueta="Email de ingreso" tipo="email" autoComplete="off"
          valorInicial={valores.email} error={errores.email} />
        <CampoTexto nombre="password" etiqueta="Contraseña inicial (mínimo 8)" tipo="password"
          autoComplete="new-password" error={errores.password} />
      </fieldset>

      <Boton cargando={cargando} textoCargando="Dando de alta...">
        Dar de alta
      </Boton>
    </form>
  );
}