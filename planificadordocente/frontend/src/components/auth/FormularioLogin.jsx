"use client";
/**
 * FORMULARIO DE LOGIN
 * -----------------------------------------------------------------------------
 * Único componente "de cliente" del login: necesita estado (errores, cargando).
 * No hace fetch ni guarda tokens: le pasa los datos a la Server Action
 * iniciarSesion, que corre en el servidor.
 */

import { useActionState } from "react";
import { iniciarSesion } from "@/lib/acciones-auth";
import CampoTexto from "@/components/ui/CampoTexto";
import Boton from "@/components/ui/Boton";
import Alerta from "@/components/ui/Alerta";

// Estado inicial: sin errores, sin mensaje.
const ESTADO_INICIAL = { errores: {}, mensaje: null, email: "" };

export default function FormularioLogin({ siguiente }) {
  // useActionState (React 19) conecta el formulario con la Server Action:
  //  - estado:    lo último que devolvió iniciarSesion (errores, mensaje)
  //  - accion:    la función que va en <form action={...}>
  //  - cargando:  true mientras la acción está corriendo en el servidor
  const [estado, accion, cargando] = useActionState(iniciarSesion, ESTADO_INICIAL);

  return (
    // noValidate: desactivamos los globitos nativos del navegador para mostrar
    // nuestros propios mensajes, en castellano y con el mismo estilo.
    <form action={accion} noValidate className="flex flex-col gap-4">
      {estado?.mensaje && <Alerta>{estado.mensaje}</Alerta>}

      {siguiente && <input type="hidden" name="siguiente" value={siguiente} />}

      <CampoTexto
        nombre="email"
        etiqueta="Email"
        tipo="email"
        autoComplete="email"
        required
        // key: cuando cambia el email devuelto, React recrea el input con ese
        // valor. Sin esto, defaultValue solo se aplica la primera vez.
        key={estado?.email}
        valorInicial={estado?.email}
        error={estado?.errores?.email}
        placeholder="nombre@ejemplo.com"
      />

      <CampoTexto
        nombre="password"
        etiqueta="Contraseña"
        tipo="password"
        autoComplete="current-password"
        required
        error={estado?.errores?.password}
        placeholder="••••••••"
      />

      <Boton cargando={cargando} textoCargando="Ingresando...">
        Ingresar
      </Boton>
    </form>
  );
}
