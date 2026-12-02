-- =============================================================================
-- MIGRACIÓN 005 — Planificación anual de cada materia (requisito
--                 "planificador de clases", 50%)
-- -----------------------------------------------------------------------------
-- "El docente en su aula podrá cargar su planificación anual (temas a tratar,
--  cuántas clases dura cada tema, criterio de acreditación, etc.)"
--
-- Los temas y cuántas clases dura cada uno ya viven en ACTIVIDADES
-- (tipo 'tema', columna duracion_clases). Lo que faltaba es el ENCABEZADO de
-- la planificación, que vale para toda la materia y no para un tema puntual:
--
--   fundamentacion          → por qué y para qué se enseña la materia
--   objetivos               → qué se espera que logren los alumnos
--   criterios_acreditacion  → cómo se evalúa y qué hace falta para aprobar
--   bibliografia            → material de lectura del curso
--
-- Una fila por cursada (UNIQUE): la crea el docente la primera vez que guarda.
-- Si se borra la cursada, se borra su planificación (ON DELETE CASCADE).
--
-- Es idempotente (IF NOT EXISTS): se puede correr dos veces sin romper nada.
-- Después de correrla, en backend/:  npx prisma generate
-- (schema.prisma ya viene actualizado; `npx prisma db pull` genera lo mismo).
-- =============================================================================

CREATE TABLE IF NOT EXISTS planificaciones (
  id                      INT AUTO_INCREMENT PRIMARY KEY,
  cursada_id              INT NOT NULL,
  fundamentacion          TEXT NULL,
  objetivos               TEXT NULL,
  criterios_acreditacion  TEXT NULL,
  bibliografia            TEXT NULL,
  fecha_actualizacion     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_plan_cursada  UNIQUE (cursada_id),
  CONSTRAINT fk_plan_cursada  FOREIGN KEY (cursada_id) REFERENCES cursadas(id) ON DELETE CASCADE
) ENGINE=InnoDB;
