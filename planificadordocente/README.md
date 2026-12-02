# Mi Agenda — Planificador Docente

Trabajo Final 2026. Aplicación web para que un docente lleve sus cursos:
asistencia, calificaciones, planificación de temas y exámenes, agenda,
avisos y foro, con acceso también desde una app móvil.

**Integrantes:** Tolosa J. · González J.V.M. · Palacios Murias J.M.

---

## Cómo está organizado

El sistema tiene **tres tipos de cuenta** (`usuarios.tipo_usuario`) y una cadena
de responsabilidad que copia cómo funciona una escuela real:

> El **SUPERADMIN** da de alta instituciones → la **INSTITUCIÓN** vincula
> profesores y arma las cursadas → el **PROFESOR** planifica y carga.

**El registro público es solo para docentes** (`/registro`, que llama a
`POST /auth/registro`). Las instituciones no se registran: las da de alta el
superadmin desde su panel.

La entidad central es la **cursada** = aula + materia + profesor, siempre de la
misma institución. Horarios, actividades (temas, exámenes, TP), notas y
asistencias cuelgan de un `cursada_id`.

Cada tipo de cuenta tiene su panel:

| Tipo de cuenta | Panel | URL |
|---|---|---|
| `superadmin` | Plataforma | `/plataforma` |
| `institucion` | Institucional | `/institucion` |
| `profesor` | Docente | `/docente` |

---

## Stack

| Capa | Tecnología | Versión |
|---|---|---|
| Base de datos | MariaDB (XAMPP) | 10.4+ |
| API | Node.js + Express (ESM) | Express 5 |
| ORM | Prisma | **6.19.3 — fijada** |
| Autenticación | JWT + bcrypt | jsonwebtoken 9 · bcryptjs 3 |
| Validación | Zod | 4 |
| Frontend | Next.js App Router + Tailwind | **16.4.5 — fijada** |
| Calendario (sección "Agenda") | FullCalendar React (MIT) + temporal-polyfill | **7.1.3 / 1.0.6 — fijadas** |
| PDF de exámenes y TP | pdfkit (MIT), en el backend | **0.20.2 — fijada** |
| App móvil | React Native + Expo | SDK 57 · Metro |
| Runtime | Node.js | 22 |

> ⚠️ **Nunca instalar con `@latest`.** El tag `latest` de Prisma apunta a una
> release candidate de la versión 8 que cambia el CLI y rompe el proyecto. Si
> `npx prisma` muestra un cartel ofreciendo actualizar a `8.0.0-rc.x`, ignorarlo.
> Instalar siempre con la versión explícita y usar `npm ci` para respetar el
> `package-lock.json`.

---

## ¿Ya tenías el proyecto clonado? Cómo actualizarte

Desde el 28/09/2026 el proyecto usa el **esquema v2** (base `agenda_docente`,
modelo de cursadas). La base vieja `plandocente` ya no se usa. Si venías de la
versión anterior, seguí estos pasos una sola vez, parado en la raíz del repo:

```powershell
git pull

# dependencias (por si cambiaron)
cd backend;  npm ci; cd ..
cd frontend; npm ci; cd ..

# base nueva (no toca plandocente; si querés, borrala después desde phpMyAdmin)
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root < docs\agenda_docente_schema.sql"

# migraciones, en orden (ver paso 2 de la puesta en marcha)
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\001_registro_y_aulas.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\002_cambio_password.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\003_origen_solicitud.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\004_ausencias_docente.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\005_planificacion_anual.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\006_mural_y_notificaciones.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\007_datos_institucion.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\008_catalogo_materias.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\009_notificaciones_tiempo_real.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\010_licencias.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\011_numero_empleado_docente.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\012_cargos_declaracion_jurada.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\013_domicilio_docente.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\014_notificaciones_push.sql"
```

Después:

1. **Backend:** abrí `backend/.env` y dejalo como `backend/.env.example`:
   base `agenda_docente` y las variables nuevas `JWT_SECRET` y `JWT_EXPIRA`
   (ver paso 3 de la puesta en marcha).
2. **Frontend:** creá `frontend/.env.local` (paso 3).
3. En `backend/` corré `npx prisma generate`.
4. Creá tu superadmin (paso 4).
5. Verificá (paso 6).

---

## Puesta en marcha desde cero

Requisitos: **Node.js 22+**, **XAMPP** (con MySQL/MariaDB corriendo) y **git**.
Los comandos son para **PowerShell** en Windows.

### 1. Clonar e instalar

```powershell
git clone https://github.com/kottypalacios/planificadordocente.git
cd planificadordocente

cd backend
npm ci

cd ../frontend
npm ci
```

`npm ci` en vez de `npm install`: instala exactamente las versiones del
`package-lock.json`, para que los tres tengamos lo mismo.

### 2. Crear la base de datos

Arrancar Apache y MySQL desde el panel de XAMPP. Después, una de dos:

**Por phpMyAdmin** → `localhost/phpmyadmin` → pestaña **Importar** → elegir
`docs/agenda_docente_schema.sql` → Continuar.

**Por consola** (desde la raíz del proyecto):

```powershell
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root < docs\agenda_docente_schema.sql"
```

> PowerShell no entiende el `<` para redirigir archivos; `cmd /c` le pasa el
> comando a la consola clásica de Windows, que sí. Si tu root tiene clave,
> agregá `-p` después de `-u root`.

**Después, aplicar las migraciones en orden** (desde la raíz del proyecto).
El script base es el esquema v2 que se entregó a la cátedra; las migraciones
agregan lo que se sumó después (aprobación de instituciones, links de
invitación, solicitudes, contraseña temporal). Sin ellas el login falla.

```powershell
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\001_registro_y_aulas.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\002_cambio_password.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\003_origen_solicitud.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\004_ausencias_docente.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\005_planificacion_anual.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\006_mural_y_notificaciones.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\007_datos_institucion.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\008_catalogo_materias.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\009_notificaciones_tiempo_real.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\010_licencias.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\011_numero_empleado_docente.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\012_cargos_declaracion_jurada.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\013_domicilio_docente.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente < docs\014_notificaciones_push.sql"
```

Por phpMyAdmin: seleccionar la base `agenda_docente` → **Importar** → cada
archivo, en orden. Todas son idempotentes: correrlas dos veces no rompe nada.

> Las migraciones 002 y 003 no traen `USE agenda_docente;`: por eso el nombre
> de la base va en el comando.

El script crea la base `agenda_docente`: 22 tablas, 3 vistas, 6 triggers y
44 claves foráneas. **No trae datos semilla** (ni siquiera un usuario). Las
migraciones suman 4 tablas más (26 en total).

> ⚠️ El script empieza con `DROP DATABASE IF EXISTS agenda_docente`. Si ya
> tenés datos cargados en esa base, **los borra**.

### 3. Configurar las variables de entorno

**Backend:**

```powershell
cd backend
copy .env.example .env
```

Editar `backend/.env` con los datos de tu máquina. `JWT_SECRET` hay que
generarlo (cada uno el suyo, nunca se comparte):

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Variables opcionales (todo funciona sin ellas; ver los comentarios de `.env.example`):

| Variable | Para qué | Sin ella |
|---|---|---|
| `FRONTEND_URL` | links del QR del mural y de los emails | usa `http://localhost:3000` |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`… | avisos por correo (con Gmail: contraseña de aplicación) | los avisos llegan solo dentro de la plataforma |
| `IA_PROVEEDOR`, `GEMINI_API_KEY`, `GEMINI_MODEL` | Asistente de IA de "Exámenes y TP" (chat para crear exámenes y TP, revisar y variar) | el botón avisa que la IA no está configurada; con `IA_PROVEEDOR="simulado"` se prueba sin clave |
| `RECORDATORIOS_MINUTOS` | cada cuánto se generan los recordatorios (0 = apagado) | cada 60 minutos |

Generar el cliente de Prisma a partir de la base:

```powershell
npx prisma generate
```

> Solo hace falta `npx prisma db pull` si alguien cambió el `.sql`: el
> `schema.prisma` que está en el repo ya corresponde a la v2.

**Frontend:**

```powershell
cd ../frontend
copy .env.example .env.local
```

Con los valores por defecto ya funciona (la API en `http://localhost:4000/api/v1`).

### 4. Crear tu superadmin

La base arranca vacía, así que **no hay usuario ni clave por defecto**: los
elegís vos. Parado en `backend/`:

```powershell
node script/crear-superadmin.js admin@miagenda.com "UnaClaveLarga123"
```

Tiene que responder `Superadmin creado: id 1, ...`. La clave necesita al menos
8 caracteres. Si lo corrés de nuevo y ya existe uno, avisa y no crea otro.

> La clave se guarda hasheada con bcrypt: si te la olvidás no se puede
> recuperar. Mientras no haya instituciones cargadas, se puede borrar y volver
> a crear:
>
> ```powershell
> cmd /c "C:\xampp\mysql\bin\mysql.exe -u root agenda_docente -e ""DELETE FROM usuarios WHERE tipo_usuario='superadmin';"""
> ```

### 4 bis. Cargar los feriados nacionales

Los feriados se marcan en el calendario de cada institución y en la agenda de
cada docente. Salen de https://www.argentina.gob.ar/feriados y se cargan con un
script. Parado en `backend/`:

```powershell
node script/cargar-feriados.js
```

Se puede correr todas las veces que haga falta: reemplaza los feriados del año
sin duplicar. Cuando el Gobierno publique o cambie feriados, se actualiza la
lista `FERIADOS` de `backend/script/cargar-feriados.js` y se vuelve a correr.

### 5. Levantar todo

Dos terminales:

```powershell
# terminal 1 — API en http://localhost:4000
cd backend
npm run dev

# terminal 2 — web en http://localhost:3000
cd frontend
npm run dev
```

> Next lee `.env.local` solo al arrancar: si lo cambiás, reiniciá `npm run dev`.

### 6. Verificar que quedó bien

1. `http://localhost:4000/api/v1/salud/db` tiene que responder:

   ```json
   { "ok": true, "conteos": { "usuarios": 1, "instituciones": 0, "materias": 0 } }
   ```

2. `http://localhost:3000/docente` sin sesión te tiene que mandar a `/login`.
3. En `/login`, ingresá con el superadmin del paso 4: tenés que caer en
   `/plataforma` con el saludo "Hola, Superadministrador".
4. **Cerrar sesión** te devuelve a `/login`.

Si todo eso anda, la base, los `.env`, Prisma, la API y el frontend están bien
conectados.

---

## Estructura del repositorio

```
planificadordocente/
├── docs/
│   └── agenda_docente_schema.sql   # ⭐ esquema vigente (v2) — fuente de verdad
│
├── backend/                         # API REST (Express, puerto 4000)
│   ├── src/
│   │   ├── config/prisma.js         # instancia única del cliente de base de datos
│   │   ├── middlewares/
│   │   │   ├── authGuard.js         # exige token JWT válido (401 si no)
│   │   │   └── rolGuard.js          # restringe por tipo de usuario (403 si no)
│   │   ├── modules/
│   │   │   └── auth/
│   │   │       ├── auth.routes.js   # HTTP: valida con Zod y responde
│   │   │       └── auth.service.js  # lógica: no sabe nada de Express
│   │   ├── app.js                   # middlewares y rutas (no abre el puerto)
│   │   └── server.js                # punto de entrada: levanta el servidor
│   ├── script/
│   │   └── crear-superadmin.js      # alta del primer usuario
│   ├── prisma/schema.prisma         # GENERADO por `prisma db pull` — no editar a mano
│   └── .env.example                 # plantilla de variables de entorno
│
└── frontend/                        # Next.js App Router (puerto 3000)
    ├── src/
    │   ├── app/
    │   │   ├── (publico)/login/     # /login
    │   │   ├── (plataforma)/plataforma/    # /plataforma  — superadmin
    │   │   ├── (institucion)/institucion/  # /institucion — institución
    │   │   ├── (docente)/docente/          # /docente     — profesor
    │   │   ├── layout.js            # layout raíz (único con <html> y <body>)
    │   │   └── page.js              # landing pública
    │   ├── components/
    │   │   ├── ui/                  # genéricos: CampoTexto, Boton, Alerta
    │   │   └── auth/                # FormularioLogin, FormularioRegistro
    │   ├── lib/
    │   │   ├── rutas.js             # panel de cada tipo de cuenta + nombre de la cookie
    │   │   ├── sesion.js            # leer la sesión en el servidor (obtenerUsuario, exigirUsuario)
    │   │   └── acciones-auth.js     # Server Actions: iniciarSesion, cerrarSesion
    │   └── proxy.js                 # corta el paso a los paneles si no hay cookie
    └── .env.example                 # plantilla de variables de entorno

mobile/                              # React Native + Expo — mismo /api/v1
├── src/app/                         # rutas; una pantalla por archivo
│   ├── _layout.js                   # proveedores + guardas de ruta por sesión
│   ├── index.js                     # pantalla de arranque (recupera la sesión)
│   ├── login.js
│   ├── cambiar-password.js          # obligatoria por regla de negocio
│   └── inicio.js
├── src/components/                  # Campo, Boton, Aviso, Logo, Icono
├── src/lib/                         # cliente HTTP, sesión, contexto, tema, marca
└── tools/generar-iconos.mjs          # genera los PNG de marca desde lib/marca
```

Los paréntesis de las carpetas de `app/` son **grupos de rutas**: organizan el
código pero no aparecen en la URL (`(publico)/login/page.jsx` responde en
`/login`).

---

## Cómo funciona el login

```
Navegador ──form──▶ Server Action (Next :3000) ──fetch──▶ API Express (:4000)
          ◀── cookie httpOnly "sesion" con el JWT ──┘
```

- El navegador **nunca habla directo con la API** ni ve el token: el formulario
  llama a la Server Action `iniciarSesion`, que corre en el servidor de Next,
  le pega a `POST /api/v1/auth/login` y guarda el JWT en una cookie `httpOnly`
  (el JavaScript de la página no puede leerla).
- **Dos controles de acceso:** `proxy.js` solo mira si existe la cookie (rápido,
  corta antes de renderizar). La verificación real la hace `exigirUsuario()`
  al principio de cada página privada, que consulta `GET /api/v1/auth/yo`.
- **Para proteger una página nueva** alcanza con arrancarla así:
  `const usuario = await exigirUsuario("profesor");`
- La futura app React Native usa la misma API mandando
  `Authorization: Bearer <token>`.

### Endpoints disponibles

| Método | Ruta | Acceso | Qué hace |
|---|---|---|---|
| GET | `/api/v1/salud` | público | ¿está vivo el proceso? |
| GET | `/api/v1/salud/db` | público | ¿conecta con la base? |
| POST | `/api/v1/auth/login` | público | `{ email, password }` → `{ token, usuario }` |
| POST | `/api/v1/auth/registro` | público | alta de un docente: `{ email, password, nombre, apellido, dni }` → `{ token, usuario }` |
| GET | `/api/v1/auth/yo` | con token | datos del usuario logueado |
| GET/POST | `/api/v1/docente/cursadas/:id/alumnos` | docente de esa materia | planilla del curso / agregar alumno |
| DELETE | `/api/v1/docente/cursadas/:id/alumnos/:matriculaId` | docente de esa materia | baja del curso (conserva el historial) |
| POST/DELETE | `/api/v1/docente/cursadas/:id/observaciones[/:id]` | docente de esa materia | anotaciones privadas sobre un alumno |
| GET/PUT | `/api/v1/docente/cursadas/:id/asistencia` | docente de esa materia | asistencia de un día (`?fecha=AAAA-MM-DD`) |
| GET/POST | `/api/v1/docente/cursadas/:id/notas` | docente de esa materia | planilla de notas / cargar una evaluación |
| DELETE | `/api/v1/docente/cursadas/:id/notas/:notaId` | docente de esa materia | borrar una nota |
| PUT | `/api/v1/docente/cursadas/:id/planificacion` | docente de esa materia | guardar la planificación anual (fundamentación, objetivos, criterios de acreditación, bibliografía) |
| PUT | `/api/v1/docente/actividades/:id` | docente de esa materia | editar un tema, examen o TP |
| GET | `/api/v1/docente/cursadas/:id/planilla` | docente de esa materia | planilla completa (solo lectura): asistencia por día, notas, promedio y última anotación |
| GET/POST | `/api/v1/docente/licencias?anio=&institucionId=` | docente | historial de licencias de un año / solicitar licencia (uno o varios cursos, desde/hasta) |
| DELETE | `/api/v1/docente/licencias/:id` | docente | cancelar (solo si la institución no la resolvió) |
| GET | `/api/v1/institucion/licencias?anio=&estado=` | institución | licencias de sus docentes (`por_resolver` o `resueltas`) |
| GET | `/api/v1/institucion/licencias/suplentes?q=&cursadaId=` | institución | hasta 10 docentes de la institución para suplente |
| PATCH | `/api/v1/institucion/licencias/:id` | institución | justificada / injustificada (+ observación) |
| PATCH | `/api/v1/institucion/licencias/:id/cursos/:cursoId` | institución | suplente o clase suspendida: publica el aviso del mural |
| GET | `/api/v1/docente/agenda?desde=&hasta=` | docente | agenda del rango (máx. 62 días): eventos, actividades con fecha (temas, exámenes, TP), días de licencia |
| POST | `/api/v1/docente/eventos` | docente | agendar un evento personal (salida, turno médico, licencia...) |
| PUT/DELETE | `/api/v1/docente/eventos/:id` | docente dueño | editar / borrar un evento personal |
| GET/PUT | `/api/v1/docente/notificaciones[/preferencias]` | docente | avisos (campanita) / con cuánta anticipación y por dónde avisar |
| PATCH/POST | `/api/v1/docente/notificaciones/:id/leida` · `/leer-todas` | docente | marcar como leídas |
| GET | `/api/v1/docente/variantes/estado` | docente | si hay IA configurada |
| POST | `/api/v1/docente/actividades/:id/variantes[/aceptar]` | docente de esa materia | proponer variantes con IA (no guarda) / guardar la que aprobó |
| GET | `/api/v1/publico/murales?buscar=` | **público** | buscar el mural de un curso |
| GET | `/api/v1/publico/murales/:codigo[/qr]` | **público** | mural del curso (solo lectura) / QR para imprimir |
| GET/POST | `/api/v1/avisos` | institución o docente | mis avisos + cursos habilitados / publicar |
| PUT/DELETE | `/api/v1/avisos/:id` | autor del aviso | editar / eliminar |
| GET | `/api/v1/avisos/mural/:aulaId` | institución o docente del curso | avisos vigentes del curso |

---

## Convenciones del proyecto

Estas no son opiniones: romperlas hace fallar cosas.

**El esquema SQL manda, Prisma sigue.** El flujo es: editar
`docs/agenda_docente_schema.sql` → ejecutarlo contra la base →
`npx prisma db pull` → `npx prisma generate`. **Nunca `prisma migrate dev`**:
intentaría reescribir la base desde el archivo de Prisma y perdería lo que Prisma
no representa (los triggers, entre otras cosas). Por eso `prisma/schema.prisma`
no se edita a mano: la próxima introspección pisa los cambios.

**Los triggers validan reglas que Prisma no ve.** `eventos` (ámbito vs.
institución/profesor), `publicaciones` (aviso, foro, comentario) y `adjuntos`
(una actividad o una publicación, nunca las dos). Si se violan, MariaDB corta la
operación con un error `SQLSTATE 45000` y el mensaje del trigger. Conviene
validar lo mismo antes, con Zod, para devolver un 400 claro.

**Las FK compuestas se escriben con ids sueltos.** `notas` y `asistencias`
repiten `aula_id` para garantizar que la matrícula y la cursada sean de la misma
aula. En Prisma se crean pasando los ids directos
(`data: { matricula_id, cursada_id, aula_id, valor }`), no con `connect`.

**Nada se borra si tiene historial.** Profesores, matrículas, cursadas y
actividades con notas o asistencias tienen `ON DELETE RESTRICT`. La baja es
lógica: `usuarios.activo = false` (no puede iniciar sesión) o
`matriculas.fecha_baja`.

**Todos los instantes se guardan en UTC.** Las columnas `DATETIME` guardan UTC
por convención y la conversión a hora argentina se hace en el frontend. El
backend nunca escribe una hora local.

**Tipos que llegan raros al frontend.** `notas.valor` es `DECIMAL`: viaja como
texto (`"8.50"`). Las columnas `TIME` de `horarios` llegan como fecha del
1/1/1970: hay que quedarse solo con la hora. Las vistas `v_cursadas`,
`v_boletin` y `v_agenda_profesor` no las ve Prisma: se consultan con
`prisma.$queryRaw` (y sus `COUNT(*)` vuelven como BigInt, que `app.js` ya sabe
serializar).

**Backend: rutas y servicios separados.** Cada módulo nuevo (instituciones,
cursadas, notas...) sigue el patrón de `modules/auth/`: un `*.routes.js` que
valida con Zod y responde HTTP, y un `*.service.js` con la lógica, que no recibe
`req` ni `res`. Las rutas privadas se encadenan con
`authGuard` → `rolGuard("tipo")` → handler.

**Frontend:** archivos nuevos en `.jsx`. `"use client"` solo en el componente
que tiene estado (el formulario); las páginas quedan como Server Components.
Nombres en castellano (`etiqueta`, `cargando`, `manejarEnvio`), inglés solo para
la API de React/Next. Todo lo que habla con la API vive en `src/lib/` y corre en
el servidor.

**Los `.env` no se suben, las plantillas sí.** Si agregás una variable a tu
`.env` o `.env.local`, agregala también al `.env.example` correspondiente.

**Toda salida de IA necesita revisión humana.** Es requisito del enunciado.
Las actividades generadas se marcan con `actividades.generado_por_ia`; el estado
de revisión se agrega al esquema cuando se encare la fase de IA.

**Un solo repositorio, el de la raíz.** No correr `git init` dentro de `backend/`
ni de `frontend/`: un repo anidado hace que `git add` no tome nada de adentro.

---

## Estado actual

- [x] Esquema v2 creado y verificado (devolución del 25/09/2026)
- [x] Backend levantando, conectado a la base vía Prisma
- [x] Frontend scaffoldeado (Next 16 + Tailwind 4)
- [x] Autenticación en la API (login, usuario actual, guards por rol)
- [x] Login en el frontend (Server Actions + cookie httpOnly + proxy)
- [x] Paneles vacíos por tipo de cuenta, protegidos
- [x] App móvil (Expo SDK 57) con login de punta a punta contra la API real
- [x] Layout raíz (`lang="es"`, título) y landing pública
- [x] Alta de instituciones (superadmin)
- [x] Aulas, materias, horarios e invitaciones de docentes (institución)
- [x] `POST /auth/cambiar-password` y contraseña temporal
- [x] Planificación de clases: planificación anual (criterios de acreditación), temas con duración en clases, exámenes y TP con adjuntos; alta, edición y baja (web)
- [x] Planilla de alumnos: alta/baja, asistencia, notas y anotaciones (web)
- [x] Avisos y mural del curso, para institución y docente (web)
- [x] Ausencias del docente con seguimiento de contenidos (web, migración 004)
- [ ] Panel docente en la app móvil (horarios, datos, planificador, planillas)
- [x] Calendario docente (FullCalendar): clases, actividades, licencias y eventos personales sobre la tabla `eventos`
- [x] Mural público del curso, sin registrarse: búsqueda, avisos, licencias resueltas, cronograma y QR (migración 006)
- [x] Licencias docentes (migración 010): el docente solicita, la institución asigna suplente o suspende por curso y justifica; aviso automático "Clase suspendida" a las 7:00 si no se resolvió; el suplente accede al aula mientras dura la licencia
- [x] Notificaciones con anticipación configurable, en la plataforma y por email (migración 006)
- [x] Variar exámenes y TP con IA (Gemini) con revisión humana: nada se guarda sin aprobación
- [ ] Generar documentación en PDF (entrega 100%)
- [ ] Página informativa del sistema (entrega 100%)
- [ ] Foro

> La app móvil quedó **adaptada al mismo contrato que la web**: consume
> `POST /auth/login` y `GET /auth/yo`, guarda el único JWT que emite la API en el
> keychain con `expo-secure-store`, y normaliza `perfil.nombre` y `tipo`
> (`profesor|institucion|superadmin`) antes de pasárselo a las pantallas. Se
> descartó extender la API con refresh token: el modelo de la v2 es de un solo
> token pensado para cookie `httpOnly`, y cuando vence la sesión termina.
