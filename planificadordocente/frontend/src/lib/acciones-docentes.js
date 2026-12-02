"use server";
/**
 * SERVER ACTIONS DE LA SECCIÓN "DOCENTES" (panel de institución)
 * -----------------------------------------------------------------------------
 * Se usan con BotonConfirmar, que llama a la acción como
 * (estadoAnterior, datosFormulario). Acá necesitamos DOS ids (docente y
 * materia), así que la página los "ata" de antemano con .bind():
 *
 *   quitarDeMateria.bind(null, profesorId, cursadaId)
 *
 * Los dos argumentos que agrega BotonConfirmar no hacen falta (alcanzan los
 * ids atados), por eso las funciones no los declaran: JavaScript los ignora.
 *
 * .bind crea una función nueva con los primeros argumentos ya cargados. Next
 * permite hacerlo con Server Actions: los valores atados viajan con el
 * formulario. Ojo: NO son secretos ni confiables (alguien podría cambiarlos);
 * la seguridad la sigue poniendo la API, que verifica que todo sea de esta
 * institución.
 */

import { revalidatePath } from "next/cache";
import { pedirApi } from "@/lib/api";

async function borrar(ruta) {
  const { ok, datos } = await pedirApi(ruta, { metodo: "DELETE" });
  if (!ok) return { error: datos.error ?? "No se pudo completar la acción" };
  // La materia liberada vuelve a mostrar su link en Aulas: redibujamos las dos.
  revalidatePath("/institucion/docentes");
  revalidatePath("/institucion");
  revalidatePath("/institucion/cursos");
  revalidatePath("/institucion/materias");
  return { error: null };
}

export async function quitarDeMateria(profesorId, cursadaId) {
  return borrar(`/institucion/docentes/${Number(profesorId)}/cursadas/${Number(cursadaId)}`);
}

export async function desvincularDocente(profesorId) {
  return borrar(`/institucion/docentes/${Number(profesorId)}`);
}