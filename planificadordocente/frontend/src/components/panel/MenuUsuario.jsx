"use client";
/**
 * MENÚ DE USUARIO (barra superior, a la derecha)
 * -----------------------------------------------------------------------------
 * Un círculo con las iniciales (y el nombre, en pantallas medianas o más).
 * Al tocarlo se abre un desplegable con:
 *   - el nombre y el email,
 *   - "Mi perfil" → los datos de /cuenta (docente o institución; el superadmin no tiene),
 *   - "Mi cuenta" → la contraseña, en /cuenta,
 *   - "Cerrar sesión" (Server Action en un formulario: funciona aunque falle
 *     el JavaScript del navegador).
 * Se cierra con Escape (el foco vuelve al botón), con un clic afuera o al elegir.
 */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { cerrarSesion } from "@/lib/acciones-auth";
import { iniciales } from "@/lib/panel";
import Icono from "@/components/panel/Icono";

const OPCION = "flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900";

export default function MenuUsuario({ usuario, hrefPerfil = null }) {
  const [abierto, setAbierto] = useState(false);
  const contenedor = useRef(null);
  const boton = useRef(null);
  const cerrar = () => setAbierto(false);

  useEffect(() => {
    if (!abierto) return;
    const alApretarTecla = (e) => {
      if (e.key === "Escape") {
        setAbierto(false);
        boton.current?.focus();
      }
    };
    const alClickear = (e) => {
      if (!contenedor.current?.contains(e.target)) setAbierto(false);
    };
    document.addEventListener("keydown", alApretarTecla);
    document.addEventListener("mousedown", alClickear);
    return () => {
      document.removeEventListener("keydown", alApretarTecla);
      document.removeEventListener("mousedown", alClickear);
    };
  }, [abierto]);

  return (
    <div ref={contenedor} className="relative">
      <button ref={boton} type="button" onClick={() => setAbierto((a) => !a)} aria-expanded={abierto} aria-haspopup="true"
        aria-label={`Cuenta de ${usuario.nombre}`}
        className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2 text-sky-100 hover:bg-tinta-suave hover:text-white">
        <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-sky-100 text-xs font-bold text-tinta">
          {iniciales(usuario.nombre)}
        </span>
        <span className="hidden max-w-40 truncate text-sm sm:block">{usuario.nombre}</span>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 opacity-70" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {abierto && (
        <div className="fixed right-2 top-16 z-50 w-[min(18rem,calc(100vw-1rem))] rounded-xl border border-zinc-200 bg-white p-2 text-zinc-900 shadow-2xl motion-safe:animate-[aparecer_120ms_ease-out]">
          <div className="border-b border-zinc-100 px-3 pb-3 pt-1">
            <p className="truncate font-semibold">{usuario.nombre}</p>
            <p className="truncate text-sm text-zinc-500">{usuario.email}</p>
          </div>
          <div className="flex flex-col gap-0.5 pt-2">
            {hrefPerfil && (
              <Link href={hrefPerfil} onClick={cerrar} className={OPCION}>
                <Icono nombre="persona" className="size-4" />
                Mi perfil
              </Link>
            )}
            <Link href="/cuenta#contrasena" onClick={cerrar} className={OPCION}>
              <Icono nombre="candado" className="size-4" />
              Mi cuenta
            </Link>
            <form action={cerrarSesion} className="mt-1 border-t border-zinc-100 pt-1">
              <button type="submit" className={OPCION}>
                <Icono nombre="salir" className="size-4" />
                Cerrar sesión
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
