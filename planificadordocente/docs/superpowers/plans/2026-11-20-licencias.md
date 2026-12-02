# Mis licencias — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reemplazar "Mis ausencias" por un trámite de licencias (docente solicita → institución pone suplente o suspende por curso y justifica → aviso al mural), con historial por año e institución y la vista "línea de tiempo + tira de días".

**Architecture:** Dos tablas nuevas (`licencias`, `licencia_curso`) vía migración 010. Un módulo backend `modules/licencias/` con un núcleo de funciones puras (`licencias.dias.js`: días de clase, regla de las 7:00, textos del aviso) más servicios para docente, institución y la pasada automática. Los consumidores que hoy leen `ausencias_docente` (agenda, calendario institucional, mural, franja de hoy) pasan a leer licencias expandidas a días, conservando la forma `ausencias: [{ fecha, cursadaId, … }]` de sus respuestas.

**Tech Stack:** Express 5 + Prisma 6.19.3 + Zod 4 (backend, ESM, `node --test`); MariaDB (XAMPP); Next.js 16 App Router + Tailwind 4 + Lexend (frontend).

**Spec:** `docs/superpowers/specs/2026-11-20-licencias-design.md`

## Global Constraints
- Kotty ejecuta los comandos en PowerShell (Windows) y hace los commits; quien implementa escribe los archivos y le dicta el comando y la salida esperada. Nunca `prisma migrate dev`: editar `.sql` → ejecutarlo en phpMyAdmin → `npx prisma db pull` → `npx prisma generate`.
- SQL MariaDB: FK con `CONSTRAINT … FOREIGN KEY` explícito, ENUM inline, `utf8mb4_unicode_ci`, `ENGINE=InnoDB`, `IF NOT EXISTS`.
- Fechas: columnas DATE como "AAAA-MM-DD" con `textoAFecha`/`fechaATexto`; instantes en UTC; hora argentina = UTC-3 fijo (`utils/fechas.js`). "Hoy" siempre con `hoyArgentina()`.
- Código y nombres en castellano; componentes nuevos `.jsx`; `"use client"` solo en el componente con estado; páginas como Server Components.
- Los alumnos/el mural nunca reciben `motivo`, `detalle`, `observacion` ni `justificacion`.
- Paleta: `--tinta #12344d`, `--hoja #f5f7f9`, `--renglon #dbe3ea`, `--celeste #0369a1`, verde `#1f7a5a` (justificada), bordó `#a8262f` (injustificada/suspendida). Sin contadores ni botones de filtro en "Mis licencias": solo select de institución y de año.
- Motivos: `enfermedad, turno_medico, tramite, capacitacion, paro, personal, maternidad, otro`.
- Notificaciones con el tipo existente `ausencia` (no se toca ese ENUM).
- Sin dependencias nuevas.

## Review Focus
1. Licencia que cruza un feriado nacional o un día sin clase del curso → esa fecha no aparece en la tira ni en el mural. (Test en Tarea 2.)
2. Licencia noviembre→marzo en un curso con `anio_lectivo` 2026 → solo cuenta días hasta el 31/12/2026. (Test en Tarea 2.)
3. Pasada automática a las 06:59 vs 07:00 del día de la primera clase, y licencia con `fecha_desde` pasada cuyo último día de clase ya pasó → no se suspende ni se avisa nada. (Tests en Tarea 2 y Tarea 6.)
4. Suplente de la plataforma: entra al aula el primer día de la licencia, no el día anterior ni el día siguiente al último; un docente que no es suplente de esa licencia no entra aunque adivine el id. (Tests en Tarea 3.)
5. Docente que intenta cancelar una licencia que la institución ya resolvió (aunque sea un solo curso) → 409; si solo hubo suspensión automática → puede cancelar y se borran los avisos. (Test en Tarea 4.)

---

### Task 1: Migración 010 y modelo Prisma

**Files:**
- Create: `docs/010_licencias.sql`
- Modify: `backend/prisma/schema.prisma` (lo regenera `db pull`)

**Interfaces:**
- Produces: modelos Prisma `licencias` y `licencia_curso` con las columnas exactas del spec ("Modelo de datos"); enums `licencias_motivo`, `licencias_justificacion`, `licencia_curso_resolucion`.

- [ ] **Step 1:** Escribir `010_licencias.sql` con cabecera al estilo de 004 (requisito, por qué dos tablas, cómo correrla). Tablas y columnas exactamente como el spec; constraints con nombre: `fk_lic_prof`, `fk_lic_inst`, `fk_lic_resolvio`, `chk_lic_rango` (`fecha_hasta >= fecha_desde`), `fk_lc_lic` (ON DELETE CASCADE), `fk_lc_cursada` (ON DELETE CASCADE), `fk_lc_suplente` (profesores, ON DELETE SET NULL), `fk_lc_pub` (ON DELETE SET NULL), `uq_licencia_curso (licencia_id, cursada_id)`; índices `ix_lic_prof_desde (profesor_id, fecha_desde)`, `ix_lic_inst_desde (institucion_id, fecha_desde)`.
- [ ] **Step 2:** Kotty la ejecuta dos veces en phpMyAdmin sobre `agenda_docente`. Esperado: la segunda corrida no da error (idempotente).
- [ ] **Step 3:** Kotty corre en `backend/`: `npx prisma db pull` y `npx prisma generate`. Esperado: `schema.prisma` gana `model licencias` y `model licencia_curso`; `generate` sin errores.
- [ ] **Step 4: Commit** — `git add docs/010_licencias.sql backend/prisma/schema.prisma` · `feat(licencias): migración 010 con licencias y licencia_curso`

### Task 2: Núcleo puro `licencias.dias.js`

**Files:**
- Create: `backend/src/modules/licencias/licencias.dias.js`
- Test: `backend/src/modules/licencias/licencias.dias.test.js`

**Interfaces:**
- Consumes: `FERIADOS` de `utils/feriados.js` (`{ [anio]: [{ fecha, hasta? }] }`), `textoAFecha`/`fechaATexto`.
- Produces:
  - `feriadosNacionales(desde: string, hasta: string) -> Set<string>` (expande `hasta` de cada feriado)
  - `diasDeClase({ desde, hasta, diasSemana: string[] /* 'lunes'…'sabado' */, anioLectivo: number|null, feriados: Set<string> }) -> string[]` ordenados
  - `proximoDiaDeClase(dias: string[], hoy: string) -> string|null` (primer día ≥ hoy)
  - `debeSuspenderse({ dias: string[], ahora: Date }) -> boolean` — true si `proximoDiaDeClase(dias, hoyAR(ahora)) === hoyAR(ahora)` y la hora argentina ≥ 07:00
  - `HORA_SUSPENSION_AUTOMATICA = 7`
  - `rangoLegible(desde, hasta) -> string` — "el jueves 26/11" si son iguales; "del 26/11 al 28/11" si no
  - `textoAviso({ materia, aula, desde, hasta, resolucion: 'suplente'|'suspendida', suplente?: string }) -> { titulo, contenido }` — suspendida: título `Sin clase de ${materia} ${rangoLegible}`; suplente: `${materia} ${rangoLegible}: la dicta ${suplente} (suplente)`. Nunca incluye motivo.

- [ ] **Step 1: Tests** (`node:test`, "ahora" fijo como en `avisos.periodo.test.js`):
  - `diasDeClase` 2026-11-26 → 2026-11-28 (jue a sáb): `['jueves','viernes']` → `['2026-11-26','2026-11-27']`; `['miercoles']` → `[]`.
  - 2026-11-23 → 2026-11-27 con `['lunes','miercoles']` → `['2026-11-25']` (el 23/11 es feriado en `FERIADOS[2026]`).
  - `anioLectivo: 2026`, 2026-11-30 → 2027-03-10, `['lunes']` → `['2026-11-30','2026-12-14','2026-12-21','2026-12-28']` (7/12 no laborable; nada de 2027).
  - `debeSuspenderse({ dias: ['2026-11-26'] })`: `ahora = 2026-11-26T09:59:00Z` (06:59 AR) → false; `2026-11-26T10:00:00Z` (07:00 AR) → true. `dias: ['2026-11-27']` a las 07:00 del 26 → false. `dias: ['2026-11-20']` → false.
  - `textoAviso` suspendida y suplente con los títulos exactos de arriba; ningún campo contiene la palabra del motivo pasada en un objeto extra.
- [ ] **Step 2:** `cd backend; node --test src/modules/licencias/licencias.dias.test.js` → FAIL (módulo no existe).
- [ ] **Step 3:** Implementar las funciones con las firmas de arriba.
- [ ] **Step 4:** Mismo comando → PASS.
- [ ] **Step 5: Commit** — `feat(licencias): días de clase, regla de las 7 y texto del aviso`

### Task 3: Acceso temporal del suplente

**Files:**
- Modify: `backend/src/modules/docente/acceso.js` (+ export), `docente/cursada.service.js:30`, `docente/docente.service.js:509`, `docente/agenda.service.js:102`, `avisos/avisos.service.js:84`
- Test: `backend/test/licencias.acceso.test.js`

**Interfaces:**
- Produces:
  - `filtroCursadasDelDocente(profesorId: number, hoy: string) -> PrismaWhere` — `{ OR: [ {profesor_id}, {profesor_suplente_id}, { licencia_curso: { some: { suplente_profesor_id: profesorId, resolucion: 'suplente', licencias: { fecha_desde: { lte: hoy }, fecha_hasta: { gte: hoy } } } } } ] }` (fechas con `textoAFecha`)
  - `cursadaDelDocente(usuarioId, cursadaId)` mantiene su firma y usa ese filtro.

- [ ] **Step 1: Tests** puros sobre `filtroCursadasDelDocente(5, '2026-11-26')`: tiene las tres ramas; la tercera compara contra `textoAFecha('2026-11-26')`. Tests de base (se saltean sin MariaDB, patrón de `notificar.db.test.js`): crear licencia 26–28/11 con suplente X en una cursada; `cursadaDelDocente(usuarioDeX, cursada)` con hoy simulado 25/11 → 403/404; 26/11 → ok; 29/11 → error; otro docente → error. Para simular hoy, `cursadaDelDocente` acepta un tercer parámetro opcional `hoy = hoyArgentina()`.
- [ ] **Step 2:** `node --test test/licencias.acceso.test.js` → FAIL.
- [ ] **Step 3:** Implementar y reemplazar las 4 consultas `{ profesor_id } OR { profesor_suplente_id }` por `filtroCursadasDelDocente(profesorId, hoyArgentina())`.
- [ ] **Step 4:** Test → PASS; `npm test` completo → sin regresiones.
- [ ] **Step 5: Commit** — `feat(licencias): el suplente accede al aula mientras dura la licencia`

### Task 4: API del docente `/docente/licencias`

**Files:**
- Create: `backend/src/modules/licencias/licencias.schemas.js`, `licencias.docente.service.js`, `licencias.docente.routes.js`, `licencias.forma.js` (selección Prisma + `aForma(fila, { conMotivo })` compartida con Task 5)
- Modify: `backend/src/app.js` (montar en `/api/v1/docente/licencias`; desmontar `/docente/ausencias`)
- Delete: `backend/src/modules/docente/ausencias.routes.js`, `ausencias.schemas.js`, `ausencias.service.js`
- Test: `backend/src/modules/licencias/licencias.schemas.test.js`, `backend/test/licencias.docente.db.test.js`

**Interfaces:**
- Consumes: Task 2 (`diasDeClase`, `feriadosNacionales`), Task 3 (`idDeProfesor`, `filtroCursadasDelDocente`), `avisarAInstitucion`.
- Produces:
  - `MOTIVOS` (8 valores), `esquemaSolicitud` `{ institucionId, cursadaIds: number[] (1..20, sin repetidos), fechaDesde, fechaHasta, motivo, detalle? (≤255) }` con refine `fechaHasta >= fechaDesde` (campo `fechaHasta`) y `fechaDesde >= hoy - 30 días` (campo `fechaDesde`); `esquemaFiltroDocente` `{ anio?: 2000–2100, institucionId?: int }`.
  - Forma de una licencia en la API: `{ id, desde, hasta, motivo, detalle, justificacion, observacion, fechaSolicitud, institucion: { id, nombre }, docente: { id, nombre }, cursos: [{ id, cursadaId, materia, aula, resolucion, automatica, suplente: string|null, dias: string[] }], cancelable: boolean }`
  - `listarLicenciasDocente(usuarioId, { anio?, institucionId? }) -> { licencias, anios: number[] (desc, incluye actual), instituciones: [{ id, nombre }] }` — año por `fecha_desde`, orden `fecha_desde` desc.
  - `solicitarLicencia(usuarioId, datos) -> licencia` — valida que cada cursada sea del docente y de `institucionId` (400 campo `cursadaIds`), sin solape con otra licencia suya en el mismo curso (409 campo `fechaDesde`); no publica nada; notifica a la institución importancia `alta`: `"${docente} pidió licencia ${rangoLegible} (${materias})"`, enlace `/institucion/licencias`.
  - `cancelarLicencia(usuarioId, licenciaId)` — 404 si no es suya; 409 "La institución ya la resolvió" si `justificacion !== 'pendiente'` o algún curso con `resolucion !== 'pendiente' && !automatica`; borra licencia + `publicaciones` de sus cursos en una transacción.
  - Rutas: `GET /`, `POST /` (201), `DELETE /:id`, con el mismo `validar`/`responderError` que `ausencias.routes.js`.

- [ ] **Step 1: Tests** de esquema (puros): rango invertido → error en `fechaHasta`; 31 días atrás → error en `fechaDesde`; `cursadaIds` vacío/repetido → error; motivo `maternidad` válido. Tests de base: solicitar en dos cursos → 2 filas `licencia_curso` en `pendiente`, ninguna `publicaciones` nueva; solape → 409; cancelar con un curso resuelto por la institución → 409; cancelar con solo suspensión automática → borra licencia y avisos.
- [ ] **Step 2:** Correr ambos → FAIL.
- [ ] **Step 3:** Implementar esquemas, forma, servicio y rutas; montar en `app.js`; borrar el módulo `ausencias`.
- [ ] **Step 4:** Tests → PASS. Verificación manual (backend levantado, token de docente): `GET /api/v1/docente/licencias`, `?anio=2025`, `?anio=abc` → 400.
- [ ] **Step 5: Commit** — `feat(licencias): API del docente para solicitar, listar y cancelar`

### Task 5: API de la institución `/institucion/licencias`

**Files:**
- Create: `backend/src/modules/licencias/licencias.institucion.service.js`, `licencias.institucion.routes.js`, `licencias.avisos.js`
- Modify: `backend/src/app.js` (montar con `authGuard → rolGuard("institucion") → institucionGuard`)
- Test: `backend/test/licencias.institucion.db.test.js`

**Interfaces:**
- Consumes: Task 2 (`textoAviso`), Task 4 (`licencias.forma.js`, esquemas), `avisarADocente`, `notificar`.
- Produces:
  - `publicarAvisoDeCurso(tx, { licenciaCurso, licencia, cursada, autorUsuarioId }) -> publicacionId` en `licencias.avisos.js` — crea o actualiza (si `publicacion_id` existe) la `publicaciones` tipo `aviso` con `publicacion_aula` = aula del curso, `fecha_expiracion = finDelDiaArgentina(hasta)`, texto de `textoAviso`. Lo usa también la Tarea 6.
  - `listarLicenciasInstitucion(institucionId, { anio?, estado: 'por_resolver'|'resueltas' })` — con motivo y detalle; por_resolver orden `fecha_desde` asc, resueltas desc.
  - `resolverCurso(institucion, licenciaId, licenciaCursoId, { resolucion, suplenteProfesorId?, suplenteNombre? })` — 404 si no es de su institución; `suplenteProfesorId` debe estar en `institucion_profesor` de esa institución (400); exactamente uno de los dos campos si `suplente`; pone `automatica=false`; publica/reescribe el aviso; notifica al docente y, si hay `suplenteProfesorId`, al suplente ("Cubrís ${materia} ${rangoLegible}", enlace `/docente/cursadas`).
  - `justificarLicencia(institucion, licenciaId, { justificacion: 'justificada'|'injustificada', observacion? })` — guarda `resuelta_por_usuario_id`, `fecha_resolucion`; notifica al docente importancia `alta`.
  - `buscarSuplentes(institucionId, q) -> [{ id, nombre }]` (máx. 10, solo `institucion_profesor` de esa institución; si la cursada tiene `profesor_suplente_id` va primero — parámetro opcional `cursadaId`).
  - Rutas: `GET /?anio=&estado=`, `GET /suplentes?q=&cursadaId=`, `PATCH /:id`, `PATCH /:id/cursos/:cursoId`.

- [ ] **Step 1: Tests de base:** resolver suspendida → 1 `publicaciones` con `publicacion_aula` del aula y título "Sin clase…"; cambiar a suplente → misma `publicacion_id`, título actualizado; suplente de otra institución → 400; justificar → campos guardados; otra institución → 404; el contenido del aviso no contiene el motivo.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS.
- [ ] **Step 5: Commit** — `feat(licencias): la institución resuelve cursos, asigna suplentes y justifica`

### Task 6: Pasada automática

**Files:**
- Create: `backend/src/modules/licencias/licencias.automatica.js`
- Modify: `backend/src/modules/docente/recordatorios.service.js` (`procesarRecordatorios` llama a `procesarLicenciasVencidas()` con su propio try/catch)
- Test: `backend/test/licencias.automatica.db.test.js`

**Interfaces:**
- Consumes: Task 2 (`diasDeClase`, `debeSuspenderse`), Task 5 (`publicarAvisoDeCurso`), `avisarAInstitucion`.
- Produces: `procesarLicenciasVencidas(ahora = new Date()) -> number` (cursos suspendidos). Busca `licencia_curso` en `pendiente` con `fecha_desde <= hoy` y `fecha_hasta >= hoy`; por cada uno calcula `dias` con los horarios de la cursada y aplica `debeSuspenderse`; si true: `resolucion='suspendida'`, `automatica=true`, publica el aviso (autor = usuario de la institución) y notifica a la institución importancia `alta` ("Se avisó clase suspendida de ${materia}: la licencia de ${docente} no se resolvió a tiempo").

- [ ] **Step 1: Tests de base:** con `ahora` 06:59 AR del primer día de clase → 0; 07:00 → 1 y aviso creado; segunda corrida → 0 (idempotente); curso ya resuelto → intacto; licencia con todos los días de clase en el pasado → 0.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar y engancharla. **Step 4:** PASS.
- [ ] **Step 5: Commit** — `feat(licencias): suspensión automática a las 7 si no se resolvió`

### Task 7: Consumidores (agenda, calendario institucional, mural)

**Files:**
- Create: `backend/src/modules/licencias/licencias.expandir.js`
- Modify: `docente/agenda.service.js`, `institucion/calendario.service.js`, `publico/mural.service.js`
- Test: `backend/src/modules/licencias/licencias.expandir.test.js`

**Interfaces:**
- Produces: `expandirADias(licencias: LicenciaConCursos[], { desde, hasta, soloResueltas: boolean }) -> [{ id: \`${licenciaCursoId}-${fecha}\`, fecha, cursadaId, resolucion, suplente, licenciaId }]` — puro; recibe licencias ya cargadas con horarios y `anio_lectivo` del aula. Cada servicio hace su consulta Prisma y lo usa.
- Respuestas: siguen devolviendo la clave `ausencias` con los campos que ya tenían (`id`, `fecha`, `cursadaId`/`aulaId`, `materia`, `curso`, `docente`) **más** `resolucion` y `suplente`. Agenda del docente: también los días que **cubre** como suplente (con `cubre: true`). Mural: `soloResueltas: true`, sin motivo. Calendario institucional: quita `recuperada`.

- [ ] **Step 1: Tests** de `expandirADias`: filtra por rango; `soloResueltas` descarta `pendiente`; id estable.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar y adaptar los tres servicios. **Step 4:** PASS + verificación manual: mural público de un curso con licencia pendiente (no aparece) y resuelta (aparece "Sin clase"/"Con suplente").
- [ ] **Step 5: Commit** — `feat(licencias): agenda, calendario y mural leen licencias`

### Task 8: Frontend docente — "Mis licencias"

**Files:**
- Create: `frontend/src/app/(docente)/docente/licencias/page.jsx`, `frontend/src/components/licencias/LineaDeTiempo.jsx`, `TiraDeDias.jsx`, `EtiquetaEstado.jsx`, `FiltrosLicencias.jsx` (cliente: los dos selects → `router.replace` con `?institucion=&anio=`), `FormularioLicencia.jsx` (cliente), `frontend/src/lib/acciones-licencias.js`
- Modify: `frontend/src/app/(docente)/docente/ausencias/page.jsx` (→ `redirect("/docente/licencias")`), `lib/menu.js` (docente: "Mis licencias", `/docente/licencias`; institución: "Licencias", `/institucion/licencias`, ícono nuevo `licencia` en `Icono.jsx`), `lib/formatos.js` (`NOMBRE_MOTIVO.maternidad = "Licencia por maternidad"`, `NOMBRE_JUSTIFICACION`, `NOMBRE_RESOLUCION`), `components/docente/FranjaHoy.jsx` (suspendida → tachada "No das esta clase: licencia"; suplente → "La da ${suplente}"; `cubre` → "Cubrís esta clase"), `components/docente/CalendarioDocente.jsx` (clic → `/docente/licencias`)
- Delete: `components/docente/FormularioAusencia.jsx`, `ListaAusencias.jsx`, `lib/acciones-ausencias.js`

**Interfaces:**
- Consumes: Task 4 (`GET/POST/DELETE /docente/licencias`, forma de licencia).
- Produces (los reusa la Tarea 9): `<LineaDeTiempo licencias grupos="mes"|"estado" renderAcciones={(licencia) => node} />`, `<TiraDeDias cursos />`, `<EtiquetaEstado justificacion />`.
- Server Actions: `solicitarLicencia(estadoAnterior, formData)` (useActionState, mismo patrón que `registrarAusencia`: `{ intento, valores, errores, mensaje, exito }`), `cancelarLicencia(estadoAnterior, formData)` (para `BotonConfirmar`).

- [ ] **Step 1:** Página y componentes según el boceto v3 aprobado y el spec ("Frontend"): título + "Solicitar licencia"; dos selects; línea de tiempo por mes con fecha grande Lexend 300 tabular, punto de color según justificación, etiqueta recta con ícono; tira de días (celeste/bordó/rayada) con leyenda; aviso fijo en pendientes; "Cancelar" solo si `cancelable`; año vacío "No tenés licencias en {anio}." Tira comprimida con más de 15 días (a criterio).
- [ ] **Step 2:** Formulario: institución → casillas de sus cursos → desde/hasta (hoy/hoy) → motivo → detalle; resumen en vivo "N clases en M cursos" calculado con los horarios de `GET /docente/cursadas`; éxito "Licencia enviada a {institución}. Te avisamos cuando la resuelvan."
- [ ] **Step 3:** Kotty corre `npm run lint` en `frontend/` → sin errores nuevos.
- [ ] **Step 4:** Verificación en el navegador (Kotty, `npm run dev` en ambos): solicitar en 2 cursos; filtro por institución y año; `/docente/ausencias` redirige; menú dice "Mis licencias"; franja de hoy; responsive en 375 px; foco visible con teclado.
- [ ] **Step 5: Commit** — `feat(licencias): pantalla Mis licencias del docente`

### Task 9: Frontend institución — "Licencias docentes"

**Files:**
- Create: `frontend/src/app/(institucion)/institucion/licencias/page.jsx`, `frontend/src/components/licencias/ResolverCurso.jsx` (cliente), `JustificarLicencia.jsx` (cliente), `frontend/src/app/api/autocompletar/suplentes/route.js`
- Modify: `frontend/src/lib/acciones-licencias.js` (+ `resolverCursoLicencia`, `justificarLicencia`)

**Interfaces:**
- Consumes: Task 5 (rutas de institución), Task 8 (`LineaDeTiempo`, `TiraDeDias`, `EtiquetaEstado`), `CampoAutocompletar` (sugerencias `{ clave, texto, detalle, profesorId }`).
- Produces: `GET /api/autocompletar/suplentes?q=&cursadaId=` → `{ sugerencias }` desde `/institucion/licencias/suplentes`.

- [ ] **Step 1:** Página: título, select de año, grupos "Para resolver" (con "en N días") y "Resueltas"; se ven motivo y detalle. Por curso pendiente: autocompletado de suplente con opción "Usar '{texto}' como nombre" + "Suspender clase"; abajo "Marcar injustificada" / "Marcar justificada" + observación opcional. Un curso suspendido automáticamente muestra "Suspendida automáticamente" y permite asignar suplente igual.
- [ ] **Step 2:** `npm run lint` → sin errores nuevos.
- [ ] **Step 3:** Verificación en el navegador: resolver un curso con suplente de la plataforma y otro escrito a mano; justificar; el docente recibe la notificación; el mural muestra el aviso sin motivo; el suplente ve el aula en "Mis aulas" el primer día.
- [ ] **Step 4: Commit** — `feat(licencias): bandeja de licencias de la institución`

### Task 10: Datos de prueba y documentación

**Files:**
- Modify: `backend/script/seed-demo.js` (reemplazar ausencias por: una pendiente que empieza en 3 días, una justificada con suplente de la plataforma, una injustificada suspendida, una de maternidad de 3 meses), `docs/02-estructura-proyecto.md` (módulo `licencias/`), `README.md` (paso de la migración 010)

- [ ] **Step 1:** Actualizar seed y docs.
- [ ] **Step 2:** Kotty corre el seed sobre una base limpia → sin errores; las cuatro licencias se ven en las dos pantallas.
- [ ] **Step 3:** `npm test` en `backend/` → todo PASS (los de base, con XAMPP levantado).
- [ ] **Step 4: Commit** — `chore(licencias): datos de prueba y documentación`
