-- =============================================================================
-- MIGRACIÓN 010 — Licencias docentes (reemplaza a "Mis ausencias")
-- -----------------------------------------------------------------------------
-- Diseño: docs/superpowers/specs/2026-11-20-licencias-design.md
--
-- El docente SOLICITA una licencia (uno o varios cursos de una institución,
-- desde / hasta, motivo) y la institución la RESUELVE:
--   - por curso: asigna un suplente o deja la clase suspendida;
--   - por licencia: la marca justificada o injustificada.
-- El aviso del mural recién se publica cuando el curso está resuelto. Si llega
-- el día de la primera clase y sigue sin resolver, a las 7:00 se suspende solo
-- (licencia_curso.automatica = TRUE).
--
-- Por qué dos tablas y no ampliar ausencias_docente: el motivo y la
-- justificación son UNO por licencia; la resolución (suplente / suspendida) y el
-- aviso del mural son UNO por curso. Con una sola tabla habría que repetirlos.
--
--   licencias        → el trámite: quién, dónde, desde/hasta, motivo, justificación
--   licencia_curso   → cada curso afectado: cómo se resolvió y su aviso del mural
--
-- suplente_profesor_id: un docente de la plataforma (vinculado a la institución;
-- lo controla el servicio). suplente_nombre: alguien que no está en la
-- plataforma. Con resolucion = 'suplente' va exactamente uno de los dos.
--
-- ausencias_docente queda en la base pero ya no se usa (datos de prueba).
--
-- Es idempotente (IF NOT EXISTS): se puede correr dos veces sin romper nada.
-- Después de correrla, en backend/:  npx prisma db pull  y  npx prisma generate
-- (schema.prisma ya viene actualizado; `db pull` genera lo mismo).
-- =============================================================================

CREATE TABLE IF NOT EXISTS licencias (
  id                       INT AUTO_INCREMENT PRIMARY KEY,
  profesor_id              INT NOT NULL,
  institucion_id           INT NOT NULL,
  fecha_desde              DATE NOT NULL,
  fecha_hasta              DATE NOT NULL,
  motivo                   ENUM('enfermedad','turno_medico','tramite','capacitacion','paro','personal','maternidad','otro') NOT NULL,
  detalle                  VARCHAR(255) NULL,
  justificacion            ENUM('pendiente','justificada','injustificada') NOT NULL DEFAULT 'pendiente',
  observacion              VARCHAR(255) NULL,
  resuelta_por_usuario_id  INT NULL,
  fecha_resolucion         DATETIME NULL,
  fecha_solicitud          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_lic_rango    CHECK (fecha_hasta >= fecha_desde),
  CONSTRAINT fk_lic_prof      FOREIGN KEY (profesor_id)             REFERENCES profesores(id)    ON DELETE CASCADE,
  CONSTRAINT fk_lic_inst      FOREIGN KEY (institucion_id)          REFERENCES instituciones(id) ON DELETE CASCADE,
  CONSTRAINT fk_lic_resolvio  FOREIGN KEY (resuelta_por_usuario_id) REFERENCES usuarios(id)      ON DELETE SET NULL,
  INDEX ix_lic_prof_desde (profesor_id, fecha_desde),
  INDEX ix_lic_inst_desde (institucion_id, fecha_desde)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS licencia_curso (
  id                    INT AUTO_INCREMENT PRIMARY KEY,
  licencia_id           INT NOT NULL,
  cursada_id            INT NOT NULL,
  resolucion            ENUM('pendiente','suplente','suspendida') NOT NULL DEFAULT 'pendiente',
  suplente_profesor_id  INT NULL,
  suplente_nombre       VARCHAR(120) NULL,
  automatica            BOOLEAN NOT NULL DEFAULT FALSE,
  publicacion_id        INT NULL,
  CONSTRAINT uq_licencia_curso UNIQUE (licencia_id, cursada_id),
  CONSTRAINT fk_lc_lic       FOREIGN KEY (licencia_id)          REFERENCES licencias(id)     ON DELETE CASCADE,
  CONSTRAINT fk_lc_cursada   FOREIGN KEY (cursada_id)           REFERENCES cursadas(id)      ON DELETE CASCADE,
  CONSTRAINT fk_lc_suplente  FOREIGN KEY (suplente_profesor_id) REFERENCES profesores(id)    ON DELETE SET NULL,
  CONSTRAINT fk_lc_pub       FOREIGN KEY (publicacion_id)       REFERENCES publicaciones(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
