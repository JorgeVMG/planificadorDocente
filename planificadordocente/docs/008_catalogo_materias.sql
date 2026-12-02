-- MIGRACIÓN 008 — Catálogo común de materias administrado por el superadmin.
-- Conservar las materias ya presentes en las escuelas y cargar las opciones
-- iniciales. INSERT IGNORE respeta la collation de la base para evitar nombres
-- que solo difieren en mayúsculas o tildes.
-- Es idempotente (IF NOT EXISTS / INSERT IGNORE): se puede correr dos veces.
CREATE TABLE IF NOT EXISTS catalogo_materias (
  id INT NOT NULL AUTO_INCREMENT,
  nombre VARCHAR(100) NOT NULL,
  activa BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (id),
  UNIQUE KEY uq_catalogo_materia_nombre (nombre),
  KEY idx_catalogo_materias_activa (activa, nombre)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT IGNORE INTO catalogo_materias (nombre)
SELECT DISTINCT nombre FROM materias;

INSERT IGNORE INTO catalogo_materias (nombre) VALUES
  ('Biología'), ('Ciencias Naturales'), ('Ciencias Sociales'), ('Dibujo Técnico'),
  ('Economía'), ('Educación Artística'), ('Educación Física'),
  ('Educación Tecnológica'), ('Electrotecnia'), ('Filosofía'), ('Física'),
  ('Formación Ética y Ciudadana'), ('Geografía'), ('Historia'),
  ('Historia de la Educación'), ('Inglés'), ('Investigación Educativa'),
  ('Lengua y Literatura'), ('Matemática'), ('Pedagogía'),
  ('Práctica Profesional Docente'), ('Prácticas del Lenguaje'),
  ('Psicología'), ('Psicología Educacional'), ('Química'),
  ('Sociología de la Educación'), ('Taller'), ('Tecnología'),
  ('Tecnología de los Materiales'), ('TIC aplicadas a la Educación');
