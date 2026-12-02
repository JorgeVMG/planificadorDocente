/**
 * MENÚ DE CADA PANEL
 * -----------------------------------------------------------------------------
 * Qué secciones ve cada tipo de cuenta en el menú lateral. Un solo lugar:
 * cuando se programe una sección nueva, se agrega acá y aparece en el menú.
 *
 * Cada panel tiene dos grupos, que el menú separa con una línea:
 *   trabajo → lo del día a día
 *   cuenta  → secciones personales extra (hoy ninguna)
 * Las notificaciones, "Mi perfil", "Mi cuenta" y "Cerrar sesión" no van acá:
 * están en la barra superior (campanita y menú de usuario), igual para todos.
 *
 * Campos de cada sección:
 *   icono        nombre de un ícono de components/panel/Icono.jsx
 *   exacta       solo se marca activa en su propia página (los "inicio")
 *   contador     "notificaciones" → muestra las no leídas al lado
 *   proximamente se muestra deshabilitada con la etiqueta "Pronto"
 */

export const MENU_POR_TIPO = {
  superadmin: {
    trabajo: [
      { etiqueta: "Instituciones", href: "/plataforma", exacta: true, icono: "edificio" },
      { etiqueta: "Materias", href: "/plataforma/materias", icono: "libro" },
    ],
    cuenta: [],
  },
  institucion: {
    trabajo: [
      { etiqueta: "Inicio", href: "/institucion", exacta: true, icono: "casa" },
      { etiqueta: "Calendario", href: "/institucion/calendario", icono: "calendario" },
      { etiqueta: "Cursos", href: "/institucion/cursos", icono: "libro" },
      { etiqueta: "Materias", href: "/institucion/materias", icono: "lista" },
      { etiqueta: "Solicitudes", href: "/institucion/solicitudes", icono: "bandeja" },
      { etiqueta: "Docentes", href: "/institucion/docentes", icono: "personas" },
      { etiqueta: "Licencias", href: "/institucion/licencias", icono: "licencia" },
      { etiqueta: "Avisos", href: "/institucion/avisos", icono: "megafono" },
    ],
    cuenta: [], // notificaciones, perfil y cuenta están en la barra superior
  },
  profesor: {
    trabajo: [
      { etiqueta: "Inicio", href: "/docente", exacta: true, icono: "casa" },
      { etiqueta: "Agenda", href: "/docente/agenda", icono: "calendario" },
      { etiqueta: "Mis aulas", href: "/docente/cursadas", icono: "libro" },
      { etiqueta: "Exámenes y TP", href: "/docente/evaluaciones", icono: "examen" },
      { etiqueta: "Avisos", href: "/docente/avisos", icono: "megafono" },
      { etiqueta: "Mis licencias", href: "/docente/licencias", icono: "licencia" },
    ],
    cuenta: [], // notificaciones, perfil y cuenta están en la barra superior
  },
};

export const NOMBRE_DEL_PANEL = {
  superadmin: "Plataforma",
  institucion: "Institución",
  profesor: "Docente",
};
