/**
 * ÍCONOS DEL MENÚ (SVG en línea, sin librerías)
 * -----------------------------------------------------------------------------
 * Trazos de 1.8 sobre una grilla de 24: se ven bien a 20 px. Son decorativos
 * (aria-hidden): el texto de cada sección ya dice qué es.
 */

const TRAZOS = {
  casa: "M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z",
  calendario: "M5 6.5h14a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7.5a1 1 0 0 1 1-1zM4 10.5h16M8.5 4v4M15.5 4v4M8 14h2.5M13.5 14H16M8 17h2.5",
  megafono: "M4 10v4a1 1 0 0 0 1 1h2l6 4V5L7 9H5a1 1 0 0 0-1 1zM16.5 9a4 4 0 0 1 0 6M7.5 15l1 4.5",
  // Licencia: un calendario con un tramo marcado (los días de la licencia).
  licencia: "M5 6.5h14a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7.5a1 1 0 0 1 1-1zM4 10.5h16M8.5 4v4M15.5 4v4M7.5 15h9M7.5 15v2.5M16.5 15v2.5",
  examen: "M8 4.5H6a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5.5a1 1 0 0 0-1-1h-2M9 3.5h6v2.5H9zM8.5 11l1.5 1.5 2.5-2.5M8.5 16.5l1.5 1.5 2.5-2.5M14.5 11.5H16M14.5 17H16",
  campana: "M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 1.5h-15zM10 20.5a2.2 2.2 0 0 0 4 0",
  persona: "M12 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5 20a7 7 0 0 1 14 0",
  libro: "M5 5.5A1.5 1.5 0 0 1 6.5 4H19v14H6.5A1.5 1.5 0 0 0 5 19.5zM5 19.5A1.5 1.5 0 0 0 6.5 21H19M9 8h6",
  bandeja: "M4 13.5 6.5 5h11l2.5 8.5V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 13.5h4.5l1.5 2.5h4l1.5-2.5H20",
  personas: "M9 11.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3.5 19.5a5.5 5.5 0 0 1 11 0M16 5.8a3 3 0 0 1 0 5.6M17.5 14.3a5.5 5.5 0 0 1 3 5.2",
  edificio: "M5 20V6l7-3 7 3v14M3 20h18M9 9h1M14 9h1M9 13h1M14 13h1M10.5 20v-3.5h3V20",
  salir: "M14 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 16l-4-4 4-4M6 12h9",
  lista: "M9 7h10.5M9 12h10.5M9 17h10.5M4.5 6h1.5v2H4.5zM4.5 11h1.5v2H4.5zM4.5 16h1.5v2H4.5z",
  menu: "M4 7h16M4 12h16M4 17h16",
  cerrar: "M6 6l12 12M18 6 6 18",
  candado: "M7.5 11V8a4.5 4.5 0 0 1 9 0v3M5.5 11h13a1 1 0 0 1 1 1v7.5a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1V12a1 1 0 0 1 1-1zM12 15v2.5",
  plegar: "M4 5h16v14H4zM9 5v14M15.5 9.5 13 12l2.5 2.5",
  desplegar: "M4 5h16v14H4zM9 5v14M13 9.5l2.5 2.5-2.5 2.5",
};

export default function Icono({ nombre, className = "size-5" }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={TRAZOS[nombre] ?? ""} />
    </svg>
  );
}
