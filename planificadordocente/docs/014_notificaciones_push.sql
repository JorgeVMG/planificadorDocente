-- Registra un token de Expo por instalación para entregar notificaciones push.
-- La tabla ya viene en el esquema inicial; esto también cubre bases actualizadas
-- desde las migraciones incrementales anteriores.
CREATE TABLE IF NOT EXISTS dispositivos_push (
  id              INT NOT NULL AUTO_INCREMENT,
  usuario_id      INT NOT NULL,
  token           VARCHAR(255) NOT NULL,
  plataforma      ENUM('android', 'ios', 'web') NOT NULL,
  fecha_registro  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY token (token),
  KEY fk_push_usuario (usuario_id),
  CONSTRAINT fk_push_usuario FOREIGN KEY (usuario_id)
    REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB;
