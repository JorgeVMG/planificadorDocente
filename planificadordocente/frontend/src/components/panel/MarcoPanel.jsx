"use client";
/**
 * MARCO DE LOS PANELES: barra superior + menú lateral + contenido
 * -----------------------------------------------------------------------------
 * Componente de cliente que junta todo lo que tiene estado:
 *   - menú plegado o no (computadora) — se recuerda en la cookie menu_lateral,
 *     que LayoutPanel lee en el servidor: la página llega ya con el ancho
 *     correcto, sin que el menú se abra y se cierre al cargar;
 *   - panel deslizable del celular abierto o no;
 *   - notificaciones en vivo (useNotificacionesEnVivo): un solo hook para la
 *     campanita, el aviso emergente y el anuncio a lectores de pantalla.
 * Si el servidor manda otro número de no leídas (noLeidasIniciales), el hook
 * lo adopta sin remontar nada (el contenido de la página conserva su estado).
 */

import { useCallback, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { COOKIE_MENU } from "@/lib/panel";
import BarraSuperior from "@/components/panel/BarraSuperior";
import MenuLateral from "@/components/panel/MenuLateral";
import AvisoEmergente from "@/components/panel/AvisoEmergente";
import useNotificacionesEnVivo from "@/components/panel/useNotificacionesEnVivo";

const UN_ANIO = 60 * 60 * 24 * 365;

export default function MarcoPanel({
  menu,
  panel,
  usuario,
  conNotificaciones = false,
  noLeidasIniciales = 0,
  hrefNotificaciones = null,
  hrefPerfil = null,
  menuPlegado = false,
  children,
}) {
  const ruta = usePathname();
  const { noLeidas, ultima } = useNotificacionesEnVivo({ inicial: noLeidasIniciales, ruta, activo: conNotificaciones });
  const [plegado, setPlegado] = useState(menuPlegado);
  const [movilAbierto, setMovilAbierto] = useState(false);
  const botonMenu = useRef(null);
  const cerrarMovil = useCallback(() => setMovilAbierto(false), []);

  const alTocarMenu = () => {
    // El mismo botón hace dos cosas según el ancho de la pantalla.
    if (window.matchMedia("(min-width: 1024px)").matches) {
      const nuevo = !plegado;
      setPlegado(nuevo);
      document.cookie = `${COOKIE_MENU}=${nuevo ? "plegado" : "abierto"}; path=/; max-age=${UN_ANIO}; SameSite=Lax`;
    } else {
      setMovilAbierto((abierto) => !abierto);
    }
  };

  return (
    <div className="flex min-h-full flex-1 flex-col bg-hoja">
      <BarraSuperior
        panel={panel}
        inicio={menu.trabajo[0]?.href ?? "/"}
        conNotificaciones={conNotificaciones}
        noLeidas={noLeidas}
        ultima={ultima}
        hrefNotificaciones={hrefNotificaciones}
        usuario={usuario}
        hrefPerfil={hrefPerfil}
        plegado={plegado}
        movilAbierto={movilAbierto}
        alTocarMenu={alTocarMenu}
        botonMenuRef={botonMenu}
      />
      <MenuLateral menu={menu} ruta={ruta} plegado={plegado} movilAbierto={movilAbierto} alCerrarMovil={cerrarMovil} botonMenuRef={botonMenu} />

      {/* pt-14 = alto de la barra; lg:pl-64 / lg:pl-16 = ancho del menú abierto / plegado;
          lg:px-6 = aire entre el menú y el contenido. @container: las páginas reparten
          sus columnas según el espacio que les queda (@4xl:, @5xl:...), no según la ventana. */}
      <div className={`flex flex-1 flex-col pt-14 transition-[padding] duration-200 ${plegado ? "lg:pl-16" : "lg:pl-64"}`}>
        <div className="@container flex flex-1 flex-col lg:px-6">{children}</div>
      </div>

      {/* Aviso emergente cuando llega una notificación en vivo (key: cada una arranca su reloj). */}
      {conNotificaciones && ultima && <AvisoEmergente key={ultima.llegada} aviso={ultima} />}
      {/* Para lectores de pantalla: la región está SIEMPRE montada y solo cambia
          su texto, así se anuncia cada aviso nuevo. */}
      {conNotificaciones && (
        <div role="status" aria-live="polite" className="sr-only">
          {ultima?.titulo ? `Nueva notificación: ${ultima.titulo}` : ""}
        </div>
      )}
    </div>
  );
}
