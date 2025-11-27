/*
  # Agregar campos de tutoría a sesiones

  1. Cambios en tabla `sesiones`
    - Agregar columna `es_tutoria` (boolean, default false)
      - Indica si la sesión es una tutoría individual
    - Agregar columna `solicitud_tutoria_id` (integer, nullable)
      - Referencia a la solicitud de tutoría que originó esta sesión
      - Foreign key a `tutorias_solicitudes.id`
  
  2. Seguridad
    - No se requieren cambios en RLS ya que las políticas existentes cubren estos casos
  
  3. Notas importantes
    - Las sesiones normales tendrán `es_tutoria = false`
    - Las tutorías virtuales tendrán `es_tutoria = true`
    - Solo las tutorías tendrán un valor en `solicitud_tutoria_id`
*/

-- Agregar columna es_tutoria
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sesiones' AND column_name = 'es_tutoria'
  ) THEN
    ALTER TABLE sesiones ADD COLUMN es_tutoria boolean DEFAULT false NOT NULL;
  END IF;
END $$;

-- Agregar columna solicitud_tutoria_id
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sesiones' AND column_name = 'solicitud_tutoria_id'
  ) THEN
    ALTER TABLE sesiones ADD COLUMN solicitud_tutoria_id integer;
  END IF;
END $$;

-- Agregar foreign key constraint si no existe
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'sesiones_solicitud_tutoria_id_fkey'
    AND table_name = 'sesiones'
  ) THEN
    ALTER TABLE sesiones
    ADD CONSTRAINT sesiones_solicitud_tutoria_id_fkey
    FOREIGN KEY (solicitud_tutoria_id)
    REFERENCES tutorias_solicitudes(id)
    ON DELETE SET NULL;
  END IF;
END $$;

-- Crear índice para mejorar el rendimiento de búsquedas
CREATE INDEX IF NOT EXISTS idx_sesiones_es_tutoria ON sesiones(es_tutoria);
CREATE INDEX IF NOT EXISTS idx_sesiones_solicitud_tutoria_id ON sesiones(solicitud_tutoria_id);