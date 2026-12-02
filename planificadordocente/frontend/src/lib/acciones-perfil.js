"use server";
/**
 * SERVER ACTION: GUARDAR LOS DATOS PERSONALES DEL DOCENTE (en "Mi cuenta")
 * -----------------------------------------------------------------------------
 * Manda el perfil completo a PUT /docente/perfil. Si cambió el nombre, la barra
 * de navegación tiene que mostrarlo: revalidatePath("/", "layout") invalida
 * TODAS las páginas y layouts, no solo /cuenta.
 */

import { revalidatePath } from "next/cache";
import { pedirApi, erroresPorCampo } from "@/lib/api";

const CAMPOS = ["nombre", "apellido", "telefono", "domicilio", "domicilioNumero", "localidad", "provincia", "titulo", "fechaNacimiento", "numeroEmpleado"];

export async function guardarPerfil(estadoAnterior, datosFormulario) {
  const intento = (estadoAnterior?.intento ?? 0) + 1;
  const valores = {};
  for (const campo of CAMPOS) valores[campo] = String(datosFormulario.get(campo) ?? "").trim();
  const ids = datosFormulario.getAll("cargoId").map(Number);
  valores.cargos = ids.map((id) => ({
    id,
    fechaInicio: String(datosFormulario.get(`fechaInicio-${id}`) ?? "").trim(),
    situacionRevista: String(datosFormulario.get(`situacionRevista-${id}`) ?? "").trim(),
  }));

  const { ok, datos } = await pedirApi("/docente/perfil", { metodo: "PUT", cuerpo: valores });

  if (!ok) {
    const errores = erroresPorCampo(datos);
    return { intento, valores, errores, mensaje: Object.keys(errores).length > 0 ? null : datos.error };
  }

  revalidatePath("/", "layout");
  return { intento, valores: datos.perfil, errores: {}, exito: true };
}
