-- Domicilio separado para completar los campos del formulario de declaración.
ALTER TABLE profesores
  ADD COLUMN domicilio_numero VARCHAR(20) NULL,
  ADD COLUMN localidad VARCHAR(100) NULL,
  ADD COLUMN provincia VARCHAR(100) NULL;
