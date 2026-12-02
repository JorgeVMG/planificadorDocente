-- =============================================================================
-- MIGRACIÓN 003 — Quién inició cada solicitud (origen)
-- -----------------------------------------------------------------------------
-- Hasta ahora una fila de solicitudes_cursada era siempre un DOCENTE pidiendo
-- una materia, y respondía la institución. Ahora también puede ser la
-- INSTITUCIÓN invitando a un docente, y responde el docente:
--
--   origen = 'docente'      → el docente se postuló (por link o "Nueva aula").
--                             Acepta o rechaza la institución.
--   origen = 'institucion'  → la institución lo invitó desde Cursos.
--                             Acepta o rechaza el docente.
--
-- DEFAULT 'docente': las filas que ya existen fueron todas pedidos de docentes,
-- así que quedan bien sin tocarlas.
--
-- Es idempotente (IF NOT EXISTS): se puede correr dos veces sin romper nada.
-- Después de correrla:  npx prisma generate
-- (schema.prisma ya viene actualizado; si preferís, `npx prisma db pull`
--  genera exactamente lo mismo).
-- =============================================================================

ALTER TABLE solicitudes_cursada
  ADD COLUMN IF NOT EXISTS origen ENUM('docente','institucion') NOT NULL DEFAULT 'docente' AFTER profesor_id;
