# Notificaciones en tiempo real y por mail — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Campanita en vivo en todas las páginas de docente e institución, avisos de lo importante entre docentes e instituciones, y mail inmediato o en resumen diario.

**Architecture:** En el backend, `notificar()` es la única puerta para crear avisos: guarda la fila, la publica en un canal en memoria y, si la importancia es alta, manda el mail en el momento. `GET /api/v1/notificaciones/stream` (SSE) reenvía ese canal al navegador a través de un route handler de Next que agrega el token. El resumen diario se suma a la pasada horaria de `server.js`.

**Tech Stack:** Express 5 + Prisma 6.19.3 sobre MariaDB, nodemailer (Mailpit en desarrollo), Next.js 16 App Router, Tailwind 4, `node:test` (incluido en Node 22, sin dependencias nuevas).

**Spec:** `docs/superpowers/specs/2026-11-17-notificaciones-design.md`

## Global Constraints

- MariaDB: ENUM inline en la columna, collation `utf8mb4_unicode_ci`, todo instante se guarda en UTC y se muestra en hora argentina en el frontend.
- Flujo de base: se edita el `.sql`, se ejecuta en phpMyAdmin y se corre `npx prisma db pull`. **Nunca** `prisma migrate dev`.
- No se instalan dependencias nuevas. Los tests usan `node --test`.
- Los comandos los corre Kotty en PowerShell. Claude escribe el código en el repo; Kotty revisa y hace los commits.
- Frontend: los archivos nuevos van en `.jsx`, salvo los route handlers (`route.js`) y los hooks (`.js`, como `useNoLeidas.js`). Nombres en castellano. `"use client"` solo donde hay estado.
- Los avisos nuevos **no** llevan `actividad_id`: la referencia va en `enlace`.
- `notificar()` nunca tira y nunca le avisa al usuario que hizo la acción.
- Resumen diario desde las 18:00 de Argentina, con los avisos `normal` de las últimas 48 h que tengan `enviado = false`.
- Superadmin: sin notificaciones.

## Review Focus

1. **El backend se reinicia con pestañas abiertas:** el navegador se reconecta solo y el contador se corrige con la consulta de respaldo. No debe quedar trabado ni mostrar un número viejo para siempre. El test va en la Task 7 (verificación manual), paso "reiniciar backend".
2. **Varias pestañas del mismo usuario:** todas reciben el evento y, al cerrar una, las demás siguen recibiendo. La desuscripción tiene que ser por conexión, no por usuario. El test va en la Task 2: `canal: dos suscriptores del mismo usuario, se da de baja uno y el otro sigue`.
3. **El servidor de mail está caído o rechaza el correo:** la acción del docente responde igual, el aviso queda en la campanita y `enviado` queda en `false`. El test va en la Task 2: `notificar: si enviarCorreo falla, no tira y no marca enviado`.
4. **Texto escrito por el usuario en el título del mail o del aviso** (comillas, `<script>`): el HTML del mail se escapa. El test va en la Task 4: `armarCorreoResumen escapa HTML`.
5. **Un examen editado sin cambiar la fecha** no genera aviso, y uno al que se le cambia la fecha sí. El test va en la Task 2: `cambioDeFecha`.

---

### Task 1: Migración de base y defaults del mail

**Files:**
- Create: `docs/009_notificaciones_tiempo_real.sql`
- Modify: `backend/prisma/schema.prisma` (lo regenera `db pull`)
- Modify: `backend/src/modules/docente/recordatorios.service.js` (`PREFERENCIAS_POR_DEFECTO.notif_email: true`)

**Interfaces:**
- Produces:
  - `notificaciones.tipo` acepta además `'solicitud','invitacion','ausencia','evaluacion','planificacion','tema','mural'`;
  - `notificaciones.importancia` (`'alta' | 'normal'`, default `'normal'`);
  - `notificaciones.enlace` (`VARCHAR(255) NULL`);
  - `preferencias_notificacion.notif_email` con `DEFAULT TRUE`.

- [ ] **Step 1: Escribir el `.sql`** con el mismo estilo de encabezado comentado que `006_mural_y_notificaciones.sql`:
  - `ALTER TABLE notificaciones MODIFY tipo ENUM('aviso','foro','examen','cambio_tema','sistema','recordatorio','solicitud','invitacion','ausencia','evaluacion','planificacion','tema','mural') NOT NULL`, con `ADD COLUMN IF NOT EXISTS importancia ENUM('alta','normal') NOT NULL DEFAULT 'normal' AFTER tipo` y `ADD COLUMN IF NOT EXISTS enlace VARCHAR(255) NULL AFTER mensaje`;
  - `ALTER TABLE preferencias_notificacion MODIFY notif_email BOOLEAN NOT NULL DEFAULT TRUE`;
  - `UPDATE preferencias_notificacion SET notif_email = TRUE`.
  - Antes, verificar con un grep que ninguna otra tabla tenga ese ENUM.
- [ ] **Step 2: Kotty ejecuta el `.sql` en phpMyAdmin.** Esperado: sin errores; `SHOW COLUMNS FROM notificaciones` lista `importancia` y `enlace`.
- [ ] **Step 3: Kotty corre `npx prisma db pull` y después `npx prisma generate`** en `backend/`. Esperado: `schema.prisma` tiene `importancia notificaciones_importancia @default(normal)`, `enlace String? @db.VarChar(255)` y los valores nuevos en `enum notificaciones_tipo`.
- [ ] **Step 4: Cambiar `PREFERENCIAS_POR_DEFECTO.notif_email` a `true`.**
- [ ] **Step 5: Commit**: `git add docs/009_notificaciones_tiempo_real.sql backend/prisma/schema.prisma backend/src/modules/docente/recordatorios.service.js` y `git commit -m "feat(db): notificaciones con importancia, enlace y mail por defecto"`.

### Task 2: Núcleo: reglas, canal en vivo y `notificar()`

**Files:**
- Create: `backend/src/modules/notificaciones/reglas.js` (funciones puras)
- Create: `backend/src/modules/notificaciones/canal.js`
- Create: `backend/src/modules/notificaciones/destinatarios.js`
- Create: `backend/src/modules/notificaciones/notificar.js`
- Create: `backend/test/notificaciones.test.js`
- Modify: `backend/package.json` (script `"test": "node --test"`)

**Interfaces:**
- Produces:
  - `reglas.js`:
    - `sinActor(usuarios: number[], actorId: number|null) → number[]`: sin repetidos y sin el actor;
    - `cambioDeFecha(anterior: string, nueva: string) → boolean`: compara las fechas `AAAA-MM-DD`;
    - `IMPORTANCIA = { ALTA: "alta", NORMAL: "normal" }`.
  - `canal.js`:
    - `suscribir(usuarioId: number, alRecibir: (evento) => void) → () => void` (devuelve la función para darse de baja);
    - `publicar(usuarioId: number, evento: { noLeidas: number, titulo: string, enlace: string|null }) → void`.
  - `destinatarios.js`:
    - `usuarioDeInstitucion(institucionId: number) → Promise<number|null>`;
    - `usuarioDeProfesor(profesorId: number) → Promise<number|null>`.
  - `notificar.js`:
    - `notificar({ usuarios: number[], actorId?: number, tipo: string, importancia?: "alta"|"normal", titulo: string, mensaje?: string, enlace?: string }, { enviar = enviarCorreo } = {}) → Promise<number>`: devuelve cuántas filas creó y nunca tira;
    - `contarNoLeidas(usuarioId) → Promise<number>`, que se mueve acá desde el servicio del docente.

- [ ] **Step 1: Escribir los tests que fallan** en `backend/test/notificaciones.test.js`:
  - `sinActor([3, 5, 3, 7], 5)` → `[3, 7]`; `sinActor([4], null)` → `[4]`.
  - `cambioDeFecha("2026-11-20", "2026-11-20") === false`; `cambioDeFecha("2026-11-20", "2026-11-21") === true`.
  - `canal: dos suscriptores del mismo usuario, se da de baja uno y el otro sigue`: dos `suscribir(1, …)`, se llama a la baja del primero, `publicar(1, ev)`. Esperado: el primero no recibe nada y el segundo recibe `ev`.
  - `canal: publicar a otro usuario no llega`: `suscribir(1)`, `publicar(2)`. Esperado: 0 llamadas.
- [ ] **Step 2: Kotty corre `npm test` en `backend/`.** Esperado: FAIL por los módulos que todavía no existen.
- [ ] **Step 3: Implementar `reglas.js` y `canal.js`.** `canal` usa un `Map<usuarioId, Set<fn>>`; un `EventEmitter` no sirve porque `removeListener` saca la primera función igual.
- [ ] **Step 4: Implementar `destinatarios.js`.** Lee `instituciones.usuario_id` y `profesores.usuario_id`; devuelve `null` si no existe.
- [ ] **Step 5: Implementar `notificar()`:**
  1. calcula `sinActor`; si queda vacío, devuelve 0;
  2. crea una fila por destinatario con `prisma.notificaciones.create` (son pocos destinatarios, y así se conoce el `id` de cada fila; MariaDB no soporta `createManyAndReturn`), con `tipo`, `importancia`, `titulo` cortado a 150 caracteres, `mensaje` y `enlace`;
  3. por cada usuario, hace `publicar(u, { noLeidas: await contarNoLeidas(u), titulo, enlace })`;
  4. si la importancia es alta y `correoDisponible()`, busca los usuarios activos cuyo `notif_email` sea `true` (o sin fila de preferencias, porque el default es `true`) y, **sin `await` desde quien llama**, manda `enviar({ para, asunto: titulo, texto, html })` a cada uno. Si el mail sale bien, marca `enviado = true` en la fila de ese usuario, usando su `id`;
  5. todo va envuelto en `try/catch` con `console.error("[notificaciones] …")`.
  - El HTML del mail usa `escaparHtml` y el link `${FRONTEND_URL}${enlace}`.
- [ ] **Step 6: Agregar los tests de `notificar`** con `prisma` real sobre la base de desarrollo y un `enviar` falso:
  - `notificar: si enviarCorreo falla, no tira y no marca enviado`: el `enviar` falso tira; se espera que `notificar` resuelva 1 y que la fila tenga `enviado === false`;
  - `notificar: no le avisa al actor`: `usuarios: [actor]`, `actorId: actor`; se espera 0.
  - Cada test borra sus filas en `after`. Usar el primer usuario `profesor` activo de la base de prueba.
- [ ] **Step 7: Kotty corre `npm test`.** Esperado: PASS (6 tests).
- [ ] **Step 8: Commit**: `feat(notificaciones): núcleo notificar, canal en vivo y reglas`.

### Task 3: API general de notificaciones y stream SSE

**Files:**
- Create: `backend/src/modules/notificaciones/bandeja.service.js` (lo de `docente/notificaciones.service.js`, generalizado)
- Create: `backend/src/modules/notificaciones/notificaciones.routes.js`
- Modify: `backend/src/modules/docente/notificaciones.service.js` (queda como fachada que reexporta para la ruta del docente y la app móvil)
- Modify: `backend/src/app.js` (montar `/api/v1/notificaciones`)

**Interfaces:**
- Consumes: `suscribir` y `contarNoLeidas` (Task 2).
- Produces, en `/api/v1/notificaciones`, con `authGuard, rolGuard("profesor", "institucion")`:
  - `GET /` → `{ ok, noLeidas, notificaciones: [{ id, tipo, importancia, titulo, mensaje, leido, fecha, enlace, actividad }] }`;
  - `GET /conteo` → `{ ok, noLeidas }`;
  - `PATCH /:id/leida`, `POST /leer-todas`;
  - `GET /preferencias` → para la institución `{ email, emailDisponible }`; para el docente, lo de hoy;
  - `PUT /preferencias` → la institución solo manda `{ email: boolean }`;
  - `GET /stream` → `text/event-stream`. Primero `event: conteo`, después `event: notificacion` con `data: {"noLeidas":N,"titulo":"…","enlace":"…"}`, y `: ping` cada 25 s.

- [ ] **Step 1: Mover `listarNotificaciones`, `marcarLeida`, `marcarTodasLeidas`, `verPreferencias` y `guardarPreferencias` a `bandeja.service.js`.**
  - Reciben `(usuario: { id, tipo }, …)`. Para la institución, las preferencias solo tocan `notif_email` y no llaman a `generarRecordatorios`.
  - `listarNotificaciones` suma `importancia` y `enlace`. Si el aviso no tiene `enlace` pero tiene actividad, arma `/docente/cursadas/${cursadaId}`.
  - Valida con un esquema zod `esquemaPreferenciasInstitucion = z.object({ email: z.boolean() })`.
- [ ] **Step 2: Las rutas de `docente/notificaciones.routes.js` delegan en `bandeja.service.js`** pasando `req.usuario`, sin cambiar sus URLs.
- [ ] **Step 3: Implementar `GET /stream`:**
  - `res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" })`;
  - escribe el conteo inicial, se suscribe al canal y arranca un `setInterval` de 25 s para el ping;
  - con `req.on("close")`, se da de baja y frena el intervalo.
- [ ] **Step 4: Montar en `app.js`**: `app.use("/api/v1/notificaciones", notificacionesGeneralRouter)`.
- [ ] **Step 5: Verificar.** Kotty corre `npm run dev`. Con un token de docente (se copia de la cookie del navegador), corre `curl.exe -N -H "Authorization: Bearer <token>" http://localhost:4000/api/v1/notificaciones/stream`. Esperado: `event: conteo` y después un `: ping` a los 25 s. En otra consola, `curl.exe … /api/v1/notificaciones/conteo` devuelve el mismo número. Un token de superadmin da 403.
- [ ] **Step 6: Commit**: `feat(notificaciones): API para docente e institución y stream en vivo`.

### Task 4: Resumen diario y recordatorios en vivo

**Files:**
- Create: `backend/src/modules/notificaciones/resumen.service.js`
- Modify: `backend/src/modules/notificaciones/reglas.js` (dos funciones puras más)
- Modify: `backend/src/modules/docente/recordatorios.service.js` (publicar en el canal y excluir el resumen)
- Modify: `backend/src/server.js` (llamar al resumen en la pasada horaria)
- Modify: `backend/test/notificaciones.test.js`

**Interfaces:**
- Produces:
  - `reglas.esHoraDelResumen(ahora: Date) → boolean`: `true` desde las 18:00 de Argentina, con `Intl.DateTimeFormat` y `timeZone: "America/Argentina/Buenos_Aires"`;
  - `reglas.armarCorreoResumen(lista: [{ titulo, mensaje, enlace }], sitio: string) → { asunto, texto, html }`;
  - `resumen.enviarResumenDiario({ ahora = new Date() } = {}) → Promise<number>` (cuántos mails mandó).

- [ ] **Step 1: Tests que fallan:**
  - `esHoraDelResumen(new Date("2026-11-17T20:59:00Z")) === false` (17:59 en Argentina);
  - `esHoraDelResumen(new Date("2026-11-17T21:00:00Z")) === true`;
  - `armarCorreoResumen escapa HTML`: un título `<script>x</script>` produce un `html` sin `<script>` y con `&lt;script&gt;`;
  - el asunto con 1 aviso es `Novedad del día: <titulo>`, y con 3, `3 novedades del día`.
- [ ] **Step 2: `npm test` → FAIL.**
- [ ] **Step 3: Implementar las dos funciones de `reglas.js`.**
- [ ] **Step 4: Implementar `enviarResumenDiario`:**
  - si `!correoDisponible() || !esHoraDelResumen(ahora)`, devuelve 0;
  - busca los avisos con `importancia: "normal"`, `enviado: false`, `tipo` distinto de `recordatorio` y `fecha_creacion` de las últimas 48 h, de usuarios activos con mail activado o sin fila de preferencias;
  - los agrupa por usuario, manda un mail por usuario y marca `enviado = true` solo los de los mails que salieron bien, con el mismo patrón que `enviarRecordatoriosPorCorreo`.
- [ ] **Step 5: En `generarRecordatorios`,** después del `createMany`, publicar el conteo en el canal de cada `usuario_id` que tuvo filas nuevas. En `enviarRecordatoriosPorCorreo` no cambia nada.
- [ ] **Step 6: En `procesarRecordatorios`, sumar `await enviarResumenDiario()`** después de los recordatorios, dentro del mismo `try`.
- [ ] **Step 7: `npm test` → PASS.**
- [ ] **Step 8: Commit**: `feat(notificaciones): resumen diario por mail y recordatorios en vivo`.

### Task 5: Disparadores del lado del docente

**Files:**
- Modify:
  - `backend/src/modules/docente/docente.service.js` (`pedirCursada`, `aceptarPropuesta`, `rechazarPropuesta`)
  - `backend/src/modules/docente/ausencias.service.js` (`registrarAusencia`, `marcarRecuperada`)
  - `backend/src/modules/docente/actividades.service.js` (`crearActividad`, `actualizarActividad`, `eliminarActividad`)
  - `backend/src/modules/docente/planificacion.service.js` (`guardarPlanificacion`)
  - `backend/src/modules/avisos/avisos.service.js` (`crearAviso`)

**Interfaces:**
- Consumes: `notificar`, `usuarioDeInstitucion`, `cambioDeFecha` e `IMPORTANCIA` (Task 2).

Todos los avisos de esta task van a `usuarioDeInstitucion(cursada.institucion_id)`, con `actorId` igual al usuario docente. Cada llamada va **después** de que la operación quedó guardada, y nunca dentro de una `$transaction`.

| Punto | tipo | importancia | enlace |
|---|---|---|---|
| `pedirCursada` | `solicitud` | alta | `/institucion/solicitudes` |
| `aceptarPropuesta` / `rechazarPropuesta` | `invitacion` | alta | `/institucion/solicitudes` |
| `registrarAusencia` | `ausencia` | alta | `/institucion/docentes` |
| `marcarRecuperada` (solo si pasa a `true`) | `ausencia` | normal | `/institucion/docentes` |
| `crearActividad` examen/TP · tema | `evaluacion` · `tema` | alta · normal | `/institucion/cursos` |
| `actualizarActividad` (solo si `cambioDeFecha`) | ídem | ídem | ídem |
| `eliminarActividad` examen/TP | `evaluacion` | alta | `/institucion/cursos` |
| `guardarPlanificacion` | `planificacion` | alta | `/institucion/materias` |
| `crearAviso` (solo si `usuario.tipo === "profesor"`) | `mural` | normal | `/institucion/avisos` |

- [ ] **Step 1: Agregar en cada punto la llamada a `notificar`.** El título nombra al docente, la materia y el curso, por ejemplo `Juan Pérez pidió entrar a Matemática · 3° B`, o `Examen "Fracciones" de Matemática · 3° B movido al 21/11`.
  - En `actualizarActividad` y `eliminarActividad`, la fecha y el tipo anteriores se leen **antes** del UPDATE o DELETE, con el `obtenerActividad` que ya se llama.
- [ ] **Step 2: En `guardarPlanificacion`, antes de notificar,** comprobar con `prisma.notificaciones.findFirst({ where: { usuario_id: inst, tipo: "planificacion", leido: false, enlace: "/institucion/materias", titulo: { contains: <nombre de la materia y curso> }, fecha_creacion: { gte: hace24h } } })`. Si encuentra uno, no avisa.
- [ ] **Step 3: Verificar con Mailpit** (`localhost:8025`) y el backend en `npm run dev`, desde el frontend como docente:
  - pedir entrar a una materia;
  - registrar una ausencia;
  - crear un examen y cambiarle la fecha;
  - editar el mismo examen sin cambiar la fecha;
  - crear un tema;
  - guardar la planificación dos veces.

  Esperado: 5 mails en Mailpit para la casilla de la institución: solicitud, ausencia, examen creado, examen movido y la primera planificación. El examen editado sin cambio de fecha, el tema y la segunda planificación no mandan mail. En la tabla `notificaciones` de la institución hay 6 filas, contando la del tema con `importancia = normal` y `enviado = 0`.
- [ ] **Step 4: Commit**: `feat(notificaciones): avisos a la institución por acciones del docente`.

### Task 6: Disparadores del lado de la institución

**Files:**
- Modify:
  - `backend/src/modules/institucion/solicitudes.service.js` (`aceptarSolicitud`, `rechazarSolicitud`)
  - `backend/src/modules/institucion/invitaciones.service.js` (`invitarDocente`)
  - `backend/src/modules/institucion/calendario.service.js` (`avisarADocentes`)

**Interfaces:**
- Consumes: `notificar`, `usuarioDeProfesor` (Task 2).

| Punto | tipo | importancia | enlace |
|---|---|---|---|
| `aceptarSolicitud` / `rechazarSolicitud` | `solicitud` | alta | `/docente/cursadas` |
| `invitarDocente` | `invitacion` | alta | `/docente` |
| `avisarADocentes` | `aviso` | alta | `/docente/agenda` |

- [ ] **Step 1: Agregar las llamadas.** `actorId` es el usuario de la institución.
  - En `avisarADocentes`, reemplazar el `createMany` por `notificar({ usuarios, … })` y devolver lo que devuelve. El nombre de la institución sigue yendo en `mensaje`.
- [ ] **Step 2: Verificar con Mailpit:**
  - como institución, aceptar una solicitud, invitar a un docente y crear un evento con "avisar" tildado. Esperado: 3 mails para el docente.
  - repetir con `notif_email = 0` para ese docente. Esperado: 0 mails y las 3 filas igual en la base.
- [ ] **Step 3: Commit**: `feat(notificaciones): avisos al docente por acciones de la institución`.

### Task 7: Frontend: conexión en vivo

**Files:**
- Create: `frontend/src/app/api/notificaciones/stream/route.js`
- Create: `frontend/src/components/panel/useNotificacionesEnVivo.js` (reemplaza a `useNoLeidas.js`, que se borra)
- Modify: `frontend/src/app/api/notificaciones/conteo/route.js` (pasa a `/notificaciones/conteo`)

**Interfaces:**
- Produces: `useNotificacionesEnVivo({ inicial: number, ruta: string, activo: boolean }) → { noLeidas: number, ultima: { titulo, enlace } | null }`. `ultima` cambia con cada evento `notificacion` y queda en `null` al montar.

- [ ] **Step 1: Escribir el route handler `stream`:**
  - `export const dynamic = "force-dynamic"`;
  - lee la cookie con el mismo helper que `pedirApi`. Hay que exportar de `lib/api.js` un `tokenDeSesion()` para no duplicar la lectura de la cookie;
  - `fetch(\`${process.env.API_URL}/notificaciones/stream\`, { headers: { Authorization }, signal: request.signal, cache: "no-store" })`;
  - si no hay respuesta OK, devuelve `new Response(null, { status: 204 })`, y el `EventSource` deja de reintentar;
  - si hay, devuelve `new Response(upstream.body, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform" } })`.
- [ ] **Step 2: Escribir el hook:**
  - mantiene el polling de `useNoLeidas` (al cambiar de `ruta` y cada 2 min);
  - suma `new EventSource("/api/notificaciones/stream")` con listeners `conteo` (actualiza `noLeidas`) y `notificacion` (actualiza `noLeidas` y `ultima`);
  - cierra el `EventSource` en el cleanup; si `activo` es `false`, no abre nada.
- [ ] **Step 3: Verificación manual en dos navegadores** (docente en uno, institución en otro) con `npm run dev` en las dos puntas. Por ahora sin UI nueva: se mira en DevTools → Network → `stream` → EventStream.
  - Esperado: el docente pide entrar a una materia y en la pestaña de la institución aparece el evento `notificacion` en menos de un segundo.
  - **Reiniciar el backend:** el `EventSource` se reconecta solo y vuelve a llegar `conteo` con el número correcto.
- [ ] **Step 4: Kotty corre `npm run lint`.** Esperado: sin errores.
- [ ] **Step 5: Commit**: `feat(front): conexión en vivo de notificaciones`.

### Task 8: Frontend: campanita, desplegable y aviso emergente

**Files:**
- Create: `frontend/src/components/panel/Campanita.jsx` (`"use client"`)
- Create: `frontend/src/components/panel/AvisoEmergente.jsx`
- Create: `frontend/src/app/api/notificaciones/ultimas/route.js` (GET → las últimas 8, para el desplegable)
- Modify: `frontend/src/components/panel/MenuLateral.jsx` (usa el hook nuevo; campanita en escritorio junto a la marca y en la barra del celular)
- Modify: `frontend/src/components/panel/LayoutPanel.jsx` (`conNotificaciones = tipo === "profesor" || tipo === "institucion"`; el conteo inicial viene de `/notificaciones/conteo`)
- Modify: `frontend/src/lib/menu.js` (la institución suma `{ etiqueta: "Notificaciones", href: "/institucion/notificaciones", icono: "campana", contador: "notificaciones" }` en `cuenta`)
- Modify: `frontend/src/lib/acciones-notificaciones.js` (las acciones pasan a `/notificaciones/...` y revalidan el layout con `revalidatePath("/", "layout")`)

**Interfaces:**
- Consumes: `useNotificacionesEnVivo` (Task 7).
- Produces:
  - `<Campanita noLeidas={number} ultima={obj|null} hrefTodas={string} />`;
  - `<AvisoEmergente aviso={{ titulo, enlace } | null} />`: se muestra 6 s, con `role="status"` y `aria-live="polite"`.

- [ ] **Step 1: Escribir `Campanita`:**
  - un botón con el ícono `campana` y el contador `amber-300` (el mismo estilo que el de la barra del celular de hoy);
  - al abrirlo, hace `fetch("/api/notificaciones/ultimas")` y muestra hasta 8 avisos (los no leídos en negrita, con la fecha según `formatoFechaHora`);
  - tocar un aviso llama a la acción `marcarLeida` y navega a su `enlace`;
  - abajo, "Marcar todas como leídas" (acción `marcarTodasLeidas`) y "Ver todas" (`hrefTodas`);
  - se cierra con Escape o con un click afuera.
- [ ] **Step 2: Escribir `AvisoEmergente`.** Va abajo a la derecha, con fondo `tinta` y texto blanco, un link "Ver" al `enlace` y un botón para cerrarlo.
- [ ] **Step 3: Conectar todo en `MenuLateral`, `LayoutPanel` y `menu.js`.**
  - `hrefTodas` es `/docente/notificaciones` o `/institucion/notificaciones` según el panel: se pasa como prop desde `LayoutPanel`.
- [ ] **Step 4: Verificación manual con dos navegadores**, en computadora y con DevTools en modo celular:
  - la campanita se ve en todas las páginas de los dos paneles y **no** en el panel de superadmin;
  - cuando llega un aviso, sube el contador y aparece el aviso emergente;
  - abrir el desplegable, tocar un aviso: lleva al enlace y el contador baja;
  - con "Marcar todas como leídas", el contador llega a 0.
- [ ] **Step 5: `npm run lint` → sin errores.**
- [ ] **Step 6: Commit**: `feat(front): campanita en vivo en todos los paneles`.

### Task 9: Frontend: página de notificaciones de la institución y enlaces del docente

**Files:**
- Create: `frontend/src/app/(institucion)/institucion/notificaciones/page.jsx`
- Create: `frontend/src/components/panel/ListaNotificaciones.jsx` (sale de la lista que hoy está en la página del docente; la usan las dos páginas)
- Create: `frontend/src/components/institucion/FormularioMailInstitucion.jsx` (`"use client"`, un solo interruptor)
- Modify: `frontend/src/app/(docente)/docente/notificaciones/page.jsx` (usa `ListaNotificaciones` y `/notificaciones`)
- Modify: `frontend/src/lib/acciones-notificaciones.js` (suma `guardarMailInstitucion(estadoAnterior, formulario)` → `PUT /notificaciones/preferencias { email }`)

**Interfaces:**
- Produces:
  - `<ListaNotificaciones notificaciones={[...]} noLeidas={number} />`: cada aviso con su título como link al `enlace`, el botón "Marcar como leída" y una etiqueta "Importante" cuando `importancia === "alta"`;
  - `guardarMailInstitucion → { intento, valores: { email }, errores, exito? }`.

- [ ] **Step 1: Extraer `ListaNotificaciones`** desde la página del docente sin cambiar cómo se ve, sumando el link y la etiqueta.
- [ ] **Step 2: Escribir la página de la institución** con `exigirUsuario("institucion")`:
  - el texto dice "Te avisamos lo importante que hacen tus docentes";
  - a la izquierda, el interruptor de mail (deshabilitado con una explicación si `emailDisponible` es `false`); a la derecha, la lista.
- [ ] **Step 3: Pasar la página del docente a los endpoints nuevos.** El `FormularioPreferencias` del docente sigue igual, pero su acción apunta a `/notificaciones/preferencias`.
- [ ] **Step 4: Verificación manual:**
  - como institución, entrar a `/institucion/notificaciones`: aparecen los avisos de la Task 5 con su etiqueta "Importante";
  - apagar el mail y repetir una solicitud: no llega ningún correo a Mailpit;
  - como docente, cada aviso lleva a su página.
- [ ] **Step 5: `npm run lint` y `npm run build` → sin errores.**
- [ ] **Step 6: Commit**: `feat(front): página de notificaciones de la institución`.

### Task 10: Prueba de punta a punta

- [ ] **Step 1: Poner `RECORDATORIOS_MINUTOS=1` en el `.env`** para no esperar la pasada horaria. Para probar el resumen sin esperar a las 18:00: en la base, poner `fecha_creacion` de un aviso `normal` dentro de las 48 h; llamar a `enviarResumenDiario({ ahora: new Date("2026-11-17T21:30:00Z") })` desde un script `node -e`. Esperado: un mail "N novedades del día" en Mailpit, y al repetirlo no se manda otro.
- [ ] **Step 2: Repetir los escenarios de las secciones 7 y 3 del spec** con dos navegadores, y además con dos pestañas abiertas de la misma institución: las dos reciben el aviso, y al cerrar una, la otra sigue recibiendo.
- [ ] **Step 3: Volver `RECORDATORIOS_MINUTOS` a 60. Kotty corre `npm test` en `backend/` y `npm run build` en `frontend/`.** Esperado: todo PASS.
- [ ] **Step 4: Commit final** si quedó algún ajuste: `chore(notificaciones): ajustes de la prueba integral`.
