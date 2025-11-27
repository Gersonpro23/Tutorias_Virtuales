/*
  # Agregar columna de tema a usuarios
  
  ## Cambios
  
  1. Agregar columna `theme_color` a la tabla `usuarios`
     - Tipo: text
     - Default: 'red'
     - Permite personalizar el color de la interfaz por usuario
  
  ## Notas
  - Los usuarios pueden elegir entre diferentes colores para personalizar su experiencia
*/

-- Agregar columna theme_color si no existe
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'usuarios' AND column_name = 'theme_color'
  ) THEN
    ALTER TABLE usuarios ADD COLUMN theme_color text DEFAULT 'red';
  END IF;
END $$;