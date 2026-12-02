-- =============================================================================
-- MIGRACIÓN 007 — Datos de la institución (Inicio del panel y "Mi cuenta")
-- -----------------------------------------------------------------------------
-- La tabla instituciones solo tenía nombre, CUE, dirección, teléfono, gestión
-- (tipo) y nivel. Se agregan los datos que caracterizan a cualquier escuela,
-- instituto terciario o universidad, para que la propia institución los cargue
-- desde "Mi cuenta" y se vean en su Inicio:
--
--   Ubicación y contacto → localidad, provincia, codigo_postal,
--                          email_contacto, sitio_web
--   Autoridades          → director, vicedirector, secretario
--   Datos académicos     → modalidad (u orientación), turnos, anio_fundacion
--   Reseña               → resena (texto corto de presentación)
--
-- turnos guarda los turnos en que funciona, separados por coma y con los mismos
-- valores que aulas.turno: "manana,tarde". (Es un VARCHAR y no un SET porque
-- Prisma no maneja el tipo SET de MariaDB.)
--
-- NIVEL: se agrega 'universitario'. 'superior' queda en la base pero en pantalla
-- se muestra como "Terciario". Un ENUM se amplía listando TODOS sus valores.
-- (aulas.nivel es un VARCHAR: no hace falta tocarlo.)
--
-- Es idempotente: se puede correr dos veces sin romper nada.
-- Después de correrla, en backend/:  npx prisma generate
-- (schema.prisma ya viene actualizado; `npx prisma db pull` genera lo mismo).
-- =============================================================================

ALTER TABLE instituciones
  ADD COLUMN IF NOT EXISTS localidad      VARCHAR(100) NULL,
  ADD COLUMN IF NOT EXISTS provincia      VARCHAR(100) NULL,
  ADD COLUMN IF NOT EXISTS codigo_postal  VARCHAR(10)  NULL,
  ADD COLUMN IF NOT EXISTS email_contacto VARCHAR(150) NULL,
  ADD COLUMN IF NOT EXISTS sitio_web      VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS director       VARCHAR(150) NULL,
  ADD COLUMN IF NOT EXISTS vicedirector   VARCHAR(150) NULL,
  ADD COLUMN IF NOT EXISTS secretario     VARCHAR(150) NULL,
  ADD COLUMN IF NOT EXISTS modalidad      VARCHAR(150) NULL,
  ADD COLUMN IF NOT EXISTS turnos         VARCHAR(50)  NULL,
  ADD COLUMN IF NOT EXISTS anio_fundacion SMALLINT UNSIGNED NULL,
  ADD COLUMN IF NOT EXISTS resena         TEXT NULL;

ALTER TABLE instituciones
  MODIFY COLUMN nivel ENUM('primario','secundario','tecnico','superior','universitario') NULL;
