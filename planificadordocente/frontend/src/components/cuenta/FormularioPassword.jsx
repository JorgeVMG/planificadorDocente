"use client";
/**
 * FORMULARIO DE CAMBIO DE CONTRASEÑA
 * -----------------------------------------------------------------------------
 * Permite al usuario cambiar su contraseña actual.
 * Si es obligatorio (contraseña temporal), la Server Action redirige a su panel.
 */

import { useActionState } from "react";
import { cambiarPassword } from "@/lib/acciones-cuenta";
import CampoTexto from "@/components/ui/CampoTexto";
import Boton from "@/components/ui/Boton";
import Alerta from "@/components/ui/Alerta";

export default function FormularioPassword({ obligatorio }) {
  const [estado, accion, cargando] = useActionState(cambiarPassword, {
    intento: 0,
    errores: {},
    mensaje: null,
  });

  const errores = estado?.errores ?? {};

  return (
    <form key={estado?.intento} action={accion} noValidate className="flex flex-col gap-4">
      {estado?.mensaje && <Alerta>{estado.mensaje}</Alerta>}
      {estado?.exito && <Alerta tipo="info">Tu contraseña se actualizó correctamente.</Alerta>}

      <input type="hidden" name="obligatorio" value={obligatorio ? "1" : "0"} />

      <CampoTexto
        nombre="passwordActual"
        etiqueta="Contraseña actual"
        tipo="password"
        autoComplete="current-password"
        required
        error={errores.passwordActual}
      />

      <CampoTexto
        nombre="passwordNueva"
        etiqueta="Nueva contraseña"
        tipo="password"
        autoComplete="new-password"
        required
        error={errores.passwordNueva}
      />

      <CampoTexto
        nombre="confirmacion"
        etiqueta="Confirmar nueva contraseña"
        tipo="password"
        autoComplete="new-password"
        required
        error={errores.confirmacion}
      />

      <div>
        <Boton cargando={cargando} textoCargando="Actualizando...">
          {obligatorio ? "Guardar y continuar" : "Cambiar contraseña"}
        </Boton>
      </div>
    </form>
  );
}
