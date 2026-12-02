-- =============================================================================
-- MIGRACIÓN 006 — Mural público y notificaciones personalizables (entrega 75%)
-- -----------------------------------------------------------------------------
-- 1) MURAL PÚBLICO ("búsqueda de mural público" / "acceder a mural del curso")
--    Cada curso (aulas) tiene un codigo_publico: es lo que va en el link y en
--    el QR del mural (/murales/<codigo>). La columna ya existía en el esquema
--    v2 pero nadie la llenaba. Acá se le genera uno a cada curso que no lo
--    tenga; los cursos nuevos ya lo reciben al crearse (institucion.service.js).
--    10 caracteres hexadecimales al azar: no se pueden adivinar recorriendo ids.
--
-- 2) NOTIFICACIONES ("personalizar notificaciones")
--    preferencias_notificacion.anticipacion_dias → con cuántos días de
--      anticipación se le avisa al docente lo que tiene que preparar.
--    preferencias_notificacion.notif_email → si además del aviso en la
--      plataforma quiere recibirlo por correo.
--    notificaciones.tipo 'recordatorio' → el aviso de "tenés que preparar X para
--      el día Y". Los tipos que ya había (aviso, foro, examen, cambio_tema,
--      sistema) quedan igual; un ENUM se amplía listando TODOS sus valores.
--    uq_notif_actividad → un solo recordatorio por usuario, actividad y tipo:
--      el proceso que genera los avisos puede correr muchas veces sin duplicar.
--      (Las notificaciones de avisos tienen actividad_id NULL: en un índice
--      único los NULL no chocan entre sí, así que no se ven afectadas.)
--
-- Es idempotente: se puede correr dos veces sin romper nada.
-- Después de correrla, en backend/:  npx prisma generate
-- (schema.prisma ya viene actualizado; `npx prisma db pull` genera lo mismo).
-- =============================================================================

UPDATE aulas
SET codigo_publico = LOWER(LEFT(SHA2(CONCAT(id, '-', UUID(), '-', RAND()), 256), 10))
WHERE codigo_publico IS NULL;

ALTER TABLE preferencias_notificacion
  ADD COLUMN IF NOT EXISTS anticipacion_dias TINYINT UNSIGNED NOT NULL DEFAULT 2 AFTER usuario_id,
  ADD COLUMN IF NOT EXISTS notif_email BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE notificaciones
  MODIFY tipo ENUM('aviso','foro','examen','cambio_tema','sistema','recordatorio') NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_notif_actividad ON notificaciones (usuario_id, actividad_id, tipo);
