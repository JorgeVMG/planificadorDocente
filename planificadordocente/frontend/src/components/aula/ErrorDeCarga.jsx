/**
 * PANTALLA DE ERROR DE UNA PÁGINA DEL AULA
 * -----------------------------------------------------------------------------
 * Cuando la API no devuelve la materia (no existe, no es del docente, o la API
 * está apagada) se muestra esto en lugar de la página.
 * respuesta = lo que devuelve pedirApi(): { status, datos }.
 */

import Link from "next/link";
import Alerta from "@/components/ui/Alerta";

export default function ErrorDeCarga({ respuesta }) {
  const mensaje =
    respuesta.status === 404
      ? "No se encontró la materia o no tenés acceso a ella."
      : respuesta.datos?.error ?? "No se pudo cargar la información.";

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-4 py-8">
      <Alerta>{mensaje}</Alerta>
      <Link href="/docente/cursadas" className="text-sm font-medium text-sky-700 hover:underline">
        ← Volver a mis aulas
      </Link>
    </main>
  );
}

/** Los id de la URL tienen que ser enteros positivos ("12"). Cualquier otra cosa no existe. */
export const esIdValido = (texto) => /^[1-9]\d{0,9}$/.test(texto);
