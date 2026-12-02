/**
 * ATAJOS PARA AVISAR ENTRE DOCENTES E INSTITUCIONES
 * -----------------------------------------------------------------------------
 * Resuelven a qué cuenta va el aviso y arman el texto con el nombre del docente
 * y la materia ("Ana Gómez pidió entrar a Matemática · 3° B"); después llaman
 * a notificar(). Igual que notificar(), NUNCA tiran: un aviso que no se pudo
 * crear no hace fallar la acción que ya se hizo.
 *
 * `titulo` es una función que recibe { docente, materia } y devuelve el texto.
 */

import { notificar } from "./notificar.js";
import { usuarioDeInstitucion, usuarioDeProfesor, nombreDeProfesor, datosDeCursada } from "./destinatarios.js";

/** Aviso a la institución de una materia por algo que hizo su docente. */
export async function avisarAInstitucion({ cursadaId, profesorId, actorId = null, tipo, importancia, titulo, mensaje = null, enlace }) {
  try {
    const [cursada, docente] = await Promise.all([datosDeCursada(cursadaId), nombreDeProfesor(profesorId)]);
    if (!cursada) return 0;
    const institucion = await usuarioDeInstitucion(cursada.institucionId);
    return await notificar({
      usuarios: [institucion],
      actorId,
      tipo,
      importancia,
      titulo: titulo({ docente, materia: cursada.materia }),
      mensaje,
      enlace,
    });
  } catch (error) {
    console.error("[notificaciones] no se pudo avisar a la institución:", error.message);
    return 0;
  }
}

/** Aviso a un docente por algo que hizo la institución sobre una materia. */
export async function avisarADocente({ cursadaId, profesorId, actorId = null, tipo, importancia, titulo, mensaje = null, enlace }) {
  try {
    const [cursada, usuario] = await Promise.all([datosDeCursada(cursadaId), usuarioDeProfesor(profesorId)]);
    if (!cursada) return 0;
    return await notificar({
      usuarios: [usuario],
      actorId,
      tipo,
      importancia,
      titulo: titulo({ materia: cursada.materia }),
      mensaje,
      enlace,
    });
  } catch (error) {
    console.error("[notificaciones] no se pudo avisar al docente:", error.message);
    return 0;
  }
}
