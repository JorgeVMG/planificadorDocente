"use client";
/**
 * MENÚ LATERAL DE LOS PANELES (solo las secciones de trabajo)
 * -----------------------------------------------------------------------------
 * Lo personal (notificaciones, perfil, cuenta, cerrar sesión) está en la barra
 * superior. Acá van las secciones de MENU_POR_TIPO.
 *
 * - Computadora (≥ 1024 px): fijo a la izquierda, debajo de la barra, color
 *   "tinta". Abierto (w-64) muestra ícono y nombre; plegado (w-16) queda una
 *   franja de íconos, cada uno con su nombre en title/aria-label. La sección
 *   activa es una pestaña del color de la hoja que se une con el contenido,
 *   como los separadores de una agenda (.pestana-activa en globals.css).
 * - Celular y tablet: un panel deslizable que abre el ☰ de la barra.
 *
 * El estado (plegado / panel del celular abierto) lo maneja MarcoPanel.
 */

import { useEffect, useRef } from "react";
import Link from "next/link";
import Icono from "@/components/panel/Icono";

/**
 * Una sección está activa si es la página actual o una de sus subpáginas.
 * Las de `exacta: true` (el inicio de cada panel) solo en su propia página:
 * si no, /institucion/solicitudes resaltaría a la vez "Cursos" y "Solicitudes".
 */
const estaActiva = (item, ruta) => ruta === item.href || (!item.exacta && ruta.startsWith(`${item.href}/`));

function Seccion({ item, ruta, conPestana, plegado = false, alElegir }) {
  const activa = estaActiva(item, ruta);

  if (item.proximamente) {
    return (
      <span aria-disabled="true" title={plegado ? `${item.etiqueta} (pronto)` : undefined}
        className={`flex items-center gap-3 rounded-lg py-2.5 text-sky-100/40 ${plegado ? "justify-center px-0" : "px-3"}`}>
        <Icono nombre={item.icono} />
        {plegado ? <span className="sr-only">{item.etiqueta} (pronto)</span> : (
          <>
            {item.etiqueta}
            <span className="ml-auto text-xs">Pronto</span>
          </>
        )}
      </span>
    );
  }

  return (
    <Link
      href={item.href}
      onClick={alElegir}
      aria-current={activa ? "page" : undefined}
      aria-label={plegado ? item.etiqueta : undefined}
      title={plegado ? item.etiqueta : undefined}
      className={`flex items-center gap-3 py-2.5 text-[15px] transition-colors ${plegado ? "justify-center px-0" : "pl-3 pr-3"} ${
        activa
          ? conPestana
            ? "pestana-activa -mr-3 rounded-l-xl font-semibold"
            : "rounded-lg bg-white/12 font-semibold text-white"
          : "rounded-lg text-sky-100/85 hover:bg-tinta-suave hover:text-white"
      }`}
    >
      <Icono nombre={item.icono} className={`size-5 shrink-0 ${activa ? "" : "opacity-80"}`} />
      {!plegado && <span className="truncate">{item.etiqueta}</span>}
    </Link>
  );
}

function ListaSecciones({ menu, ruta, conPestana, plegado, alElegir }) {
  return (
    <nav aria-label="Secciones" className="flex flex-col gap-4 px-3 py-5">
      <ul className="flex flex-col gap-1">
        {menu.trabajo.map((item) => (
          <li key={item.href}>
            <Seccion item={item} ruta={ruta} conPestana={conPestana} plegado={plegado} alElegir={alElegir} />
          </li>
        ))}
      </ul>
      {menu.cuenta.length > 0 && (
        <ul className="flex flex-col gap-1 border-t border-white/10 pt-4">
          {menu.cuenta.map((item) => (
            <li key={item.href}>
              <Seccion item={item} ruta={ruta} conPestana={conPestana} plegado={plegado} alElegir={alElegir} />
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}

export default function MenuLateral({ menu, ruta, plegado, movilAbierto, alCerrarMovil, botonMenuRef }) {
  const panelMovil = useRef(null);

  // Panel del celular abierto: Escape lo cierra, la página de atrás no se
  // desplaza y el foco entra al panel (y vuelve al botón ☰ al cerrarlo).
  useEffect(() => {
    if (!movilAbierto) return;
    const boton = botonMenuRef?.current;
    const alApretarTecla = (e) => e.key === "Escape" && alCerrarMovil();
    document.addEventListener("keydown", alApretarTecla);
    const desborde = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelMovil.current?.querySelector("a, button")?.focus();
    return () => {
      document.removeEventListener("keydown", alApretarTecla);
      document.body.style.overflow = desborde;
      boton?.focus();
    };
  }, [movilAbierto, alCerrarMovil, botonMenuRef]);

  return (
    <>
      {/* Computadora: menú fijo debajo de la barra, abierto o plegado */}
      <aside id="menu-lateral"
        className={`fixed bottom-0 left-0 top-14 z-30 hidden overflow-y-auto overflow-x-hidden bg-tinta transition-[width] duration-200 lg:block ${
          plegado ? "w-16" : "w-64"
        }`}>
        <ListaSecciones menu={menu} ruta={ruta} conPestana plegado={plegado} />
      </aside>

      {/* Celular y tablet: panel deslizable */}
      {movilAbierto && (
        <div className="fixed inset-0 top-14 z-40 lg:hidden">
          <div className="absolute inset-0 bg-tinta/50" onClick={alCerrarMovil} aria-hidden="true" />
          <div ref={panelMovil} id="menu-movil" role="dialog" aria-modal="true" aria-label="Menú"
            className="absolute inset-y-0 left-0 w-72 max-w-[85vw] overflow-y-auto bg-tinta shadow-2xl motion-safe:animate-[entrar_160ms_ease-out]">
            <ListaSecciones menu={menu} ruta={ruta} alElegir={alCerrarMovil} />
          </div>
        </div>
      )}
    </>
  );
}
