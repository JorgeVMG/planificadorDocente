"use server";
/**
 * SERVER ACTIONS DE "MIS AUSENCIAS" (docente)
 * -----------------------------------------------------------------------------
 *   registrarAusencia  → formulario con useActionState
 *   marcarRecuperada   → botón dentro de un <form> común (id y valor atados con .bind)
 *   eliminarAusencia   → BotonConfirmar (id en el input hidden)
 */

import { revalidatePath } from "next/cache";
import { pedirApi, erroresPorCampo } from "@/lib/api";

const RUTA = "/docente/ausencias";

function redibujar() {
  revalidatePath(RUTA);
  // Registrar o borrar una ausencia puede publicar o quitar un aviso del mural.
  revalidatePath("/docente/cursadas/[id]/mural", "page");
}

export async function registrarAusencia(estadoAnterior, datosFormulario) {
  const intento = (estadoAnterior?.intento ?? 0) + 1;
  const leer = (campo) => String(datosFormulario.get(campo) ?? "").trim();

  const valores = {
    cursadaId: leer("cursadaId"),
    fecha: leer("fecha"),
    motivo: leer("motivo"),
    detalle: leer("detalle"),
    contenidosPendientes: leer("contenidosPendientes"),
    // Una casilla marcada llega como "on"; desmarcada, no llega.
    avisarEnMural: datosFormulario.get("avisarEnMural") === "on",
  };

  const { ok, datos } = await pedirApi("/docente/ausencias", { metodo: "POST", cuerpo: valores });

  if (!ok) {
    const errores = erroresPorCampo(datos);
    return { intento, valores, errores, mensaje: Object.keys(errores).length > 0 ? null : datos.error };
  }

  redibujar();
  return {
    intento,
    valores: {},
    errores: {},
    mensaje: null,
    exito: valores.avisarEnMural ? "Ausencia registrada y avisada en el mural del curso." : "Ausencia registrada.",
  };
}

/** Uso: <form action={marcarRecuperada.bind(null, id, true)}> — formData no se usa. */
export async function marcarRecuperada(ausenciaId, recuperada) {
  await pedirApi(`/docente/ausencias/${ausenciaId}`, { metodo: "PATCH", cuerpo: { recuperada } });
  redibujar();
}

export async function eliminarAusencia(estadoAnterior, datosFormulario) {
  const { ok, datos } = await pedirApi(`/docente/ausencias/${datosFormulario.get("id")}`, { metodo: "DELETE" });
  if (!ok) return { error: datos.error ?? "No se pudo eliminar" };
  redibujar();
  return { error: null };
}
