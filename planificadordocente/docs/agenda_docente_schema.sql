-- =====================================================================
-- Mi Agenda Docente - Script de creación de base de datos (v2)
-- Grupo: Los planificadores
-- Motor: MySQL 8.0.16+ / MariaDB 10.4+ (phpMyAdmin)
-- =====================================================================
--
-- CAMBIOS RESPECTO DE LA v1 (según la devolución del 25/09/2026)
--
-- 1) Fragmentación Aula / Aula_Profesor / Horarios_Aula /
--    Planificacion_Contenidos / Examenes
--    -> Nueva entidad central CURSADAS (aula + materia + profesor).
--       Reemplaza a aula_profesor. Horarios, planificación y exámenes
--       ya no repiten aula_id + materia_id + profesor_id: cuelgan de
--       un único cursada_id.
--    -> Una cursada solo puede combinar un aula, una materia y un
--       profesor de la MISMA institución (claves foráneas compuestas),
--       y el profesor tiene que estar dado de alta en esa institución.
--
-- 2) Solapamiento Notificaciones / Avisos / Foro_Publicaciones
--    -> Avisos, publicaciones del foro y comentarios del foro se unifican
--       en PUBLICACIONES (columna tipo). Es el CONTENIDO (se guarda una vez).
--    -> NOTIFICACIONES queda solo como la ENTREGA a cada usuario
--       (leído / enviado) y apunta con FK real a la publicación o
--       actividad que la originó. Se elimina la referencia polimórfica
--       referencia_tipo / referencia_id, que no tenía integridad.
--
-- 3) Aviso_Adjunto / Examen_Adjunto / Foro_Adjunto
--    -> Se reemplazan por una única tabla ADJUNTOS que pertenece a una
--       actividad o a una publicación (exactamente una de las dos).
--       Se eliminan 3 tablas intermedias. Al borrar el dueño, se borra
--       el adjunto (ya no quedan archivos huérfanos).
--
-- 4) Cantidad de JOINs para reconstruir una cursada completa
--    (aula + materia + profesor + horarios + temas + exámenes)
--    -> v1: 7 tablas y 6 JOINs; horarios, temas y exámenes se unían por
--       2 o 3 columnas (aula_id AND materia_id [AND profesor_id]).
--    -> v2: 6 tablas y 5 JOINs, todos por una sola columna (cursada_id)
--       o por PK. Ver la vista v_cursadas.
--
-- 5) Consolidación de módulos académicos
--    -> Planificacion_Contenidos + Examenes -> ACTIVIDADES
--       (tipo: tema / examen / trabajo_practico).
--    -> Calendario_Eventos + Eventos_Personales -> EVENTOS
--       (ámbito: nacional / institucional / personal). La agenda de un
--       docente sale de una sola tabla.
--    -> Superadmin se integra a USUARIOS (tipo_usuario = 'superadmin'):
--       un solo sistema de login.
--
-- OTRAS CORRECCIONES
--    - Notas y asistencias: la matrícula y la cursada deben ser de la
--      misma aula (FK compuestas); ya no se puede cargar una nota de
--      una materia que el curso no cursa.
--    - Asistencia por cursada y fecha (antes, un único registro por día).
--    - Estudiantes pertenecen a una institución; DNI único por institución.
--    - Matrículas: sin anio_lectivo duplicado (sale del aula) y sin
--      doble inscripción del mismo alumno en la misma aula.
--    - UNIQUE en institucion_profesor, cursadas y materias.
--    - Historial académico protegido: no se puede borrar un profesor,
--      aula, cursada, examen, alumno o matrícula que ya tenga notas,
--      asistencias u observaciones (RESTRICT). Para dar de baja se usa
--      usuarios.activo = FALSE o matriculas.fecha_baja. Lo que no tiene
--      historial se sigue borrando en cascada.
--    - Adjuntos registran quién los subió.
--    - Tipos alineados con el DER (DECIMAL en horas y antigüedad).
-- =====================================================================

-- ATENCIÓN: la línea siguiente BORRA la base agenda_docente existente
-- (incluida la v1 y sus datos). Hacé un backup antes de ejecutar.
DROP DATABASE IF EXISTS agenda_docente;
CREATE DATABASE agenda_docente
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE agenda_docente;

-- ---------------------------------------------------------------------
-- Identidad y acceso
-- ---------------------------------------------------------------------

CREATE TABLE usuarios (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  email           VARCHAR(150) NOT NULL UNIQUE,
  password_hash   VARCHAR(255) NOT NULL,
  tipo_usuario    ENUM('superadmin','institucion','profesor') NOT NULL,
  fecha_registro  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  activo          BOOLEAN  NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;

CREATE TABLE instituciones (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id   INT NOT NULL UNIQUE,              -- cuenta de la institución (1 a 1)
  creada_por   INT NOT NULL,                     -- usuario superadmin que la dio de alta
  nombre       VARCHAR(150) NOT NULL,
  cue          VARCHAR(20) UNIQUE,
  direccion    VARCHAR(255),
  telefono     VARCHAR(30),
  tipo         ENUM('publica','privada'),
  nivel        ENUM('primario','secundario','tecnico','superior'),
  fecha_alta   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_inst_usuario  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE RESTRICT,
  CONSTRAINT fk_inst_creador  FOREIGN KEY (creada_por) REFERENCES usuarios(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE profesores (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id        INT NOT NULL UNIQUE,         -- 1 a 1 con usuarios
  nombre            VARCHAR(100) NOT NULL,
  apellido          VARCHAR(100) NOT NULL,
  dni               VARCHAR(20)  NOT NULL UNIQUE,
  fecha_nacimiento  DATE,
  telefono          VARCHAR(30),
  domicilio         VARCHAR(255),
  domicilio_numero  VARCHAR(20),
  localidad         VARCHAR(100),
  provincia         VARCHAR(100),
  titulo            VARCHAR(150),
  numero_empleado   VARCHAR(30),
  CONSTRAINT fk_prof_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE profesor_legajo (
  id                         INT AUTO_INCREMENT PRIMARY KEY,
  profesor_id                INT NOT NULL UNIQUE,  -- 1 a 1 con profesores
  antiguedad_anios           DECIMAL(4,1),
  situacion_revista          VARCHAR(100),
  titulos_adicionales        TEXT,
  horas_otras_instituciones  DECIMAL(5,2),
  observaciones              TEXT,
  actualizado_en             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_legajo_prof FOREIGN KEY (profesor_id) REFERENCES profesores(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Vínculo laboral profesor <-> institución (M a M)
CREATE TABLE institucion_profesor (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  institucion_id  INT NOT NULL,
  profesor_id     INT NOT NULL,
  cargo           VARCHAR(100),
  horas_catedra   DECIMAL(5,2),
  fecha_inicio    DATE,
  fecha_fin       DATE,
  CONSTRAINT uq_inst_prof UNIQUE (institucion_id, profesor_id),
  CONSTRAINT ck_inst_prof_fechas CHECK (fecha_fin IS NULL OR fecha_inicio IS NULL OR fecha_fin >= fecha_inicio),
  CONSTRAINT fk_ip_inst FOREIGN KEY (institucion_id) REFERENCES instituciones(id) ON DELETE CASCADE,
  CONSTRAINT fk_ip_prof FOREIGN KEY (profesor_id)    REFERENCES profesores(id)    ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Estructura académica
-- ---------------------------------------------------------------------

CREATE TABLE aulas (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  institucion_id  INT NOT NULL,
  nombre          VARCHAR(100) NOT NULL,          -- ej.: "3° B"
  nivel           VARCHAR(50),
  turno           ENUM('manana','tarde','noche'),
  anio_lectivo    YEAR NOT NULL,
  codigo_publico  VARCHAR(50) UNIQUE,
  fecha_creacion  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_aula_inst UNIQUE (id, institucion_id),          -- soporte de FK compuestas
  CONSTRAINT uq_aula_nombre UNIQUE (institucion_id, anio_lectivo, nombre, turno),
  CONSTRAINT fk_aula_inst FOREIGN KEY (institucion_id) REFERENCES instituciones(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE materias (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  institucion_id  INT NOT NULL,
  nombre          VARCHAR(100) NOT NULL,
  CONSTRAINT uq_materia_inst UNIQUE (id, institucion_id),       -- soporte de FK compuestas
  CONSTRAINT uq_materia_nombre UNIQUE (institucion_id, nombre),
  CONSTRAINT fk_materia_inst FOREIGN KEY (institucion_id) REFERENCES instituciones(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- CURSADA = una materia dictada en un aula por un profesor.
-- Reemplaza a aula_profesor y es el punto de anclaje de horarios,
-- actividades (temas / exámenes), notas y asistencias.
CREATE TABLE cursadas (
  id                    INT AUTO_INCREMENT PRIMARY KEY,
  institucion_id        INT NOT NULL,
  aula_id               INT NOT NULL,
  materia_id            INT NOT NULL,
  profesor_id           INT NOT NULL,           -- titular
  profesor_suplente_id  INT NULL,
  CONSTRAINT uq_cursada UNIQUE (aula_id, materia_id),            -- una materia por aula
  CONSTRAINT uq_cursada_aula UNIQUE (id, aula_id),               -- soporte de FK compuestas
  -- aula, materia y profesor deben ser de la misma institución:
  CONSTRAINT fk_cur_aula     FOREIGN KEY (aula_id, institucion_id)
        REFERENCES aulas(id, institucion_id) ON DELETE CASCADE,
  CONSTRAINT fk_cur_materia  FOREIGN KEY (materia_id, institucion_id)
        REFERENCES materias(id, institucion_id) ON DELETE RESTRICT,
  CONSTRAINT fk_cur_titular  FOREIGN KEY (institucion_id, profesor_id)
        REFERENCES institucion_profesor(institucion_id, profesor_id) ON DELETE RESTRICT,
  CONSTRAINT fk_cur_suplente FOREIGN KEY (institucion_id, profesor_suplente_id)
        REFERENCES institucion_profesor(institucion_id, profesor_id) ON DELETE RESTRICT,
  CONSTRAINT fk_cur_prof     FOREIGN KEY (profesor_id)          REFERENCES profesores(id) ON DELETE RESTRICT,
  CONSTRAINT fk_cur_prof_sup FOREIGN KEY (profesor_suplente_id) REFERENCES profesores(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE cursada_docente (
  cursada_id         INT NOT NULL,
  profesor_id        INT NOT NULL,
  fecha_inicio       DATE NULL,
  situacion_revista  ENUM('titular','interino','suplente') NULL,
  PRIMARY KEY (cursada_id, profesor_id),
  INDEX ix_cursada_docente_profesor (profesor_id),
  CONSTRAINT fk_cd_cursada FOREIGN KEY (cursada_id) REFERENCES cursadas(id) ON DELETE CASCADE,
  CONSTRAINT fk_cd_profesor FOREIGN KEY (profesor_id) REFERENCES profesores(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE horarios (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  cursada_id   INT NOT NULL,
  dia_semana   ENUM('lunes','martes','miercoles','jueves','viernes','sabado') NOT NULL,
  hora_inicio  TIME NOT NULL,
  hora_fin     TIME NOT NULL,
  CONSTRAINT ck_horario CHECK (hora_fin > hora_inicio),
  CONSTRAINT uq_horario UNIQUE (cursada_id, dia_semana, hora_inicio),
  CONSTRAINT fk_hor_cursada FOREIGN KEY (cursada_id) REFERENCES cursadas(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ACTIVIDADES = planificación de contenidos + exámenes + trabajos prácticos
CREATE TABLE actividades (
  id                       INT AUTO_INCREMENT PRIMARY KEY,
  cursada_id               INT NOT NULL,
  tipo                     ENUM('tema','examen','trabajo_practico') NOT NULL,
  titulo                   VARCHAR(200) NOT NULL,     -- tema o título del examen
  descripcion              TEXT,
  contenido                LONGTEXT,                  -- consignas del examen / TP
  fecha                    DATE,                      -- fecha de examen o entrega
  orden                    INT,                       -- orden dentro de la planificación
  duracion_clases          INT,
  generado_por_ia          BOOLEAN NOT NULL DEFAULT FALSE,
  actividad_referencia_id  INT NULL,                  -- ej.: recuperatorio -> examen original
  fecha_creacion           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_act_cursada UNIQUE (id, cursada_id),          -- soporte de FK compuestas
  CONSTRAINT ck_act_duracion CHECK (duracion_clases IS NULL OR duracion_clases > 0),
  CONSTRAINT fk_act_cursada FOREIGN KEY (cursada_id) REFERENCES cursadas(id) ON DELETE CASCADE,
  CONSTRAINT fk_act_ref     FOREIGN KEY (actividad_referencia_id) REFERENCES actividades(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Alumnos
-- ---------------------------------------------------------------------

CREATE TABLE estudiantes (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  institucion_id    INT NOT NULL,
  nombre            VARCHAR(100) NOT NULL,
  apellido          VARCHAR(100) NOT NULL,
  dni               VARCHAR(20),
  fecha_nacimiento  DATE,
  contacto_tutor    VARCHAR(150),
  CONSTRAINT uq_est_inst UNIQUE (id, institucion_id),          -- soporte de FK compuestas
  CONSTRAINT uq_est_dni  UNIQUE (institucion_id, dni),
  CONSTRAINT fk_est_inst FOREIGN KEY (institucion_id) REFERENCES instituciones(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE matriculas (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  institucion_id  INT NOT NULL,
  estudiante_id   INT NOT NULL,
  aula_id         INT NOT NULL,
  fecha_alta      DATE NOT NULL,
  fecha_baja      DATE NULL,
  CONSTRAINT uq_matricula UNIQUE (estudiante_id, aula_id),     -- sin doble inscripción
  CONSTRAINT uq_mat_aula  UNIQUE (id, aula_id),                -- soporte de FK compuestas
  CONSTRAINT ck_mat_fechas CHECK (fecha_baja IS NULL OR fecha_baja >= fecha_alta),
  -- alumno y aula de la misma institución:
  CONSTRAINT fk_mat_est  FOREIGN KEY (estudiante_id, institucion_id)
        REFERENCES estudiantes(id, institucion_id) ON DELETE CASCADE,
  CONSTRAINT fk_mat_aula FOREIGN KEY (aula_id, institucion_id)
        REFERENCES aulas(id, institucion_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Notas: matrícula y cursada deben pertenecer a la misma aula
CREATE TABLE notas (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  matricula_id     INT NOT NULL,
  cursada_id       INT NOT NULL,
  aula_id          INT NOT NULL,
  actividad_id     INT NULL,                  -- examen o TP evaluado (opcional)
  periodo          VARCHAR(50),
  valor            DECIMAL(4,2) NOT NULL,
  tipo_evaluacion  VARCHAR(100),
  fecha            DATE,
  observacion      TEXT,
  CONSTRAINT ck_nota_valor CHECK (valor BETWEEN 0 AND 10),
  CONSTRAINT fk_nota_mat     FOREIGN KEY (matricula_id, aula_id)
        REFERENCES matriculas(id, aula_id) ON DELETE RESTRICT,
  CONSTRAINT fk_nota_cursada FOREIGN KEY (cursada_id, aula_id)
        REFERENCES cursadas(id, aula_id) ON DELETE RESTRICT,
  -- la actividad evaluada debe ser de la misma cursada:
  CONSTRAINT fk_nota_act     FOREIGN KEY (actividad_id, cursada_id)
        REFERENCES actividades(id, cursada_id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Asistencia por cursada (materia) y fecha
CREATE TABLE asistencias (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  matricula_id    INT NOT NULL,
  cursada_id      INT NOT NULL,
  aula_id         INT NOT NULL,
  fecha           DATE NOT NULL,
  estado          ENUM('presente','ausente','tarde','justificado') NOT NULL,
  registrado_por  INT NULL,
  CONSTRAINT uq_asistencia UNIQUE (matricula_id, cursada_id, fecha),
  CONSTRAINT fk_asis_mat     FOREIGN KEY (matricula_id, aula_id)
        REFERENCES matriculas(id, aula_id) ON DELETE RESTRICT,
  CONSTRAINT fk_asis_cursada FOREIGN KEY (cursada_id, aula_id)
        REFERENCES cursadas(id, aula_id) ON DELETE RESTRICT,
  CONSTRAINT fk_asis_prof    FOREIGN KEY (registrado_por) REFERENCES profesores(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE observaciones (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  matricula_id  INT NOT NULL,
  profesor_id   INT NOT NULL,
  fecha         DATE NOT NULL,
  tipo          VARCHAR(50),
  texto         TEXT NOT NULL,
  CONSTRAINT fk_obs_mat  FOREIGN KEY (matricula_id) REFERENCES matriculas(id) ON DELETE RESTRICT,
  CONSTRAINT fk_obs_prof FOREIGN KEY (profesor_id)  REFERENCES profesores(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Agenda (calendario institucional + eventos personales unificados)
-- ---------------------------------------------------------------------
-- ambito = 'nacional'      -> institucion_id NULL, profesor_id NULL
-- ambito = 'institucional' -> institucion_id obligatorio
-- ambito = 'personal'      -> profesor_id obligatorio
-- (la regla se valida con triggers, ver al final)
CREATE TABLE eventos (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  ambito          ENUM('nacional','institucional','personal') NOT NULL,
  institucion_id  INT NULL,
  profesor_id     INT NULL,
  tipo            ENUM('feriado','acto','jornada','salida','turno_medico','licencia','evento','otro') NOT NULL,
  titulo          VARCHAR(150) NOT NULL,
  descripcion     TEXT,
  fecha_inicio    DATETIME NOT NULL,
  fecha_fin       DATETIME NOT NULL,
  CONSTRAINT ck_evento_fechas CHECK (fecha_fin >= fecha_inicio),
  CONSTRAINT fk_ev_inst FOREIGN KEY (institucion_id) REFERENCES instituciones(id) ON DELETE CASCADE,
  CONSTRAINT fk_ev_prof FOREIGN KEY (profesor_id)    REFERENCES profesores(id)    ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Comunicación: publicaciones (contenido) y notificaciones (entrega)
-- ---------------------------------------------------------------------
-- tipo = 'aviso'      -> comunicado de una institución (institucion_id obligatorio)
-- tipo = 'foro'       -> publicación de un docente en el foro
-- tipo = 'comentario' -> respuesta a una publicación (padre_id obligatorio)
-- (las reglas se validan con triggers, ver al final)
CREATE TABLE publicaciones (
  id                 INT AUTO_INCREMENT PRIMARY KEY,
  tipo               ENUM('aviso','foro','comentario') NOT NULL,
  autor_usuario_id   INT NOT NULL,
  institucion_id     INT NULL,
  padre_id           INT NULL,                 -- comentario -> publicación
  actividad_id       INT NULL UNIQUE,          -- foro sobre un examen (1 a 1)
  titulo             VARCHAR(150),
  contenido          TEXT NOT NULL,
  fecha_publicacion  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_expiracion   DATETIME NULL,
  CONSTRAINT ck_pub_titulo CHECK (tipo = 'comentario' OR titulo IS NOT NULL),
  CONSTRAINT fk_pub_autor FOREIGN KEY (autor_usuario_id) REFERENCES usuarios(id)      ON DELETE RESTRICT,
  CONSTRAINT fk_pub_inst  FOREIGN KEY (institucion_id)   REFERENCES instituciones(id) ON DELETE CASCADE,
  CONSTRAINT fk_pub_padre FOREIGN KEY (padre_id)         REFERENCES publicaciones(id) ON DELETE CASCADE,
  CONSTRAINT fk_pub_act   FOREIGN KEY (actividad_id)     REFERENCES actividades(id)   ON DELETE SET NULL
) ENGINE=InnoDB;

-- Destinatarios de un aviso (M a M publicaciones <-> aulas).
-- Un aviso sin filas acá es para toda la institución.
CREATE TABLE publicacion_aula (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  publicacion_id  INT NOT NULL,
  aula_id         INT NOT NULL,
  CONSTRAINT uq_pub_aula UNIQUE (publicacion_id, aula_id),
  CONSTRAINT fk_pa_pub  FOREIGN KEY (publicacion_id) REFERENCES publicaciones(id) ON DELETE CASCADE,
  CONSTRAINT fk_pa_aula FOREIGN KEY (aula_id)        REFERENCES aulas(id)         ON DELETE CASCADE
) ENGINE=InnoDB;

-- Estructura común de adjuntos (reemplaza aviso_adjunto, examen_adjunto y foro_adjunto).
-- Cada archivo pertenece a UNA actividad o a UNA publicación (validado por trigger).
CREATE TABLE adjuntos (
  id                 INT AUTO_INCREMENT PRIMARY KEY,
  actividad_id       INT NULL,
  publicacion_id     INT NULL,
  subido_por         INT NULL,
  nombre_archivo     VARCHAR(255) NOT NULL,
  url                VARCHAR(500) NOT NULL,
  tipo_archivo       VARCHAR(50),
  tamanio_kb         INT,
  fecha_subida       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT ck_adj_tamanio CHECK (tamanio_kb IS NULL OR tamanio_kb >= 0),
  CONSTRAINT fk_adj_act   FOREIGN KEY (actividad_id)   REFERENCES actividades(id)   ON DELETE CASCADE,
  CONSTRAINT fk_adj_pub   FOREIGN KEY (publicacion_id) REFERENCES publicaciones(id) ON DELETE CASCADE,
  CONSTRAINT fk_adj_autor FOREIGN KEY (subido_por)     REFERENCES usuarios(id)      ON DELETE SET NULL
) ENGINE=InnoDB;

-- Bandeja de cada usuario. Apunta con FK real a lo que la originó.
CREATE TABLE notificaciones (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id      INT NOT NULL,
  tipo            ENUM('aviso','foro','examen','cambio_tema','sistema') NOT NULL,
  publicacion_id  INT NULL,
  actividad_id    INT NULL,
  titulo          VARCHAR(150) NOT NULL,
  mensaje         TEXT,
  leido           BOOLEAN NOT NULL DEFAULT FALSE,
  enviado         BOOLEAN NOT NULL DEFAULT FALSE,
  fecha_creacion  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX ix_notif_bandeja (usuario_id, leido, fecha_creacion),
  CONSTRAINT fk_notif_usuario FOREIGN KEY (usuario_id)     REFERENCES usuarios(id)      ON DELETE CASCADE,
  CONSTRAINT fk_notif_pub     FOREIGN KEY (publicacion_id) REFERENCES publicaciones(id) ON DELETE CASCADE,
  CONSTRAINT fk_notif_act     FOREIGN KEY (actividad_id)   REFERENCES actividades(id)   ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE dispositivos_push (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id      INT NOT NULL,
  token           VARCHAR(255) NOT NULL UNIQUE,
  plataforma      ENUM('android','ios','web') NOT NULL,
  fecha_registro  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_push_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE preferencias_notificacion (
  id                   INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id           INT NOT NULL UNIQUE,     -- 1 a 1 con usuarios
  notif_examenes       BOOLEAN NOT NULL DEFAULT TRUE,
  notif_cambios_temas  BOOLEAN NOT NULL DEFAULT TRUE,
  notif_foro           BOOLEAN NOT NULL DEFAULT TRUE,
  notif_avisos         BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT fk_pref_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Reglas entre columnas (triggers)
-- Se usan triggers y no CHECK porque MySQL 8 no permite CHECK sobre
-- columnas que tienen ON DELETE CASCADE / SET NULL.
-- ---------------------------------------------------------------------

DELIMITER $$

CREATE TRIGGER trg_eventos_bi BEFORE INSERT ON eventos FOR EACH ROW
BEGIN
  IF NOT ( (NEW.ambito = 'nacional'      AND NEW.institucion_id IS NULL     AND NEW.profesor_id IS NULL)
        OR (NEW.ambito = 'institucional' AND NEW.institucion_id IS NOT NULL AND NEW.profesor_id IS NULL)
        OR (NEW.ambito = 'personal'      AND NEW.profesor_id IS NOT NULL    AND NEW.institucion_id IS NULL) ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'eventos: institucion_id / profesor_id no coinciden con el ambito';
  END IF;
END$$

CREATE TRIGGER trg_eventos_bu BEFORE UPDATE ON eventos FOR EACH ROW
BEGIN
  IF NOT ( (NEW.ambito = 'nacional'      AND NEW.institucion_id IS NULL     AND NEW.profesor_id IS NULL)
        OR (NEW.ambito = 'institucional' AND NEW.institucion_id IS NOT NULL AND NEW.profesor_id IS NULL)
        OR (NEW.ambito = 'personal'      AND NEW.profesor_id IS NOT NULL    AND NEW.institucion_id IS NULL) ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'eventos: institucion_id / profesor_id no coinciden con el ambito';
  END IF;
END$$

CREATE TRIGGER trg_publicaciones_bi BEFORE INSERT ON publicaciones FOR EACH ROW
BEGIN
  IF NEW.tipo = 'aviso' AND NEW.institucion_id IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'publicaciones: un aviso requiere institucion_id';
  END IF;
  IF (NEW.tipo = 'comentario') <> (NEW.padre_id IS NOT NULL) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'publicaciones: solo los comentarios llevan padre_id (y siempre)';
  END IF;
  IF NEW.actividad_id IS NOT NULL AND NEW.tipo <> 'foro' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'publicaciones: solo el foro se vincula a una actividad';
  END IF;
END$$

CREATE TRIGGER trg_publicaciones_bu BEFORE UPDATE ON publicaciones FOR EACH ROW
BEGIN
  IF NEW.tipo = 'aviso' AND NEW.institucion_id IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'publicaciones: un aviso requiere institucion_id';
  END IF;
  IF (NEW.tipo = 'comentario') <> (NEW.padre_id IS NOT NULL) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'publicaciones: solo los comentarios llevan padre_id (y siempre)';
  END IF;
  IF NEW.actividad_id IS NOT NULL AND NEW.tipo <> 'foro' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'publicaciones: solo el foro se vincula a una actividad';
  END IF;
END$$

CREATE TRIGGER trg_adjuntos_bi BEFORE INSERT ON adjuntos FOR EACH ROW
BEGIN
  IF (NEW.actividad_id IS NULL) = (NEW.publicacion_id IS NULL) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'adjuntos: debe pertenecer a una actividad o a una publicacion (solo una)';
  END IF;
END$$

CREATE TRIGGER trg_adjuntos_bu BEFORE UPDATE ON adjuntos FOR EACH ROW
BEGIN
  IF (NEW.actividad_id IS NULL) = (NEW.publicacion_id IS NULL) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'adjuntos: debe pertenecer a una actividad o a una publicacion (solo una)';
  END IF;
END$$

DELIMITER ;

-- ---------------------------------------------------------------------
-- Vistas: consultas frecuentes sin repetir JOINs en la aplicación
-- ---------------------------------------------------------------------

-- Cursada completa: aula + materia + profesores + horarios + temas + exámenes
-- (6 tablas, 5 JOINs, todos por una sola columna)
CREATE VIEW v_cursadas AS
SELECT  c.id                AS cursada_id,
        i.nombre            AS institucion,
        a.nombre            AS aula,
        a.turno,
        a.anio_lectivo,
        m.nombre            AS materia,
        CONCAT(p.apellido, ', ', p.nombre) AS profesor,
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
JOIN profesores    p ON p.id = c.profesor_id
JOIN instituciones i ON i.id = c.institucion_id;

-- Boletín: notas por alumno y materia
CREATE VIEW v_boletin AS
SELECT  e.id AS estudiante_id,
        CONCAT(e.apellido, ', ', e.nombre) AS estudiante,
        a.nombre  AS aula,
        a.anio_lectivo,
        m.nombre  AS materia,
        n.periodo,
        n.tipo_evaluacion,
        n.valor,
        n.fecha
FROM notas n
JOIN matriculas mt ON mt.id = n.matricula_id
JOIN estudiantes e ON e.id  = mt.estudiante_id
JOIN cursadas   c  ON c.id  = n.cursada_id
JOIN materias   m  ON m.id  = c.materia_id
JOIN aulas      a  ON a.id  = n.aula_id;

-- Agenda de un docente: eventos nacionales + de sus instituciones + personales
CREATE VIEW v_agenda_profesor AS
SELECT p.id AS profesor_id,
       ev.id AS evento_id, ev.ambito, ev.institucion_id, ev.tipo,
       ev.titulo, ev.descripcion, ev.fecha_inicio, ev.fecha_fin
FROM profesores p
JOIN eventos ev
  ON  ev.ambito = 'nacional'
  OR (ev.ambito = 'personal'      AND ev.profesor_id = p.id)
  OR (ev.ambito = 'institucional' AND ev.institucion_id IN
        (SELECT ip.institucion_id FROM institucion_profesor ip WHERE ip.profesor_id = p.id));
