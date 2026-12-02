-- =============================================================================
-- MIGRACIÓN 002 — Contraseña temporal (debe_cambiar_password)
-- -----------------------------------------------------------------------------
-- Cuando el superadmin da de alta una institución, ÉL elige la contraseña y se
-- la pasa a la escuela. Esa clave la conocen dos personas: tiene que cambiarse
-- en el primer ingreso. Esta columna marca las cuentas que todavía usan una
-- contraseña que no eligieron ellas.
--
-- Es idempotente (IF NOT EXISTS): se puede correr dos veces sin romper nada.
-- Después de correrla:  npx prisma db pull  →  npx prisma generate
-- =============================================================================

ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS debe_cambiar_password TINYINT(1) NOT NULL DEFAULT 0 AFTER activo;