# Avisos: historial con filtro por año y mes — diseño

Fecha: 18-nov-2026 · Aprobado por Kotty en el chat · Tamaño: cambio chico

## Para qué
La sección Avisos acumulaba todos los avisos en una sola lista. Ahora muestra por
defecto el **mes actual del año corriente**, con una fila de meses para moverse dentro
del año y un **historial** con los años anteriores. Además la institución ve, en una
pestaña aparte y de solo lectura, los avisos que publican sus docentes (antes la
notificación "X publicó un aviso…" llevaba a una página donde ese aviso no aparecía).

## Objetivos / no objetivos
- Sí: filtro año + mes resuelto en el servidor; pestaña "Avisos de docentes" para la
  institución; rediseño visual de la lista y de la tarjeta; mismas mejoras en el panel docente.
- No: búsqueda por texto, paginación, cambios en la base, cambios en el mural de los
  cursos (sigue mostrando solo los vigentes).
- Anti-objetivo: traer todo el historial al navegador para filtrarlo ahí.

## Enfoques considerados
- **A) Filtro en el servidor (elegido).** `GET /avisos?anio&mes&origen` devuelve solo el
  mes pedido + un resumen por mes. Filtros como links en la URL, sin estado en el
  navegador. Nunca trae más de un mes. Toca backend y frontend.
- B) Traer todo y filtrar en un componente cliente. Casi no toca el backend, pero cada
  visita baja el historial completo y el filtro no queda en la URL.
- (Descartado) Paginación: no responde a "ver por año y mes".

## Backend (`backend/src/modules/avisos`)
- `avisos.schemas.js`: `esquemaFiltroAvisos` → `anio` (2000–2100, opcional), `mes`
  (1–12, opcional), `origen` (`propios` | `docentes`, por defecto `propios`).
- `GET /avisos` valida la query con ese esquema (400 con `campos` si es inválida).
- `listarMisAvisos(usuario, filtro)`:
  - Sin año → año actual en hora argentina. Sin mes → mes actual si es el año actual;
    si es un año anterior, el último mes con avisos (o diciembre si no hay ninguno).
  - `origen=docentes` solo para la institución: avisos de su `institucion_id` cuyo autor
    no es ella. Un docente que lo pida recibe `propios`.
  - Rango del mes en hora argentina (UTC-3 fijo, como `finDelDiaArgentina`) → UTC.
  - Resumen: se trae solo `fecha_publicacion` de los avisos del origen y se cuenta en JS
    (años con avisos + cantidad por mes del año elegido). *Decisión de Claude.*
  - Respuesta: `{ aulas, avisos, periodo: { anio, mes, origen }, resumen: { anios, meses } }`.
- Notificación de aviso de docente: `enlace` → `/institucion/avisos?origen=docentes`.

## Frontend (`frontend/src`)
- `PanelAvisos` recibe `anio`, `mes`, `origen` de la URL y los pasa a la API.
- Nuevo `components/avisos/FiltroPeriodo.jsx` (Server Component, solo links): chips de
  año (actual + "Historial" con los anteriores) y fila de 12 meses con cantidad; vacíos
  atenuados, el elegido resaltado.
- Pestañas "Mis avisos" / "Avisos de docentes" solo en `/institucion/avisos`. En la de
  docentes no hay Editar/Eliminar.
- `TarjetaAviso` rediseñada sin cambiar sus props (la usan también los murales): bloque
  de fecha a la izquierda, borde lateral según vigencia, autor destacado (`mostrarAutor`).
- Mes vacío: "No hay avisos en marzo de 2025".
- El link Editar conserva año/mes/origen para que el aviso siga en pantalla.

## Queda a criterio de quien construye
Colores exactos dentro de la paleta zinc/sky/emerald ya usada; textos de ayuda.
