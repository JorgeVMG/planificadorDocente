-- Datos específicos por docente y materia/curso para la declaración jurada.
CREATE TABLE IF NOT EXISTS cursada_docente (
  cursada_id         INT NOT NULL,
  profesor_id        INT NOT NULL,
  fecha_inicio       DATE NULL,
  situacion_revista  ENUM('titular','interino','suplente') NULL,
  PRIMARY KEY (cursada_id, profesor_id),
  INDEX ix_cursada_docente_profesor (profesor_id),
  CONSTRAINT fk_cd_cursada FOREIGN KEY (cursada_id) REFERENCES cursadas(id) ON DELETE CASCADE,
  CONSTRAINT fk_cd_profesor FOREIGN KEY (profesor_id) REFERENCES profesores(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
