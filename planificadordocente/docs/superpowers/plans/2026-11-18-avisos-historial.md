# Avisos: historial por año y mes — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Avisos muestra un mes por vez (por defecto el actual), con selector de año/historial, y la institución ve en otra pestaña los avisos de sus docentes.

**Architecture:** El backend resuelve el período y devuelve solo ese mes + un resumen por mes (cálculo puro en `avisos.periodo.js`). El frontend (Server Components) arma los filtros como links con query string.

**Tech Stack:** Express 5 + Prisma 6.19.3 + Zod 4 (backend, ESM); Next.js 16 App Router + Tailwind 4 (frontend).

**Spec:** `docs/superpowers/specs/2026-11-18-avisos-historial-design.md`

## Global Constraints
- Nombres en castellano en el código; `.jsx` para componentes nuevos; sin `"use client"` en componentes nuevos (son links).
- Hora argentina = UTC-3 fijo (convención de `utils/fechas.js`). Meses de "Ene" a "Dic".
- Sin cambios en la base ni dependencias nuevas.
- `TarjetaAviso` conserva sus props actuales (la usan los murales).
- El usuario ejecuta los comandos en PowerShell y commitea.

## Review Focus
1. Aviso publicado el 1° del mes a las 00:30 hora argentina (03:30 UTC) → cuenta en ese mes, no en el anterior. (Test en Tarea 1.)
2. Aviso del 31/12 a las 22:00 argentina (01:00 UTC del 1/1) → cuenta en diciembre del año viejo. (Test en Tarea 1.)
3. Año anterior sin mes elegido → abre el último mes con avisos; año sin avisos → diciembre. (Test en Tarea 1.)
4. `?mes=13`, `?anio=abc` → 400 con mensaje, no 500. (Verificación manual en Tarea 2.)
5. Un docente que pide `?origen=docentes` → recibe sus propios avisos, nunca los de otros. (Verificación manual en Tarea 2.)

---

### Task 1: Cálculo del período (puro)
**Files:** Create `backend/src/modules/avisos/avisos.periodo.js`, Test `backend/src/modules/avisos/avisos.periodo.test.js`
**Produces:**
- `anioMesArgentina(instante: Date) -> { anio, mes }`
- `rangoDelMes(anio, mes) -> { desde: Date, hasta: Date }` (desde inclusive, hasta exclusive; en -03:00)
- `resolverPeriodo({ anio?, mes? }, fechas: Date[], ahora = new Date()) -> { anio, mes, resumen: { anios: number[] (desc, incluye año actual y el elegido), meses: { 1..12: number } } }`
- [ ] Tests con `node:test`: casos 1–3 del Review Focus; sin filtro → año/mes actuales; `rangoDelMes(2026, 12).hasta` = `2027-01-01T03:00:00.000Z`.
- [ ] Implementar; `node --test src/modules/avisos/avisos.periodo.test.js` → todo PASS.

### Task 2: API `GET /avisos?anio&mes&origen`
**Files:** Modify `avisos.schemas.js` (+`esquemaFiltroAvisos`), `avisos.routes.js` (validar `req.query`), `avisos.service.js` (`listarMisAvisos(usuario, filtro)`, enlace de la notificación → `/institucion/avisos?origen=docentes`).
**Produces:** respuesta `{ ok, aulas, avisos, periodo: { anio, mes, origen }, resumen: { anios, meses } }`.
- [ ] `origen=docentes` solo institución: `institucion_id` propia y `autor_usuario_id` distinto. Resto → propios.
- [ ] Verificar con el backend levantado: `/avisos`, `/avisos?anio=2025`, `/avisos?mes=13` (400), docente con `origen=docentes`.

### Task 3: Frontend — filtro, pestañas y tarjeta
**Files:** Create `frontend/src/lib/enlaces-avisos.js` (`hrefAvisos(rutaBase, { anio?, mes?, origen?, editar? }) -> string`), `frontend/src/components/avisos/FiltroPeriodo.jsx`; Modify `lib/formatos.js` (+`NOMBRES_MES`, `NOMBRES_MES_CORTO`, `diaYMesArgentina(iso) -> { dia, mes }`), `components/avisos/PanelAvisos.jsx`, `components/avisos/TarjetaAviso.jsx` (+prop `mostrarAutor`), las dos `page.jsx` de avisos.
- [ ] Pestañas solo con `conPestanaDocentes` (página de institución). Pestaña docentes: sin Editar/Eliminar, `mostrarAutor`.
- [ ] Editar conserva `anio`/`mes`/`origen` en el link.
- [ ] Verificar en el navegador: mes actual por defecto, cambio de mes/año, historial, pestaña docentes, editar un aviso de un mes viejo, mural del curso sigue bien.
