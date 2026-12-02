-- =====================================================================
-- Mi Agenda Docente - Migración 001: registro y acceso a aulas por link
-- Grupo: Los planificadores
-- Motor: MariaDB 10.4+ (XAMPP / phpMyAdmin)
-- Se aplica SOBRE la base creada con docs/agenda_docente_schema.sql (v2).
-- =====================================================================
--
-- POR QUÉ ESTA MIGRACIÓN (requisitos del 25%, planilla del 05/10/2026)
--
-- 1) "Registrarse" (Web/App, Institución/Profesor)
--    -> El profesor se registra y entra al instante.
--    -> La institución se registra pero queda PENDIENTE hasta que el
--       superadmin la aprueba. Así nadie da de alta una escuela falsa.
--    -> instituciones.estado nuevo. instituciones.creada_por pasa a
--       admitir NULL: una institución que se registró sola no tiene
--       creador hasta que un superadmin la aprueba.
--
-- 2) "Crear aula" (Web, Institución / Profesor)
--    -> La institución arma el aula y sus materias (cursadas) con los
--       horarios ANTES de saber qué docente las va a dictar.
--       cursadas.profesor_id pasa a admitir NULL ("materia sin docente").
--    -> Cada cursada tiene un link propio: cursadas.codigo_invitacion.
--    -> El docente abre el link y queda una SOLICITUD pendiente; la
--       institución la acepta o la rechaza. Tabla nueva
--       solicitudes_cursada.
--
-- 3) La vista v_cursadas hacía INNER JOIN con profesores: escondía las
--    cursadas sin docente. Se recrea con LEFT JOIN.
--
-- La migración es IDEMPOTENTE: se puede correr dos veces sin error y sin
-- borrar datos (IF NOT EXISTS / MODIFY / CREATE OR REPLACE).
-- =====================================================================

USE agenda_docente;

-- ---------------------------------------------------------------------
-- 1) Instituciones: estado de aprobación
-- ---------------------------------------------------------------------

ALTER TABLE instituciones
  ADD COLUMN IF NOT EXISTS estado
      ENUM('pendiente','aprobada','rechazada') NOT NULL DEFAULT 'pendiente'
      AFTER nivel;

-- Superadmin que la dio de alta o que aprobó su registro (NULL mientras
-- esté pendiente). La FK fk_inst_creador sigue igual.
ALTER TABLE instituciones
  MODIFY creada_por INT NULL;

-- ---------------------------------------------------------------------
-- 2) Cursadas: materia sin docente asignado + link de invitación
-- ---------------------------------------------------------------------

-- NULL = la institución todavía no asignó docente. Las FK compuestas
-- (fk_cur_titular) no se verifican cuando una de sus columnas es NULL,
-- así que no hace falta tocarlas.
ALTER TABLE cursadas
  MODIFY profesor_id INT NULL;

-- Código aleatorio que va en el link (/unirse/<codigo>). Lo genera la
-- API; UNIQUE para que un link lleve siempre a una sola cursada.
ALTER TABLE cursadas
  ADD COLUMN IF NOT EXISTS codigo_invitacion VARCHAR(32) NULL
      AFTER profesor_suplente_id,
  ADD UNIQUE INDEX IF NOT EXISTS uq_cursada_codigo (codigo_invitacion);

-- ---------------------------------------------------------------------
-- 3) Solicitudes de acceso a una cursada (docente -> institución)
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS solicitudes_cursada (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  cursada_id       INT NOT NULL,
  profesor_id      INT NOT NULL,
  estado           ENUM('pendiente','aceptada','rechazada') NOT NULL DEFAULT 'pendiente',
  mensaje          VARCHAR(255) NULL,          -- lo que escribe el docente al pedir
  fecha_solicitud  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_respuesta  DATETIME NULL,
  respondida_por   INT NULL,                   -- usuario de la institución
  -- un docente pide una sola vez por cursada (si lo rechazan, se reabre
  -- la misma fila en vez de acumular pedidos)
  CONSTRAINT uq_solicitud UNIQUE (cursada_id, profesor_id),
  CONSTRAINT fk_sol_cursada  FOREIGN KEY (cursada_id)     REFERENCES cursadas(id)   ON DELETE CASCADE,
  CONSTRAINT fk_sol_profesor FOREIGN KEY (profesor_id)    REFERENCES profesores(id) ON DELETE CASCADE,
  CONSTRAINT fk_sol_resp     FOREIGN KEY (respondida_por) REFERENCES usuarios(id)   ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 4) Vista v_cursadas: incluir las cursadas sin docente
-- ---------------------------------------------------------------------

CREATE OR REPLACE VIEW v_cursadas AS
SELECT  c.id                AS cursada_id,
        i.nombre            AS institucion,
        a.nombre            AS aula,
        a.turno,
        a.anio_lectivo,
        m.nombre            AS materia,
        -- NULL cuando la cursada todavía no tiene docente asignado
        CASE WHEN p.id IS NULL THEN NULL
             ELSE CONCAT(p.apellido, ', ', p.nombre) END AS profesor,
        (SELECT GROUP_CONCAT(CONCAT(h.dia_semana, ' ', TIME_FORMAT(h.hora_inicio,'%H:%i'),
                                    '-', TIME_FORMAT(h.hora_fin,'%H:%i'))
                             ORDER BY FIELD(h.dia_semana,'lunes','martes','miercoles','jueves','viernes','sabado'),
                                      h.hora_inicio SEPARATOR ' | ')
           FROM horarios h WHERE h.cursada_id = c.id)                               AS horarios,
        (SELECT COUNT(*) FROM actividades t WHERE t.cursada_id = c.id AND t.tipo = 'tema')   AS temas,
        (SELECT COUNT(*) FROM actividades e WHERE e.cursada_id = c.id AND e.tipo = 'examen') AS examenes
FROM cursadas c
JOIN aulas         a ON a.id = c.aula_id
JOIN materias      m ON m.id = c.materia_id
LEFT JOIN profesores p ON p.id = c.profesor_id
JOIN instituciones i ON i.id = c.institucion_id;