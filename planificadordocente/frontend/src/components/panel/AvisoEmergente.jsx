"use client";
/**
 * AVISO EMERGENTE: "llegó una notificación nueva" (abajo a la derecha, 6 s)
 * -----------------------------------------------------------------------------
 * Lo muestra MarcoPanel cuando la conexión en vivo trae una notificación.
 * Se monta con key={aviso.llegada}: cada aviso nuevo arranca su propio reloj.
 * Es solo visual: el anuncio para lectores de pantalla lo hace la región
 * aria-live que MarcoPanel tiene siempre montada.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import Icono from "@/components/panel/Icono";

const DURACION_MS = 6000;

export default function AvisoEmergente({ aviso }) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const reloj = setTimeout(() => setVisible(false), DURACION_MS);
    return () => clearTimeout(reloj);
  }, []);

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 w-[min(24rem,calc(100vw-2rem))]">
      {visible && aviso?.titulo && (
        <div className="pointer-events-auto flex items-start gap-3 rounded-xl bg-tinta p-4 text-white shadow-2xl motion-safe:animate-[entrar_160ms_ease-out]">
          <Icono nombre="campana" className="mt-0.5 size-5 shrink-0 text-amber-300" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Nueva notificación</p>
            <p className="text-sm text-sky-100">{aviso.titulo}</p>
            {aviso.enlace && (
              <Link href={aviso.enlace} onClick={() => setVisible(false)} className="mt-1 inline-block text-sm text-amber-300 underline underline-offset-4">
                Ver
              </Link>
            )}
          </div>
          <button type="button" onClick={() => setVisible(false)} className="rounded-md p-1 text-sky-100 hover:bg-tinta-suave">
            <Icono nombre="cerrar" className="size-4" />
            <span className="sr-only">Cerrar aviso</span>
          </button>
        </div>
      )}
    </div>
  );
}
