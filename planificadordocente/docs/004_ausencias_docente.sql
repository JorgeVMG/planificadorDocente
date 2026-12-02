-- =============================================================================
-- MIGRACIÓN 004 — Ausencias del docente (requisito "registrar ausencias", 50%)
-- -----------------------------------------------------------------------------
-- "El profesor puede registrar los días en los que no asistirá a clases,
--  indicando la fecha, el curso afectado y el motivo. El sistema guarda un
--  historial de ausencias para que el profesor pueda hacer un seguimiento de
--  cada día que faltó y de los contenidos que quedaron pendientes. La ausencia
--  queda registrada en el aula y se informa a los alumnos a través del mural
--  del curso. Este registro es de uso personal del profesor y no reemplaza la
--  justificación oficial ante la institución."
--
-- Por qué una tabla nueva y no la tabla eventos: eventos no tiene curso
-- (cursada) ni contenidos pendientes, y la ausencia es POR MATERIA.
--
--   profesor_id + cursada_id + fecha → una ausencia por materia y por día
--   motivo                          → uso personal (NO se publica en el mural)
--   contenidos_pendientes           → qué quedó sin dar ese día
--   recuperada                      → seguimiento: ¿ya se dio lo pendiente?
--   publicacion_id                  → el aviso que se publicó en el mural
--                                     (si se borra el aviso, queda en NULL)
--
-- Es idempotente (IF NOT EXISTS): se puede correr dos veces sin romper nada.
-- Después de correrla, en backend/:  npx prisma generate
-- (schema.prisma ya viene actualizado; `npx prisma db pull` genera lo mismo).
-- =============================================================================

CREATE TABLE IF NOT EXISTS ausencias_docente (
  id                     INT AUTO_INCREMENT PRIMARY KEY,
  profesor_id            INT NOT NULL,
  cursada_id             INT NOT NULL,
  fecha                  DATE NOT NULL,
  motivo                 ENUM('enfermedad','turno_medico','tramite','capacitacion','paro','personal','otro') NOT NULL,
  detalle                VARCHAR(255) NULL,
  contenidos_pendientes  TEXT NULL,
  recuperada             BOOLEAN NOT NULL DEFAULT FALSE,
  publicacion_id         INT NULL,
  fecha_registro         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_ausencia     UNIQUE (profesor_id, cursada_id, fecha),
  CONSTRAINT fk_aus_prof     FOREIGN KEY (profesor_id)    REFERENCES profesores(id)    ON DELETE CASCADE,
  CONSTRAINT fk_aus_cursada  FOREIGN KEY (cursada_id)     REFERENCES cursadas(id)      ON DELETE CASCADE,
  CONSTRAINT fk_aus_pub      FOREIGN KEY (publicacion_id) REFERENCES publicaciones(id) ON DELETE SET NULL
) ENGINE=InnoDB;
