# App móvil — Mi Agenda

Cliente React Native (Expo SDK 58) del Planificador Docente. Es el **cuarto
cliente** de la misma API REST que usan el sitio público y los tres paneles web:
no tiene base de datos propia ni reglas de negocio, solo consume `/api/v1`.

El contrato de autenticación **ya está cerrado y verificado contra el backend
real** (commit `2af3a84`): la app habla el mismo `/auth/login` y `/auth/yo` que la
web, sin endpoints propios. Lo que falta es el panel del docente, no la conexión.

## Estado

Está implementado el **login de punta a punta** y una primera parte del panel docente:

- pantalla de ingreso con validación local y teclado correcto
- el JWT en SecureStore (Keychain/Keystore) en iOS/Android y en `localStorage`
  cuando se ejecuta en el navegador
- revalidación con `GET /auth/yo` al abrir la app y al volver del segundo plano
- guardas de ruta por estado de sesión
- pantalla inicial del docente con sus materias asignadas
- calendario semanal interactivo con selector de día, resumen de horas y aviso
  de superposiciones
- navegación entre "Mis cursos" y "Horarios"
- sistema de diseño con tokens, e íconos de app generados desde la geometría de
  la marca (ver "Diseño visual")

Todavía no existen: búsqueda de nuevas aulas, perfil docente, detalle de
cursadas, actividades, adjuntos, planilla de alumnos, asistencia, calificaciones
y modo offline.

En Expo Web el JWT se guarda en `localStorage`, que no ofrece la protección del
Keychain/Keystore y queda accesible al JavaScript de la página. Para publicar
una versión web con requisitos de seguridad más estrictos, conviene usar una
sesión con cookie `httpOnly` desde un backend web.

## Requisitos

- **Node.js 22.13 o superior**, requisito de Expo SDK 58.
- Para el modo real: la API corriendo en el puerto 4000 **con la base de datos
  conectada**. Sin eso `/auth/login` responde 500.

## Puesta en marcha

### Contra el backend real (lo normal)

El backend ya tiene autenticación desde el commit `2af3a84`. Levantarlo:

```bash
# en backend/
XAMPP prendido (MariaDB + Apache)
npx prisma generate
node script/crear-superadmin.js     # imprime el email y la contraseña
npm start                           # http://localhost:4000/api/v1
```

```bash
# en mobile/
npm ci
copy .env.example .env              # ya viene apuntando al 4000
npm start
```

Entrá con las credenciales que imprimió `crear-superadmin.js`.

Si `/auth/login` devuelve **500**, casi siempre es que Prisma no llegó a la base.
Conviene descartar eso antes de culpar a la app: `http://localhost:4000/api/v1/salud/db`
dice si la conexión anda, y devuelve 500 si no.

### Notificaciones push en iOS y Android

La app registra el token push de cada teléfono con la sesión del usuario. Cuando
el backend guarda una notificación, la envía a esos dispositivos; tocar el aviso
abre la cursada relacionada. La preferencia de categorías sigue administrándose
desde la web y el permiso de mostrar avisos se controla desde el sistema del
teléfono.

Para habilitar la entrega real:

1. Vinculá la app con un proyecto Expo: `npx eas-cli@latest init`. Copiá el
   `projectId` que genera a `EXPO_PUBLIC_EAS_PROJECT_ID` en `mobile/.env` o
   configurá esa variable en EAS.
2. En EAS, configurá las credenciales de notificaciones de Android (FCM v1) y
   Apple (APNs) para las plataformas que vayas a usar.
3. Generá e instalá un development build, por ejemplo:
   `npx eas-cli@latest build --profile development --platform android`.
   Repetí con `--platform ios` para probar en iPhone.
4. Abrí esa build en un teléfono y aceptá el permiso de notificaciones.

Push remoto no funciona en Expo Go; hace falta instalar una build nativa con el
plugin y `expo-dev-client` incluidos. El código mantiene la bandeja de avisos en
la API existente y no requiere una tabla nueva.

### Ver la app sin la base de datos (modo mock)

Para trabajar de la UI sin depender de MariaDB, hay un servidor de prueba que
habla **el mismo contrato que la v2 real**:

```bash
cd mobile
npm ci
# en el .env: EXPO_PUBLIC_API_URL="http://localhost:4001/api/v1"
npm run mock                        # terminal 1 → http://localhost:4001/api/v1
npm start                           # terminal 2 → la app
```

| Correo | Contraseña | Para ver |
|---|---|---|
| `docente@escuela.edu.ar` | `1234` | El login normal, hasta `/docente` |
| `recien@escuela.edu.ar` | `temporal` | El caso de `debe_cambiar_password`, que bloquea el acceso |
| `institucion@escuela.edu.ar` | `1234` | Que `tipo: institucion` se refleja distinto en la pantalla |
| `superadmin@agenda.edu.ar` | `1234` | Que `tipo: superadmin` se refleja distinto en la pantalla |

El token del mock dura **30 segundos**, a propósito, para poder ver el
comportamiento que ahora importa: como **no hay refresh token**, al vencer la
próxima revalidación devuelve 401 y la app cae al login. Para ver el caso normal
(8 horas, lo que dura `JWT_EXPIRA` en el backend real): `TOKEN_MS=28800000 npm run mock`.

El mock vive en el 4001 y no en el 4000 a propósito: el 4000 lo ocupa el backend
real, y si el mock lo tomara no se podría levantar ninguno de los dos.

> `mock-server.mjs` no es parte de la app: no se importa desde `src/` y se borra
> cuando el backend ande contra una base real.

### A qué API apuntás

Esto es lo primero que falla si no se configura bien:

| Dónde corrés la app | Host |
|---|---|
| iOS simulator | `localhost` |
| Android emulador | `10.0.2.2` (su `localhost` es el emulador, no tu PC) |
| Celu físico | `<IP-de-tu-PC>` en la red wifi |

En el celu físico hace falta la IP de la red wifi, y que el puerto no esté
bloqueado por el firewall de Windows.

## Cómo está armado

```
mobile/
├── app.json                     # nombre, esquema de URLs, plugins
├── eslint.config.js
└── src/
    ├── app/                     # RUTAS Expo Router (pantallas delgadas)
    │   ├── _layout.js           # proveedores + guardas de ruta
    │   ├── index.js             # pantalla de arranque
    │   ├── login.js             # ruta que delega al módulo auth
    │   ├── cambiar-password.js  # ruta que delega al módulo auth
    │   └── (docente)/           # navegación autenticada del docente
    │       ├── _layout.js       # Stack del grupo docente
    │       └── docente/index.js # ruta /docente
    ├── modules/                 # módulos por dominio (como backend)
    │   ├── auth/                # sesión, contexto y pantallas de autenticación
    │   └── docente/             # pantallas y lógica del panel docente
    ├── components/              # componentes visuales compartidos
    └── lib/                     # infraestructura: API, tema, horarios, marca
tools/
└── generar-iconos.mjs           # genera los PNG de marca
```

Expo Router usa el sistema de archivos: cada archivo de ruta en `src/app/`
representa una pantalla y `_layout.js` define el navigator. La lógica de cada
dominio vive en `src/modules/`; el código compartido (API, tema y componentes)
vive en `src/lib/` y `src/components/`.

## Diseño visual

### El sistema de diseño

Todo valor visual sale de `src/lib/tema.js`. Ninguna pantalla escribe un color o
un tamaño en línea: en cuanto hay dos pantallas hay dos versiones del mismo azul
y a las dos semanas la app se ve distinta en cada lado. Cambiar la marca se hace
ahí.

El archivo va en tres capas: rampas (la paleta cruda, que no se usa
directamente), tokens (nombres con intención, que es lo que consumen los
componentes) y escalas (espacio, radio, tipografía, elevación).

### La marca

La geometría del logo está en `src/lib/marca.mjs`, **una sola vez**, en forma de
rectángulos y líneas sobre una grilla de 96×96. La consumen dos renderizadores:

- `src/components/Logo.js` → SVG en pantalla, con `react-native-svg`, escala a
  cualquier tamaño y se ve igual en iOS, Android y web.
- `tools/generar-iconos.mjs` → los PNG de 1024px de la app.

La alternativa —dibujar el logo con `<Path>` en un solo lugar y exportar los PNG a
mano— es la que hace que el ícono de la app y el logo de la pantalla terminen
distintos, sin que nada avise.

```bash
node tools/generar-iconos.mjs
```

Genera el ícono principal, las tres capas del ícono adaptativo de Android
(fondo, primer plano y monocromo), el ícono del splash y el favicon. Es
idempotente. Si se cambia la marca, se corre esto y se commitean los PNG: son
derivados, no archivos editables a mano.

El generador no usa `sharp` ni `canvas`. Dibuja con funciones de distancia con
signo y codifica el PNG con el `zlib` de Node, porque agregar una dependencia
nativa de compilación para pintar cinco rectángulos no se justifica en un
proyecto que se entrega desde una PC de la facultad.

### Los íconos de la interfaz

`src/components/Icono.js`, ocho íconos dibujados con SVG. No se usa una fuente
de íconos (Ionicons, MaterialIcons) porque son varios cientos de KB en el bundle
para usar ocho íconos, y traen estilos propios que después hay que overridear.

Todos son decorativos (`accessible={false}`): el lector de pantalla salta al
texto de al lado. Si alguno llegara a ser la única información, hay que darle
etiqueta.

### Accesibilidad

- Las etiquetas de los campos van siempre arriba, no como placeholder flotante:
  un placeholder que desaparece deja a quien usa lector de pantalla sin saber
  qué está completando.
- El error se anuncia con `accessibilityLiveRegion` en Android y
  `accessibilityRole="alert"` en iOS, y va junto al campo al que corresponde, no
  suelto más abajo.
- Los botones declaran `disabled` y `busy` en `accessibilityState`.
- La barra de estado cambia de color según la pantalla, porque el login y el
  arranque tienen un bloque de marca azul arriba.

Lo que **no** está hecho y queda pendiente: escalado de tipografía (Dynamic Type)
y `reduce-motion`. El layout usa unidades absolutas, así que con la fuente del
sistema muy grande los textos se cortan.

## Decisiones que conviene no volver a tomar

**Un solo token, guardado según la plataforma.** La API v2 no tiene refresh
token: emite un JWT que dura `JWT_EXPIRA` (8 horas por defecto) y lo piensa para
vivir en la cookie `httpOnly` del cliente web. La app nativa lo guarda en
`expo-secure-store`, que usa el Keystore de Android y el keychain de iOS. Expo
Web lo guarda en `localStorage`, que no cifra ni protege el token frente al
JavaScript de la página. Para producción web, una sesión con cookie `httpOnly`
sería la opción más segura. En memoria solo vive una copia caché.

**Vencer el token no es un evento, es un 401.** Sin refresh no hay forma de
renovar, así que no tiene sentido interceptar el vencimiento ni correr timers
para avisarle al usuario. Cuando el JWT expira, la próxima llamada a la API
devuelve 401, `apiRequest` limpia la sesión y el guard de `_layout.js` devuelve
al docente al login. Menos código y un solo camino para un solo problema.

**Revalidar con `GET /auth/yo` al abrir y al volver del fondo.** Igual que la
web. Al abrir, para saber si el token guardado todavía sirve. Al volver del
segundo plano, porque Android mata el proceso en background sin avisar y la
sesión pudo darse de baja mientras tanto.

**La revalidación del fondo no muestra spinner.** Poner la pantalla en
`REVIVANDO` por leer una notificación haría parpadear la lista de alumnos sin
motivo. El estado solo cambia si la API dice que la sesión ya no existe.

**Un error de red no cierra la sesión.** Si la API está caída al abrir la app, el
token puede seguir siendo válido y echarse al docente por eso no corresponde. Se
degrada al login y el próximo foreground reintenta. Lo contrario —tratar todo
error como sesión muerta— hace que un día de internet malo eche a todos.

**El login no navega.** Cuando la sesión cambia de estado, el guard de
`_layout.js` redirige. Si la pantalla de login hiciera el `router.replace` ella
misma, habría dos lugares que deciden a dónde va el usuario y se desincronizan.

**Los errores HTTP y los de red son clases distintas.** `fetch` no lanza error
con un 401: solo falla si no hubo respuesta. Mezclarlos obliga a las pantallas a
mirar `error.status`, así que hay `ErrorDeApi` y `ErrorDeRed`.

**Un 401 no reintenta.** No hay token con el cual reintentar, y aunque lo hubiera,
un backend caído devolvería 401 en bucle. Se limpia la sesión y se corta.

**La API cruda no llega a las pantallas.** El backend manda
`{ id, email, tipo, perfil }`, con el nombre adentro de `perfil` y el perfil
distinto según el tipo. `normalizarUsuario` en `lib/api.js` lo aplana a
`{ id, email, nombre, tipo, etiquetaTipo, debeCambiarPassword }`. Las pantallas
consumen la forma plana y no saben que existe `perfil`: cuando la API sume un
campo, se toca el normalizador y no las cinco pantallas.

**`debe_cambiar_password` bloquea el acceso.** Un docente que entra por
invitación va primero a cambiar su clave, sin excepción. El estado
`DEBE_CAMBIAR_PASSWORD` y la pantalla que lo atiende ya están armados. **Ojo:
la v2 todavía no manda ese campo**, así que la pantalla es inalcanzable contra el
backend real; el mock sí lo manda, a propósito, para poder desarrollarla.

## Qué falta

- La pantalla real de cambio de contraseña, y su endpoint. El backend no tiene
  `POST /auth/cambiar-password` ni manda `debe_cambiar_password`.
- Que la v2 exponga `debe_cambiar_password` en el usuario.
- El resto del panel docente.

## Detalle de infraestructura

En SDK 58, `expo-modules-core` acepta `react-native-worklets` desde `0.13.0`,
compatible con la versión que usa `react-native-reanimated`. Ya no hace falta
el override que existía para resolver el conflicto de peer dependencies de SDK 57.
