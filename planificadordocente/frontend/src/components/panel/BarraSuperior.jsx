"use client";
/**
 * BARRA SUPERIOR DE LOS PANELES (fija, en todas las páginas)
 * -----------------------------------------------------------------------------
 *   [☰] [M] Mi Agenda Docente · Panel docente          🔔³  (KP) Nombre ▾
 *
 * - ☰: en computadora pliega o despliega el menú lateral; en el celular abre
 *   el panel deslizable. Lo decide MarcoPanel (alTocarMenu).
 * - La campanita solo aparece en los paneles que reciben notificaciones
 *   (docente e institución).
 * - El menú de usuario lleva a "Mi perfil", "Mi cuenta" y "Cerrar sesión".
 */

import Link from "next/link";
import Icono from "@/components/panel/Icono";
import Campanita from "@/components/panel/Campanita";
import MenuUsuario from "@/components/panel/MenuUsuario";

export default function BarraSuperior({
  panel,
  inicio,
  conNotificaciones,
  noLeidas,
  ultima,
  hrefNotificaciones,
  usuario,
  hrefPerfil,
  plegado,
  movilAbierto,
  alTocarMenu,
  botonMenuRef,
}) {
  return (
    <header className="fixed inset-x-0 top-0 z-40 flex h-14 items-center gap-2 bg-tinta px-2 text-white shadow-sm sm:px-3">
      <button ref={botonMenuRef} type="button" onClick={alTocarMenu}
        aria-controls="menu-lateral menu-movil"
        className="rounded-md p-2 text-sky-100 hover:bg-tinta-suave hover:text-white">
        {/* Celular: abre el panel. Computadora: pliega / despliega. */}
        <span className="lg:hidden">
          <Icono nombre="menu" className="size-6" />
          <span className="sr-only">{movilAbierto ? "Cerrar menú" : "Abrir menú"}</span>
        </span>
        <span className="hidden lg:block">
          <Icono nombre={plegado ? "desplegar" : "plegar"} className="size-6" />
          <span className="sr-only">{plegado ? "Desplegar menú" : "Plegar menú"}</span>
        </span>
      </button>

      <Link href={inicio} className="flex min-w-0 items-center gap-2.5">
        <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-lg bg-white font-bold text-tinta">M</span>
        <span className="min-w-0 leading-tight">
          <span className="block truncate font-bold">Mi Agenda Docente</span>
          <span className="hidden text-xs text-sky-100/70 sm:block">Panel {panel.toLowerCase()}</span>
        </span>
      </Link>

      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        {conNotificaciones && <Campanita noLeidas={noLeidas} ultima={ultima} hrefTodas={hrefNotificaciones} />}
        <MenuUsuario usuario={usuario} hrefPerfil={hrefPerfil} />
      </div>
    </header>
  );
}
