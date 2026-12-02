# Barra superior y menú lateral plegable — diseño corto

Fecha: 17-nov-2026 · Estado: borrador para aprobar

## Para qué
Ordenar los paneles: arriba, lo personal (notificaciones, perfil, cuenta y cerrar sesión); al costado, solo las secciones de trabajo. Además, que el menú lateral se pueda plegar para ganar espacio.

## Qué se ve

```
Escritorio, menú abierto                    Escritorio, menú plegado
┌──────────────────────────────────────┐   ┌──────────────────────────────────────┐
│☰ [M] Mi Agenda Docente      🔔³ (KP)▾│   │☰ [M] Mi Agenda Docente      🔔³ (KP)▾│
├──────────────┬───────────────────────┤   ├──┬───────────────────────────────────┤
│ 🏠 Inicio    │                       │   │🏠│                                   │
│ 📅 Agenda    │   contenido           │   │📅│   contenido (más ancho)           │
│ 📚 Mis aulas │                       │   │📚│                                   │
└──────────────┴───────────────────────┘   └──┴───────────────────────────────────┘
```

**Barra superior** (fija, `h-14`, color `tinta`, en todas las páginas de los paneles y en `/cuenta`):
- **A la izquierda:**
  - el botón ☰: en computadora pliega o despliega el menú; en celular abre el panel deslizable de siempre;
  - el logo "Mi Agenda Docente" (en celular, solo la "M" si falta lugar) y "Panel docente/institución/plataforma".
- **A la derecha:**
  - la **campanita** (la que ya existe, con desplegable y aviso emergente), solo en docente e institución;
  - las **iniciales** (KP ▾), que abren un menú con:
    - el nombre y el email;
    - **Mi perfil** → `/cuenta#datos-personales` para el docente o `/cuenta#datos-institucion` para la institución. El superadmin no lo tiene, porque no tiene datos;
    - **Mi cuenta** → `/cuenta#contrasena`;
    - **Cerrar sesión**, con el mismo formulario de hoy, que funciona aunque falle el JavaScript.

**Menú lateral:**
- Solo las secciones de trabajo de `MENU_POR_TIPO[tipo].trabajo`.
- Salen del menú: la marca, la campanita, el bloque de nombre y email, "Mi cuenta", "Cerrar sesión" y el ítem "Notificaciones" (se llega desde "Ver todas" en la campanita).
- **Abierto:** `w-64`, como hoy, con la pestaña activa unida al contenido.
- **Plegado:** `w-16`, solo íconos. Cada ícono tiene `title` y `aria-label` con el nombre de la sección, y la sección activa conserva la pestaña.
- **En celular:** el panel deslizable de siempre, con el nombre de cada sección.

## Cómo se recuerda abierto o plegado
- En una cookie `menu_lateral=plegado|abierto` (`path=/`, un año, `SameSite=Lax`), que escribe el navegador al tocar ☰.
- `LayoutPanel` la lee con `cookies()` y arma la página ya con el ancho correcto, así no hay salto al cargar.
- Si no hay cookie, el menú arranca abierto.
- Se eligió la cookie en vez de localStorage, porque localStorage hace que el menú se vea abierto y un instante después se cierre en cada carga.

## Archivos
- **Nuevo** `components/panel/BarraSuperior.jsx`, con `"use client"`: el botón ☰, la marca, la `Campanita` y el `MenuUsuario`.
- **Nuevo** `components/panel/MenuUsuario.jsx`: las iniciales y su desplegable. Se cierra con Escape o con un clic afuera, igual que la campanita.
- **`MenuLateral.jsx`** queda solo con las secciones, más el estado plegado y el panel del celular. El hook de notificaciones en vivo y el aviso emergente pasan a un componente de cliente que agrupa la barra y el menú (`MarcoPanel.jsx`), así hay un único hook para la campanita.
- **`LayoutPanel.jsx`** lee la cookie y pasa `menuPlegado` y el `href` del perfil. El contenido usa `pt-14`, y `lg:pl-64` o `lg:pl-16` según el estado, con una transición suave.
- **`lib/menu.js`**: se quita el ítem "Notificaciones" de `cuenta` en el docente y en la institución.
- **`Campanita.jsx`**: en vez de dos variantes, una sola posición, debajo de la barra y alineada a la derecha.

## Qué no cambia
Las páginas y sus rutas, el contenido de `/cuenta`, la campanita y su funcionamiento en vivo, y los colores (`tinta`, `hoja`, `amber-300`).

## Se prueba
- Con `npm run lint` y `npm run build`.
- A mano, en computadora y con DevTools en modo celular:
  - plegar el menú, navegar y recargar: sigue plegado y sin salto;
  - las iniciales llevan a las secciones correctas de `/cuenta`;
  - "Cerrar sesión" funciona;
  - en el panel del superadmin no aparece la campanita ni "Mi perfil";
  - con el teclado, Tab llega a ☰, a la campanita y a las iniciales, y Escape cierra los desplegables.
