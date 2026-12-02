# Notificaciones en tiempo real y por mail — diseño

Fecha: 17-nov-2026 · Estado: borrador para aprobar

## 1. Para qué

La institución tiene que estar al tanto de lo importante que hacen y programan sus docentes, y el docente de lo que le responde o le pide su institución. Cada aviso aparece **al instante** en una campanita visible en todas las páginas de los paneles. Además llega **por mail** a la casilla de la cuenta: al momento si es importante, o en un resumen diario si es menor.

## 2. Objetivos, no-objetivos y lo que lo haría fracasar

**Objetivos**
- Campanita con contador en todas las páginas de los paneles de docente e institución, en celular y en computadora.
- El contador y la lista se actualizan sin recargar la página en cuanto se crea una notificación.
- La institución pasa a tener notificaciones (hoy no tiene ninguna) y su propia página para verlas.
- Mail inmediato para lo importante y resumen diario para lo menor.

**No-objetivos**
- Notificaciones push en la app móvil. La app sigue consultando el contador como hasta ahora.
- Elegir notificación por notificación qué tipo se recibe. Solo existe el interruptor general del mail; para el docente se mantienen también sus preferencias actuales de recordatorios.
- Notificaciones para el superadmin.

**Lo que lo haría fracasar aunque funcione**
- Llenar la casilla de mails: por eso asistencia, notas y otras acciones del día a día no avisan.
- Avisarle a la escuela de algo privado del docente, como las observaciones o las fichas de acompañamiento.
- Avisarle a alguien de algo que hizo él mismo.

## 3. Qué avisa, a quién y cómo

| Qué pasa | Quién recibe | Importancia |
|---|---|---|
| El docente pide entrar a una materia (por link o desde el buscador) | Institución | Alta |
| El docente acepta o rechaza una invitación | Institución | Alta |
| El docente registra una ausencia | Institución | Alta |
| El docente crea un examen o TP, le cambia la fecha o lo borra | Institución | Alta |
| El docente guarda la planificación de una materia | Institución | Alta |
| El docente crea un tema de clase o le cambia la fecha | Institución | Normal |
| El docente publica un aviso en el mural | Institución | Normal |
| El docente marca una ausencia como recuperada | Institución | Normal |
| La institución acepta o rechaza una solicitud del docente | Docente | Alta |
| La institución invita al docente a una materia | Docente | Alta |
| Evento nuevo o modificado en el calendario institucional (ya existe, sin mail) | Docentes | Alta |
| Recordatorio de algo para preparar (ya existe) | Docente | Mantiene su flujo de mail actual |

**No avisan:** asistencia, notas, alumnos agregados o quitados, adjuntos, variantes de IA, cambios de perfil, observaciones y fichas de acompañamiento.

- **Alta:** aparece en la campanita al instante y se manda por mail en el momento, si la persona tiene el mail activado.
- **Normal:** aparece en la campanita al instante y se incluye en el resumen diario por mail.

## 4. Formas de construirlo que se evaluaron

1. **Conexión abierta con el servidor (SSE)**: es la **elegida**. El navegador queda escuchando y el backend empuja cada aviso en el momento. No suma librerías. Si la conexión se cae, el navegador se reconecta solo, y se conserva la consulta cada 2 minutos como respaldo.
2. **Consultar cada 15–20 s.** Tiene hasta 20 s de demora y hace muchas consultas que vuelven vacías.
3. **WebSockets (socket.io).** Suma una librería en las dos puntas y una autenticación aparte, para algo que solo va del servidor al navegador.

## 5. Diseño

### 5.1 Base de datos: migración `docs/009_notificaciones_tiempo_real.sql`
Sigue el flujo de siempre: se edita el `.sql`, se ejecuta y se corre `npx prisma db pull`.
- `notificaciones.tipo` suma los valores `solicitud`, `invitacion`, `ausencia`, `evaluacion`, `planificacion`, `tema` y `mural`. Hay que confirmar con un grep que ninguna otra tabla use ese mismo ENUM inline.
- Columna nueva `notificaciones.importancia ENUM('alta','normal') NOT NULL DEFAULT 'normal'`.
- Columna nueva `notificaciones.enlace VARCHAR(255) NULL`: la ruta del frontend a la que lleva el aviso, por ejemplo `/institucion/solicitudes`.
- `preferencias_notificacion.notif_email` pasa a `DEFAULT TRUE`, y un `UPDATE` activa el mail en las filas que ya existen *(decisión mía: hoy venía apagado de fábrica y casi nadie lo eligió a propósito)*. `PREFERENCIAS_POR_DEFECTO.notif_email` pasa a `true`.
- La institución usa la misma tabla `preferencias_notificacion`, con el `usuario_id` de su cuenta.

**Trampa a evitar:** los avisos de §3 **no** llevan `actividad_id`, porque la FK borra en cascada. Al borrar un examen se borraría también el aviso de que fue borrado, y el índice único `uq_notif_actividad` impediría avisar dos cambios de la misma actividad. La referencia se guarda en `enlace` y en el texto del aviso. `actividad_id` queda solo para los recordatorios, como está hoy.

### 5.2 Backend: módulo nuevo `backend/src/modules/notificaciones/`
- **`notificar.js`**: `notificar({ usuarios, tipo, importancia, titulo, mensaje, enlace })` es la única puerta para crear avisos.
  1. Guarda las filas con `createMany`.
  2. Las anuncia en el canal en vivo.
  3. Si la importancia es alta, manda el mail de cada destinatario que tenga `notif_email`. Lo hace sin frenar la respuesta de la API y marca `enviado = true`.
  - Nunca tira: si falla, registra el error y la acción del usuario sigue su curso.
  - Saca de la lista al usuario que hizo la acción.
- **`canal.js`**: un `EventEmitter` en memoria, con un canal por `usuario_id`. Alcanza con un solo proceso de Express, que es el caso del TP.
- **`notificaciones.routes.js`**, montado en `/api/v1/notificaciones` con `authGuard` y roles `profesor` o `institucion`:
  - `GET /`, `GET /conteo`, `PATCH /:id/leida` y `POST /leer-todas`: las mismas funciones que hoy, generalizadas para cualquier usuario.
  - `GET /preferencias` y `PUT /preferencias`: la institución solo ve y cambia `email`; el docente, todo lo de hoy.
  - `GET /stream` (SSE):
    - cabeceras `text/event-stream`, `Cache-Control: no-cache` y `X-Accel-Buffering: no`;
    - al conectar, manda el conteo actual;
    - por cada aviso nuevo, `event: notificacion` con `{ noLeidas, titulo, enlace }`;
    - un comentario `: ping` cada 25 s para que la conexión no se corte;
    - al cerrarse la conexión, se da de baja del canal.
- Las rutas de `/api/v1/docente/notificaciones` **se mantienen** como alias para la app móvil.
- **Resumen diario** (`resumen.service.js`): se suma a la pasada horaria de `server.js`. Desde las **18:00 de Argentina** *(decisión mía)* junta, por usuario con mail activado, los avisos `importancia = 'normal'` con `enviado = false` de las últimas 48 h, y manda **un** mail con todos. Después los marca enviados. Si el servidor se reinicia, no repite nada, porque lo controla el campo `enviado`.
- **Recordatorios:** siguen con su mail agrupado de siempre y no entran en el resumen. Al crearse también se anuncian en el canal en vivo.
- Los **mails** reusan `utils/correo.js`: asunto claro, texto y HTML con `escaparHtml` y el link armado con `FRONTEND_URL + enlace`.

### 5.3 Dónde se dispara cada aviso
- **Destinatario institución:** el `usuario_id` de la institución de la cursada, siguiendo cursada → aula → institución → `usuario_id`.
- **Destinatario docente:** el `usuario_id` del profesor.

Por servicio:
- `docente.service.js`: `solicitarCursada`, `solicitarCursadaPorId`, `aceptarPropuesta` y `rechazarPropuesta`.
- `ausencias.service.js`: `registrarAusencia`, y `marcarRecuperada` solo cuando pasa a `true`.
- `actividades.service.js`:
  - `crearActividad`: alta si es examen o TP, normal si es tema.
  - `actualizarActividad`: avisa **solo si cambió la fecha**.
  - `eliminarActividad`: alta si era examen o TP. Los datos del aviso se leen antes de borrar.
- `planificacion.service.js`: `guardarPlanificacion`. Para no repetir, **no** crea un aviso nuevo si ya hay uno sin leer de la misma materia en las últimas 24 h.
- `avisos.service.js`: `crearAviso`, solo cuando lo publica un docente.
- `institucion/solicitudes.service.js`: `aceptarSolicitud` y `rechazarSolicitud`.
- `institucion/invitaciones.service.js`: `invitarDocente`.
- `institucion/calendario.service.js`: `avisarADocentes` pasa a usar `notificar()` con importancia alta.

### 5.4 Frontend
- **Route handler `app/api/notificaciones/stream/route.js`**:
  - lee la cookie y abre `GET /notificaciones/stream` del backend con el token;
  - devuelve el cuerpo tal cual como `text/event-stream`;
  - lleva `export const dynamic = "force-dynamic"`;
  - pasa `request.signal` al fetch, para cortar la conexión con el backend cuando se cierra la pestaña.
- `app/api/notificaciones/conteo/route.js` pasa a consultar `/notificaciones/conteo`, que sirve para los dos roles.
- **`useNotificacionesEnVivo`** reemplaza a `useNoLeidas`:
  - abre un `EventSource` a `/api/notificaciones/stream`;
  - actualiza el contador con cada evento;
  - mantiene la consulta cada 2 min como respaldo.
- **`Campanita.jsx`**:
  - en computadora, arriba del menú lateral junto a la marca; en celular, en la barra de arriba, donde ya está;
  - al tocarla se abre un desplegable con las últimas 8 notificaciones, con "Marcar todas como leídas" y "Ver todas";
  - cada notificación lleva a su `enlace` y se marca como leída.
- **Aviso emergente:** cuando llega una notificación en vivo aparece abajo a la derecha unos segundos, con el título, y anuncia el texto para lectores de pantalla (`aria-live="polite"`).
- **Páginas:**
  - nueva `/institucion/notificaciones`, con la lista y el interruptor de mail;
  - en `/docente/notificaciones` cada aviso usa su `enlace`.
- **Menú:** la institución suma "Notificaciones" en `cuenta`, con contador. `LayoutPanel` activa las notificaciones para `institucion` además de `profesor`.

## 6. Restricciones
- MariaDB: el ENUM va inline, la collation es `utf8mb4_unicode_ci`, todo instante se guarda en UTC y se muestra en hora argentina en el frontend.
- Nunca `prisma migrate dev`. No se instalan dependencias nuevas.
- Los comandos los corre Kotty en PowerShell. El código lo escribe Claude en el repo y Kotty revisa y hace los commits.
- Archivos nuevos del frontend con extensión `.jsx` y nombres en castellano.

## 7. Cómo se prueba
- Con Mailpit (`localhost:8025`):
  - un docente pide entrar a una materia y el mail le llega a la institución en el momento;
  - un tema nuevo **no** manda mail en el momento, pero aparece en el resumen de las 18:00.
- Con dos navegadores abiertos, uno como docente y otro como institución: la acción de uno aparece en la campanita del otro sin recargar.
- Con el mail apagado en preferencias: el aviso aparece en la campanita pero no se manda ningún correo.

## 8. Lo que queda a criterio de quien lo construye
- La redacción exacta de títulos y mails.
- Los estilos de la campanita, el desplegable y el aviso emergente, siguiendo los colores del panel: `tinta`, `hoja` y `amber-300`.
- Cómo ordenar internamente el módulo, mientras `notificar()` siga siendo la única puerta de entrada.
