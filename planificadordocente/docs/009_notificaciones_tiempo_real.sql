-- =============================================================================
-- MIGRACIÓN 009 — Notificaciones en tiempo real y por mail (docentes e instituciones)
-- -----------------------------------------------------------------------------
-- Diseño: docs/superpowers/specs/2026-11-17-notificaciones-design.md
--
-- 1) notificaciones.tipo suma los avisos nuevos entre docentes e instituciones:
--      solicitud     → un docente pidió entrar a una materia / la institución respondió
--      invitacion    → la institución invitó a un docente / el docente respondió
--      ausencia      → un docente registró (o recuperó) una ausencia
--      evaluacion    → examen o TP creado, movido de fecha o borrado
--      planificacion → un docente guardó la planificación de una materia
--      tema          → tema de clase nuevo o movido de fecha
--      mural         → un docente publicó un aviso en el mural
--    Un ENUM se amplía listando TODOS sus valores (los de antes quedan igual).
--
-- 2) notificaciones.importancia:
--      'alta'   → campanita al instante + mail en el momento
--      'normal' → campanita al instante + resumen diario por mail (18 h)
--
-- 3) notificaciones.enlace: la página del frontend a la que lleva el aviso
--    (por ejemplo /institucion/solicitudes). Los avisos nuevos NO usan
--    actividad_id: la FK borra en cascada y el aviso de "examen borrado"
--    desaparecería junto con el examen.
--
-- 4) preferencias_notificacion.notif_email pasa a venir ACTIVADO: el aviso
--    llega a la casilla de la cuenta salvo que la persona lo apague. Las filas
--    que ya existían se activan UNA sola vez (solo mientras el default de la
--    columna todavía sea FALSE, o sea la primera vez que se corre esto).
--
-- Es idempotente: se puede correr dos veces sin romper nada.
-- Después de correrla, en backend/:  npx prisma generate
-- (schema.prisma ya viene actualizado; `npx prisma db pull` genera lo mismo).
-- =============================================================================

ALTER TABLE notificaciones
  MODIFY tipo ENUM('aviso','foro','examen','cambio_tema','sistema','recordatorio',
                   'solicitud','invitacion','ausencia','evaluacion','planificacion','tema','mural') NOT NULL,
  ADD COLUMN IF NOT EXISTS importancia ENUM('alta','normal') NOT NULL DEFAULT 'normal' AFTER tipo,
  ADD COLUMN IF NOT EXISTS enlace VARCHAR(255) NULL AFTER mensaje;

-- Solo la primera vez (mientras el default sea FALSE): activar el mail a todos.
UPDATE preferencias_notificacion
SET notif_email = TRUE
WHERE (
  SELECT COLUMN_DEFAULT FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'preferencias_notificacion'
    AND COLUMN_NAME = 'notif_email'
) IN ('0', 'FALSE', 'false');

ALTER TABLE preferencias_notificacion
  MODIFY notif_email BOOLEAN NOT NULL DEFAULT TRUE;
