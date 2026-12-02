# Mis licencias (antes "Mis ausencias") — diseño

Fecha: 20-nov-2026 · Acordado con Kotty en el chat · Tamaño: proyecto (esquema + backend + 2 pantallas + pasada automática + acceso del suplente)

## Para qué
Hoy "Mis ausencias" es una libreta personal del docente: una fila por materia y por día, que
la institución no ve como trámite (solo aparece en su calendario, sin motivo).

Pasa a ser un **trámite de licencia** compartido entre el docente y la institución. Sirve como
control del docente **y** de la institución de las faltas **justificadas** y las **injustificadas**,
porque una falta sin justificar puede tener consecuencias a futuro. Además, toda licencia termina
informada a los alumnos en el mural del curso (sin el motivo), y queda en la agenda.

Casos reales que tiene que cubrir:
- Un docente avisa a la noche que mañana no va (un día, uno o varios cursos).
- Una licencia larga pedida con anticipación (ej.: licencia por maternidad, meses), que le da a la
  institución tiempo de buscar suplente.

## Objetivos
- El docente **solicita una licencia**: institución, uno o varios cursos de esa institución,
  **desde / hasta**, motivo, detalle opcional.
- La institución **resuelve**:
  - **por curso**: asigna un **suplente** o deja la clase **suspendida**;
  - **por licencia**: la marca **justificada** o **injustificada**.
- El aviso del mural **no se publica hasta que el curso está resuelto** (suplente o suspendida).
- Si llega el primer día y un curso sigue sin resolver, **se publica solo** "Clase suspendida"
  (mensaje automático) y se le avisa a la institución.
- Historial del docente **por año** (select de año) y **por institución** (select de institución).
- El título y el menú pasan de "Mis ausencias" a **"Mis licencias"**.

## No objetivos
- Adjuntar comprobantes (certificado médico). Se deja para después si sobra tiempo.
- Contadores/estadísticas en la página del docente y botones de filtro por estado (Kotty los
  descartó explícitamente).
- Exportar el historial.

## Anti-objetivos
- Que los alumnos o las familias vean el **motivo**, el detalle o el estado de justificación.
- Que el docente pueda cambiar una licencia que la institución ya resolvió.
- Que el mural anuncie algo antes de que se sepa si hay suplente (salvo el automático del día).
- Una vista "genérica" (kit de tarjetas, chips de colores, contadores grandes): Kotty pidió una
  vista moderna con identidad propia.

## Enfoques considerados
- **1) Tablas nuevas `licencias` + `licencia_curso` (elegido por Kotty).** El modelo dice lo que
  es: la justificación y el motivo viven una vez por licencia; la resolución (suplente/suspendida)
  y el aviso, una vez por curso. Costo: migración nueva y reescribir el módulo.
- 2) Ampliar `ausencias_docente` (hasta, estado, suplente, id de grupo). Menos SQL, pero motivo y
  justificación quedan repetidos en cada fila y justificar es actualizar N filas.
- (Descartado) Reusar `solicitudes`: resuelve sí/no, acá hay una resolución por curso con suplente.

## Modelo de datos — migración `docs/010_licencias.sql`
Mismo estilo que 001–009: comentario de cabecera con el requisito, `CREATE TABLE IF NOT EXISTS`,
FK explícitas con `CONSTRAINT ... FOREIGN KEY` (MariaDB ignora `REFERENCES` en línea), ENUM inline,
`utf8mb4_unicode_ci`, InnoDB. Después: `npx prisma db pull` + `npx prisma generate` (nunca
`migrate dev`).

`licencias`
- `id` INT PK · `profesor_id` FK profesores · `institucion_id` FK instituciones
- `fecha_desde` DATE · `fecha_hasta` DATE (CHECK `fecha_hasta >= fecha_desde`)
- `motivo` ENUM: los 7 de hoy + `maternidad` → `('enfermedad','turno_medico','tramite',
  'capacitacion','paro','personal','maternidad','otro')`
- `detalle` VARCHAR(255) NULL
- `justificacion` ENUM('pendiente','justificada','injustificada') DEFAULT 'pendiente'
- `observacion` VARCHAR(255) NULL — nota opcional de la institución al justificar
- `resuelta_por_usuario_id` INT NULL FK usuarios · `fecha_resolucion` DATETIME NULL
- `fecha_solicitud` DATETIME DEFAULT CURRENT_TIMESTAMP (UTC, como todo instante)
- Índices: (`profesor_id`, `fecha_desde`), (`institucion_id`, `fecha_desde`)

`licencia_curso`
- `id` INT PK · `licencia_id` FK licencias ON DELETE CASCADE · `cursada_id` FK cursadas
- `resolucion` ENUM('pendiente','suplente','suspendida') DEFAULT 'pendiente'
- `suplente_profesor_id` INT NULL FK profesores — suplente que está en la plataforma
- `suplente_nombre` VARCHAR(120) NULL — suplente que no está en la plataforma
- `automatica` BOOLEAN DEFAULT FALSE — la suspendió la pasada automática, no la institución
- `publicacion_id` INT NULL FK publicaciones ON DELETE SET NULL — el aviso del mural
- UNIQUE (`licencia_id`, `cursada_id`)
- Regla (en el servicio): `resolucion='suplente'` ⇒ exactamente uno de `suplente_profesor_id` /
  `suplente_nombre`; las otras ⇒ ambos NULL.

Validaciones de negocio (servicio, no base):
- Todos los cursos de una licencia son de la misma institución (`licencias.institucion_id`) y el
  docente es titular o suplente de cada uno (`cursadaDelDocente`).
- No se puede solicitar una licencia que se solape con otra del mismo docente en el mismo curso
  (409, campo `fecha_desde`).
- `fecha_desde` puede ser pasada (licencia cargada después de faltar), hasta 30 días atrás.
  *Decisión de Claude.*

`ausencias_docente` queda en la base pero **deja de usarse** (sus datos son de prueba; el seed se
actualiza para crear licencias). Se puede borrar en una migración posterior.

## "Días de la licencia" — función pura compartida
`backend/src/modules/licencias/licencias.dias.js` + test con `node --test` (como
`avisos.periodo.test.js`):
`diasDeClase({ desde, hasta, horarios, feriados })` → lista de "AAAA-MM-DD" en los que ese curso
tiene clase según `horarios.dia_semana`, dentro del rango, **sin feriados nacionales**.
Solo cuenta días dentro del **año lectivo del curso** (`aulas.anio_lectivo`): una licencia de
noviembre a marzo muestra en los cursos de este año solo las clases de noviembre y diciembre; los
cursos del año siguiente son otras cursadas y van en otra licencia. Los recesos escolares no están
modelados en la base: se cuentan como días de clase (limitación conocida, fuera de alcance).
*Decisión de Claude, tras la revisión.*
La usan: la tira de días de las dos pantallas, la agenda, el calendario institucional, el mural y
la pasada automática. Así los consumidores que hoy leen `ausencias_docente` día por día siguen
recibiendo `ausencias: [{ fecha, cursadaId, ... }]` y casi no cambian en el frontend.

## Flujo y avisos
1. **Docente solicita** (`POST /docente/licencias`): crea licencia + filas `licencia_curso` en
   `pendiente`. **No publica nada en el mural.** Notifica a la institución (importancia alta,
   tipo `ausencia` del ENUM existente): "Ana Gómez pidió licencia del 26 al 28/11 (Matemática 2° B,
   3° A)", enlace `/institucion/licencias`. Sin motivo en el mail. *El tipo `ausencia` se reusa
   para no tocar el ENUM de notificaciones: decisión de Claude.*
2. **Docente cancela** (solo si la justificación está `pendiente` y ningún curso fue resuelto por
   la institución — los `automatica=true` no cuentan): borra la licencia y sus avisos. Si la
   institución ya resolvió algo, 409 "La institución ya la resolvió".
3. **Institución resuelve un curso** (`PATCH /institucion/licencias/:id/cursos/:cursoId`):
   `{ resolucion: 'suplente', suplenteProfesorId | suplenteNombre }` o `{ resolucion: 'suspendida' }`.
   En la misma transacción crea o actualiza **un aviso por curso** (`publicaciones` tipo `aviso`,
   autor = usuario de la institución, `institucion_id`, `publicacion_aula` = el aula del curso):
   - suspendida → "Sin clase de Matemática del 26 al 28/11"
   - suplente → "Matemática del 26 al 28/11: la dicta Laura Pérez (suplente)"
   - `fecha_expiracion` = fin del día `fecha_hasta` en hora argentina.
   - Sin motivo, nunca.
   Cambiar la resolución reescribe el mismo aviso (no se duplica). Notifica al docente.
4. **Institución justifica** (`PATCH /institucion/licencias/:id`):
   `{ justificacion: 'justificada'|'injustificada', observacion? }`. Se puede cambiar después
   (corrección), queda registrado quién y cuándo. Notifica al docente (importancia alta).
5. **Pasada automática** (`procesarLicenciasVencidas`, la llama `procesarRecordatorios` cada hora
   desde `server.js`). *Momento exacto: decisión de Claude, tras la revisión.* Para cada
   `licencia_curso` en `pendiente`, se mira su **próximo día de clase** dentro del rango que sea
   hoy o después (`diasDeClase`). Si ese día es **hoy** y ya son las **7:00** (hora argentina) →
   `resolucion='suspendida'`, `automatica=true`, publica el aviso "Sin clase…" (desde hoy hasta
   `fecha_hasta`) y notifica a la institución ("Se avisó clase suspendida porque no se resolvió a
   tiempo"). Así un curso cuya primera clase cae días después del inicio no se suspende antes, y la
   institución tiene la mañana del día para resolver un aviso de la noche anterior.
   - Días ya pasados nunca se anuncian: una licencia cargada con `fecha_desde` pasada solo dispara
     el automático si le queda algún día de clase desde hoy.
   - Es idempotente: solo toca filas en `pendiente`. La institución puede después asignar suplente
     y el aviso se reescribe.
   - Una suspensión `automatica` **no** cuenta como "resuelta por la institución" para la regla de
     cancelación: el docente puede cancelar mientras la institución no haya tocado nada.
6. **Borrado**: si se borra una licencia (solo posible estando pendiente) se borran sus avisos.

## Suplente
- Puede ser un docente vinculado a la institución (`institucion_profesor`) o un nombre escrito.
- Si la cursada ya tiene suplente fijo (`cursadas.profesor_suplente_id`), el buscador lo propone
  primero, pero igual hay que confirmarlo: la clase queda "sin resolver" hasta que la institución
  elige. *Decisión de Claude.*
- El suplente que está en la plataforma recibe una notificación ("Cubrís Matemática 2° B del 26 al
  28/11") y esas clases aparecen en su agenda y en su franja de hoy. *Decisión de Claude.*
- **Acceso al aula durante la licencia (decidido por Kotty):** un suplente de la plataforma tiene,
  entre `fecha_desde` y `fecha_hasta` (hora argentina, inclusive), el mismo acceso al aula que el
  titular (planilla, asistencia, notas, mural, planificación); al terminar lo pierde solo, sin
  tareas programadas. Se implementa en `docente/acceso.js`: `cursadaDelDocente` acepta también a
  quien figura como `suplente_profesor_id` en un `licencia_curso` con `resolucion='suplente'` de una
  licencia vigente hoy. Lo mismo para los listados que hoy usan `{ profesor_id } OR
  { profesor_suplente_id }` (Mis aulas, agenda, avisos): suman las cursadas que cubre hoy. Los
  registros que carga quedan a su nombre, como hoy. El titular de licencia **no pierde** el acceso.
  Un suplente escrito a mano no tiene cuenta: solo se muestra su nombre.

## API
Docente — nuevo `backend/src/modules/licencias/` (routes/schemas/service), montado en
`/api/v1/docente/licencias` (reemplaza `/docente/ausencias`, que se desmonta):
- `GET /?anio=&institucionId=` → `{ licencias, anios, instituciones }`. Sin año → año actual.
  `anios` = años con licencias + el actual (para el select). Una licencia "es del año" si su
  `fecha_desde` cae en ese año. *Decisión de Claude.* Cada licencia trae sus cursos con
  `resolucion`, suplente (nombre a mostrar) y `dias` (de `diasDeClase`).
- `POST /` → `{ institucionId, cursadaIds[], fechaDesde, fechaHasta, motivo, detalle? }`
- `DELETE /:id` → cancelar (solo pendiente)

Institución — `/api/v1/institucion/licencias`:
- `GET /?anio=&estado=por_resolver|resueltas` → licencias de sus docentes, con motivo y detalle
  (la institución sí lo ve), ordenadas por `fecha_desde` ascendente en "por resolver" y
  descendente en "resueltas". "Por resolver" = algún curso pendiente o justificación pendiente.
- `PATCH /:id` (justificación) · `PATCH /:id/cursos/:cursoId` (resolución)
- El buscador de suplente usa el autocompletado de docentes de la institución que ya existe
  (`/api/autocompletar/docentes`), limitado a sus docentes vinculados (`institucion_profesor`),
  máx. 10 resultados.

Validación con zod como el resto; errores con `{ ok:false, error, campos }`.

## Consumidores que hoy leen `ausencias_docente`
Pasan a leer licencias resueltas (o todas, según el caso) expandidas con `diasDeClase`:
- `docente/agenda.service.js` → días de sus licencias (todas, con estado) — la agenda del docente.
- `institucion/calendario.service.js` → días de licencias de sus docentes (sin motivo).
- `publico/mural.service.js` → **solo cursos resueltos** (suplente o suspendida), sin motivo; el
  bloque "ausencias" muestra "Con suplente" o "Sin clase". Ventana: últimas 2 semanas como hoy.
- `frontend/src/components/docente/FranjaHoy.jsx` → una clase con licencia hoy aparece tachada
  (si es suspendida) o con "La da tu suplente" (si hay suplente).
- `CalendarioDocente.jsx` → el clic en una licencia lleva a `/docente/licencias`.

## Frontend
Identidad del panel: Lexend; `--tinta #12344d`, `--hoja #f5f7f9`, `--renglon #dbe3ea`,
`--celeste #0369a1`; se suman verde `#1f7a5a` (justificada) y bordó `#a8262f`
(injustificada / suspendida). Diseño aprobado en el chat (boceto v3, "línea de tiempo"):

**`/docente/licencias` — "Mis licencias"** (renombrar carpeta `ausencias` → `licencias`; dejar
`/docente/ausencias` redirigiendo a la nueva para no romper enlaces de notificaciones viejas)
- Encabezado: título "Mis licencias" + botón "Solicitar licencia" (abre el formulario: modal o
  panel desplegable, a criterio del builder).
- Debajo, solo dos selects: **institución** ("Todas mis instituciones") y **año** (el actual por
  defecto). El filtro vive en la URL (`?institucion=&anio=`), lo resuelve el servidor.
- **Línea de tiempo** agrupada por mes (de más reciente a más vieja): a la izquierda la fecha de
  inicio en número grande (Lexend 300, tabular) y "al vie 28" debajo; una línea vertical de
  renglón con un punto por licencia (color según justificación); a la derecha institución,
  motivo + "pedida el 20/11", y la etiqueta recta de estado (En trámite / Justificada /
  Injustificada, con ícono).
- **Tira de días por curso** (el elemento distintivo): una fila por curso y una celda por día de
  clase de ese curso dentro del rango (`dias`); celeste = con suplente, bordó = suspendida, rayada
  = sin resolver; al final de la fila "Suplente: Laura Pérez" / "Clase suspendida" / "Sin
  resolver". Leyenda corta debajo. En licencias largas (más de ~15 días de clase) la tira se
  comprime: celdas más finas o un resumen "32 clases" con la barra proporcional. *A criterio del
  builder, manteniendo los colores.*
- Licencia pendiente: botón "Cancelar" (con confirmación). Resuelta: sin acciones.
- Aviso fijo en pendientes: "Si llega el día sin resolver, el mural avisa la clase suspendida."
- Año vacío: "No tenés licencias en 2025."
- Formulario "Solicitar licencia": institución (select) → aparecen sus cursos como casillas
  (uno o varios) → desde / hasta (por defecto hoy / hoy) → motivo → detalle. Muestra en vivo
  "3 clases en 2 cursos" usando los horarios. Al enviar: "Licencia enviada a EES N° 3. Te
  avisamos cuando la resuelvan."

**`/institucion/licencias` — "Licencias docentes"** (nueva entrada en el menú de institución,
ícono a elegir en `Icono.jsx`)
- Título + select de año. Dos grupos: "Para resolver" (lo que empieza antes, primero, con "en 6
  días") y "Resueltas". Misma línea de tiempo.
- En "Para resolver", por curso: buscador de suplente (autocompletado; si no aparece, "Usar
  'texto' como nombre") y botón "Suspender clase". Abajo: "Marcar injustificada" / "Marcar
  justificada" + observación opcional.
- Se ve el motivo y el detalle.

`lib/menu.js`: docente "Mis ausencias" → "Mis licencias" (`/docente/licencias`); institución
agrega "Licencias" (`/institucion/licencias`). `lib/formatos.js`: `NOMBRE_MOTIVO` suma
`maternidad: "Licencia por maternidad"`, y nuevos `NOMBRE_JUSTIFICACION`, `NOMBRE_RESOLUCION`.
Server Actions nuevas en `lib/acciones-licencias.js` (reemplaza `acciones-ausencias.js`).

## Seed
`backend/script/seed-demo.js`: cambia las ausencias de ejemplo por licencias en los tres estados
(pendiente, justificada con suplente, injustificada suspendida) y una larga de maternidad.

## Lo que decidió Kotty en el chat
- Es un registro de control del docente e institucional de faltas justificadas e injustificadas.
- Toda licencia se vincula a un aviso del mural y queda en la agenda; los alumnos no ven el motivo,
  solo que se suspende la clase o que hay suplente.
- El aviso no se muestra hasta resolver si hay suplente; la institución asigna el suplente; si no
  hay, la clase se suspende. Las licencias largas se piden con anticipación.
- Si no se resuelve a tiempo: mensaje automático.
- Enfoque 1 (tablas nuevas). Título "Mis licencias".
- Vista: sin contadores ni botones de filtro; select de institución y de año; estilo moderno y
  propio, no "papel" (boceto v3 aprobado).
- El suplente de la plataforma tiene acceso temporal al aula mientras dura la licencia.

## Queda a criterio de quien construye
Textos de ayuda y de error; ícono del menú; modal vs. panel para el formulario; compresión de la
tira de días en licencias largas; orden exacto de los commits.
