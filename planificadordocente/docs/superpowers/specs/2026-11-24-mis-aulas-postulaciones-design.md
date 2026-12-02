# Mis aulas: explorar instituciones y postulaciones (titular, a futuro, suplente)

Fecha: 24-nov-2026 · Estado: implementado (pendiente de prueba en el equipo de desarrollo)

## Para qué

El docente tiene que poder, desde un solo lugar:

- ver sus aulas (como hasta ahora, con mejor aspecto);
- recorrer **todas** las instituciones de la plataforma, filtrarlas por nivel
  (primario, secundario, técnico, terciario, universitario) y ver dónde hay
  materias sin docente;
- postularse a una materia libre, **anotarse a futuro** en una que hoy tiene
  docente, u **ofrecerse como suplente** para cuando el titular falte o se tome
  una licencia larga.

## Decisiones

| Tema | Decisión |
|---|---|
| Estructura | `/docente/cursadas` con tres pestañas en `?vista=`: Mis aulas · Explorar instituciones · Mis postulaciones. Pestañas con el recurso de separador de agenda del menú lateral. |
| "Nueva aula" | Deja de ser una página: `/docente/nueva-aula` redirige a `?vista=explorar` (conserva `buscar` e `institucion` → `ver`). El ítem del menú sigue igual. |
| Filtros de Explorar | Texto (autocompletado), nivel (select) y "solo con materias sin docente" (casilla). Todo en la URL y resuelto por la API: `GET /docente/instituciones?buscar=&nivel=&libres=1`. |
| Base de datos | Migración `docs/011_tipo_solicitud.sql`: `solicitudes_cursada.tipo ENUM('titular','suplente') DEFAULT 'titular'`; UNIQUE pasa a `(cursada_id, profesor_id, tipo)`. |
| A futuro | Es un pedido `tipo = titular` sobre una materia con docente. La institución lo ve en "Anotados a futuro" y solo lo puede aceptar cuando la materia queda libre (la API lo bloquea). Cuando acepta a un titular, los demás pedidos de titular de esa materia se rechazan solos. |
| Suplente | Pedido `tipo = suplente`, solo en materias con titular (y no el propio). Aceptarlo vincula al docente con la institución (`institucion_profesor`) y, si la materia no tenía, lo deja como suplente fijo (`cursadas.profesor_suplente_id`). Al resolver una licencia, el buscador de suplentes muestra primero al fijo y después a los que se ofrecieron. |
| Notificaciones | Pedido de materia libre: importancia alta (mail inmediato). A futuro y suplente: normal (resumen diario). Respuestas de la institución al docente: alta. |
| Retirar | `DELETE /docente/solicitudes/:id` borra un pedido propio pendiente o rechazado (no toca invitaciones de la institución). |

## Situaciones (backend `docente/postulaciones.js`, con pruebas)

- Titular: `asignada`, `invitado`, `pendiente`, `rechazada`, `disponible`, `en_espera`, `ocupada`.
- Suplente: `no_aplica`, `fijo`, `aceptado`, `pendiente`, `rechazada`, `disponible`.

## Fuera de alcance

- Avisar a los suplentes ofrecidos cuando una institución carga una licencia sin resolver.
- Filtrar el autocompletado del buscador por nivel (los filtros sí se aplican al apretar "Buscar").
