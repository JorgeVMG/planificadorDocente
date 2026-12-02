"use client";
/**
 * FORMULARIO DE REGISTRO DE DOCENTES
 * -----------------------------------------------------------------------------
 * El registro público es solo para docentes. Las instituciones las da de alta
 * el superadmin desde su panel.
 *
 * `estado` (useActionState) guarda lo que devolvió el servidor: errores por
 * campo, un mensaje general y los valores que el usuario ya había escrito.
 *
 * Prop `siguiente` (opcional): si llegó desde un link de invitación, al crear
 * la cuenta vuelve a ese link en vez de ir al inicio del panel.
 */

import { useActionState } from "react";
import Link from "next/link";
import { registrarse } from "@/lib/acciones-registro";
import CampoTexto from "@/components/ui/CampoTexto";
import Boton from "@/components/ui/Boton";
import Alerta from "@/components/ui/Alerta";

const ESTADO_INICIAL = { intento: 0, valores: {}, errores: {}, mensaje: null };

export default function FormularioRegistro({ siguiente }) {
  const [estado, accion, cargando] = useActionState(registrarse, ESTADO_INICIAL);

  const valores = estado?.valores ?? {};
  const errores = estado?.errores ?? {};

  return (
    // key={estado.intento}: después de cada envío React vuelve a crear el
    // formulario, y así los inputs toman como valor inicial lo que el usuario
    // había escrito (React 19 limpia los formularios al terminar la acción).
    <form key={estado?.intento} action={accion} noValidate className="flex flex-col gap-4">
      {estado?.mensaje && <Alerta>{estado.mensaje}</Alerta>}

      {siguiente && <input type="hidden" name="siguiente" value={siguiente} />}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoTexto nombre="nombre" etiqueta="Nombre" autoComplete="given-name"
          valorInicial={valores.nombre} error={errores.nombre} />
        <CampoTexto nombre="apellido" etiqueta="Apellido" autoComplete="family-name"
          valorInicial={valores.apellido} error={errores.apellido} />
      </div>
      <CampoTexto nombre="dni" etiqueta="DNI (sin puntos)" inputMode="numeric"
        valorInicial={valores.dni} error={errores.dni} />

      <CampoTexto nombre="email" etiqueta="Email" tipo="email" autoComplete="email"
        valorInicial={valores.email} error={errores.email} />
      <CampoTexto nombre="password" etiqueta="Contraseña (mínimo 8 caracteres)" tipo="password"
        autoComplete="new-password" error={errores.password} />
      <CampoTexto nombre="confirmacion" etiqueta="Repetí la contraseña" tipo="password"
        autoComplete="new-password" error={errores.confirmacion} />

      <Boton cargando={cargando} textoCargando="Creando la cuenta...">
        Crear cuenta
      </Boton>

      <p className="text-center text-sm text-zinc-500">
        ¿Ya tenés cuenta?{" "}
        {/* El "siguiente" se conserva si cambia de registro a login */}
        <Link
          href={siguiente ? `/login?siguiente=${encodeURIComponent(siguiente)}` : "/login"}
          className="font-medium text-sky-700 hover:underline"
        >
          Ingresá
        </Link>
      </p>
    </form>
  );
}
