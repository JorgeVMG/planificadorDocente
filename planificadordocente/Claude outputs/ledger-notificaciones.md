# SDD ledger — plan: docs/superpowers/plans/2026-11-17-notificaciones.md
Pre-flight: T2 produce notificar/canal/destinatarios/reglas → T3,T4,T5,T6 consumen; T7 produce useNotificacionesEnVivo → T8. Sin conflictos.
Ruling: sin worktree ni commits — Kotty commitea él mismo (memoria del proyecto) y git no puede borrar locks en la carpeta montada — si fuera un error, sólo cambia quién commitea.
Ruling: tests de DB (notificar con prisma) y verificaciones con Mailpit/navegador las corre Kotty en Windows; en la VM sólo corren tests puros — si fallan allá se corrige después.
Task 1: complete (sin commit; Kotty corre 009 + prisma generate). Ruling: schema.prisma editado a mano como en la 006 — db pull debe dar lo mismo — si difiere, gana db pull.
Task 2: complete (sin commit; node --test → 6 pass, 3 skip [DB, los corre Kotty]). Ruling: tests de DB en archivo aparte que se saltea sin base — en la VM el Prisma es de Windows — si Kotty no los corre, notificar() queda sin prueba real. Ruling: notificar crea fila por fila (no createMany) para conocer ids.
Task 3: complete (sin commit; node --check + import del router OK; verificación curl la hace Kotty). Ruling: marcarLeida/leer-todas también anuncian en vivo para sincronizar otras pestañas — costo: una consulta más.
Task 4: complete (sin commit; node --test → 9 pass, 3 skip). Ruling: recordatorios por mail ahora también salen a quien no tiene fila de preferencias (default true) — si no se quería, solo afecta a docentes que nunca guardaron preferencias.
Task 5: complete (sin commit; node --check OK, verificación Mailpit la hace Kotty). Ruling: el aviso de ausencia no incluye motivo ni detalle (pueden ser personales) — si la escuela los quiere, se agregan al mensaje. Ruling: actividades del suplente también avisan (el aviso usa al usuario que actuó).
Task 6: complete (sin commit; node --check + import app OK).
Task 7: complete (sin commit; verificación DevTools la hace Kotty). Ruling: useNoLeidas.js queda sin uso (la carpeta no permite borrar) — Kotty lo borra con git rm.
Task 8: código escrito
Task 8: complete (eslint exit 0). Task 9: complete (eslint exit 0; next build lo corre Kotty). Task 10: verificación integral pendiente de Kotty.
Final: fixed resumen varias veces por noche — tocaResumen RED→GREEN, suite node --test
Final: fixed SSE muerto tras reinicio del backend — route devuelve retry:10000 en vez de 204 + onerror reabre; sin test (el frontend no tiene runner) — Ruling: verificación manual de Kotty.
Final: fixed límite de 6 conexiones con varias pestañas — una sola conexión por navegador con navigator.locks + BroadcastChannel; verificación manual.
Final: fixed anuncio a lectores de pantalla — región aria-live siempre montada en MenuLateral; verificación manual.
Final: Ruling: #9 del revisor (campos de cursadaDelDocente/obtenerActividad/porInstitucion) — verificado leyendo el código: existen institucionId/materia/aula, cursadaId/actividadReferenciaId, Object.groupBy da objeto — sin cambio.
Final: minor (deferred): conteo/route devuelve 0 con la API caída.
Final: minor (deferred): /stream sin flushHeaders — si falla el conteo inicial, los headers esperan al ping (25 s).
Final: minor (deferred): el mail inmediato en texto plano no repite el título.
Final: minor (deferred): marcarLeida desde la campanita sin .catch y revalida todo el layout (navegación algo lenta).
Final: minor (deferred): notificar() hace ~2N consultas por evento de calendario con N docentes.
Final: minor (deferred): useNoLeidas.js sin uso.
