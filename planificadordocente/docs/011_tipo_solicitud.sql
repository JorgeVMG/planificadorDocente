-- =============================================================================
-- MIGRACIÓN 011 — Postulaciones como TITULAR o como SUPLENTE
-- -----------------------------------------------------------------------------
-- Diseño: docs/superpowers/specs/2026-11-24-mis-aulas-postulaciones-design.md
--
-- Hasta ahora una fila de solicitudes_cursada era siempre "quiero ser el
-- titular de esta materia". Desde "Mis aulas → Explorar" el docente también
-- puede OFRECERSE COMO SUPLENTE de una materia que ya tiene titular (para
-- cuando falte o se tome una licencia larga):
--
--   tipo = 'titular'   → pide dar la materia. Si la materia todavía tiene
--                        docente, el pedido queda "a futuro" (en espera): la
--                        institución recién lo puede aceptar cuando la materia
--                        quede libre.
--   tipo = 'suplente'  → se ofrece como suplente. Si la institución acepta,
--                        queda vinculado a la institución y, si la materia no
--                        tenía, pasa a ser su suplente fijo
--                        (cursadas.profesor_suplente_id).
--
-- DEFAULT 'titular': las filas que ya existen eran todas pedidos o
-- invitaciones para ser titular, así que quedan bien sin tocarlas.
--
-- El UNIQUE pasa de (cursada_id, profesor_id) a (cursada_id, profesor_id, tipo):
-- el mismo docente puede pedir la misma materia como titular Y como suplente.
-- Orden importante: primero se crea el índice nuevo y DESPUÉS se borra el
-- viejo. La FK fk_sol_cursada necesita un índice que empiece por cursada_id;
-- si se borrara uq_solicitud primero, MariaDB rechaza el cambio (errno 150).
--
-- Es idempotente (IF NOT EXISTS / IF EXISTS): se puede correr dos veces.
-- Después de correrla, en backend/:  npx prisma generate
-- (schema.prisma ya viene actualizado; `npx prisma db pull` genera lo mismo).
-- =============================================================================

USE agenda_docente;

ALTER TABLE solicitudes_cursada
  ADD COLUMN IF NOT EXISTS tipo ENUM('titular','suplente') NOT NULL DEFAULT 'titular' AFTER origen;

ALTER TABLE solicitudes_cursada
  ADD UNIQUE INDEX IF NOT EXISTS uq_solicitud_tipo (cursada_id, profesor_id, tipo);

ALTER TABLE solicitudes_cursada
  DROP INDEX IF EXISTS uq_solicitud;
