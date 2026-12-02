# Barra superior y menú lateral plegable — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sumar a los paneles una barra superior fija con ☰, la marca, la campanita y el menú de usuario, y hacer que el menú lateral se pliegue a una franja de íconos.

**Architecture:** `LayoutPanel` (servidor) lee la cookie `menu_lateral` y le pasa a `MarcoPanel` (cliente) el estado inicial. `MarcoPanel` reúne el hook de notificaciones en vivo, el estado plegado y abierto, la `BarraSuperior`, el `MenuLateral` y el aviso emergente.

**Tech Stack:** Next.js 16 App Router y Tailwind 4. Sin dependencias nuevas.

**Spec:** `docs/superpowers/specs/2026-11-17-barra-superior-design.md`

## Global Constraints
- Archivos nuevos en `.jsx`, salvo los helpers de `lib/`. Nombres en castellano. `"use client"` solo donde hay estado.
- Cookie `menu_lateral` con valor `plegado` o `abierto`, `path=/`, `max-age=31536000` y `SameSite=Lax`. Sin cookie, el menú va abierto.
- La barra mide `h-14` y es color `tinta`. El menú mide `w-64` abierto y `w-16` plegado. El contenido lleva `pt-14` y `lg:pl-64` o `lg:pl-16`.
- "Cerrar sesión" sigue siendo un `<form action={cerrarSesion}>`.
- Superadmin: sin campanita y sin "Mi perfil".

## Review Focus
1. **Recargar con el menú plegado:** tiene que llegar plegado, sin que se abra y después se cierre. Se prueba en la Task 4, paso manual "recargar".
2. **Navegar por teclado:** ☰, la campanita y las iniciales se alcanzan con Tab, Escape cierra los desplegables y el foco vuelve al botón. Task 4.
3. **Menú plegado:** cada ícono tiene que decir qué sección es, con `title` y `aria-label`, y la sección activa se tiene que distinguir. Task 4.
4. **Celular:** ☰ abre el panel deslizable (no pliega nada) y la barra no se desborda a 360 px. Task 4.
5. **Los anclajes de `/cuenta`** (`#datos-personales` y `#contrasena`) no tienen que quedar tapados por la barra fija. Las secciones ya usan `scroll-mt-20`, mayor que `h-14`. Task 4.

> Ruling de este plan: el frontend no tiene herramienta de tests, así que cada tarea se verifica con `eslint` y con las pruebas manuales de la Task 4.

---

### Task 1: Helpers, cookie y menú
**Files:**
- Create: `frontend/src/lib/panel.js`
- Modify: `frontend/src/lib/menu.js`, `frontend/src/components/panel/LayoutPanel.jsx`

**Interfaces:**
- Produces:
  - `COOKIE_MENU = "menu_lateral"`;
  - `hrefDelPerfil(tipo) → string|null`: `/cuenta#datos-personales` para `profesor`, `/cuenta#datos-institucion` para `institucion` y `null` para el resto;
  - `HREF_NOTIFICACIONES` (se mueve desde `LayoutPanel`).

- [ ] Crear `lib/panel.js` con esos tres exports.
- [ ] En `menu.js`, sacar el ítem "Notificaciones" de `cuenta` del docente y de la institución, y dejar `cuenta: []`.
- [ ] En `LayoutPanel`, leer `(await cookies()).get(COOKIE_MENU)?.value === "plegado"` y renderizar `<MarcoPanel>` (Task 4) con las props `menu`, `panel`, `usuario`, `conNotificaciones`, `noLeidasIniciales`, `hrefNotificaciones`, `hrefPerfil` y `menuPlegado`, y `children` adentro.

### Task 2: Menú de usuario
**Files:**
- Create: `frontend/src/components/panel/MenuUsuario.jsx` (`"use client"`)

**Interfaces:**
- Produces: `<MenuUsuario usuario={{ nombre, email }} hrefPerfil={string|null} />`.

- [ ] El botón muestra un círculo con las iniciales (`iniciales()`, que se mueve a `lib/panel.js`) y el nombre al lado en pantallas `sm:` en adelante.
- [ ] El desplegable va `fixed`, debajo de la barra y a la derecha, y muestra:
  - nombre y email;
  - "Mi perfil" (si hay `hrefPerfil`);
  - "Mi cuenta", que lleva a `/cuenta#contrasena`;
  - el formulario de "Cerrar sesión".
- [ ] Se cierra con Escape (el foco vuelve al botón), con un clic afuera y al elegir una opción.

### Task 3: Barra superior y campanita
**Files:**
- Create: `frontend/src/components/panel/BarraSuperior.jsx` (`"use client"`)
- Modify: `frontend/src/components/panel/Campanita.jsx` (una sola posición del desplegable: `fixed right-2 top-16 w-[min(24rem,calc(100vw-1rem))]`; se quita la prop `variante`)

**Interfaces:**
- Produces: `<BarraSuperior panel inicio conNotificaciones noLeidas ultima hrefNotificaciones usuario hrefPerfil alTocarMenu menuExpandido botonMenuRef />`.

- [ ] La barra va `fixed inset-x-0 top-0 z-40 h-14 bg-tinta`. Contiene el botón ☰ (con `aria-label` "Plegar menú", "Desplegar menú" o "Abrir menú" según corresponda, y `aria-expanded`), la marca, que lleva a `inicio` ("Panel …" a partir de `sm:`), y a la derecha `Campanita` (si `conNotificaciones`) y `MenuUsuario`.

### Task 4: Marco del panel y menú lateral plegable
**Files:**
- Create: `frontend/src/components/panel/MarcoPanel.jsx` (`"use client"`)
- Modify: `frontend/src/components/panel/MenuLateral.jsx` (queda solo con las secciones)

**Interfaces:**
- Consumes: Tasks 1–3, `useNotificacionesEnVivo` y `AvisoEmergente`.
- Produces:
  - `<MenuLateral menu ruta plegado movilAbierto alCerrarMovil />`;
  - `MarcoPanel` con estado `plegado` (inicial: `menuPlegado`) y `movilAbierto`.

- [ ] `MarcoPanel`:
  - el ☰ hace `matchMedia("(min-width: 1024px)").matches`: en computadora alterna `plegado` y escribe la cookie; en celular abre el panel deslizable;
  - renderiza la barra, el menú, `<div className={pt-14 ${plegado ? "lg:pl-16" : "lg:pl-64"} transition-[padding]}>` con el contenido, el aviso emergente y la región `aria-live` (las dos se mueven desde `MenuLateral`);
  - se monta con `key={noLeidasIniciales}` desde `LayoutPanel`, como hoy.
- [ ] `MenuLateral`:
  - en computadora, `aside` `fixed left-0 top-14 bottom-0` con `w-64` o `w-16`; plegado muestra solo los íconos, con `title` y `aria-label`, y la pestaña activa;
  - en celular, el panel deslizable con las secciones, sin la marca ni la cuenta, con Escape, el bloqueo del scroll y el foco como hoy.
- [ ] Verificar:
  - `npx eslint src` → exit 0;
  - a mano, los cinco puntos del Review Focus, y que la campanita y el aviso emergente sigan funcionando en vivo.
