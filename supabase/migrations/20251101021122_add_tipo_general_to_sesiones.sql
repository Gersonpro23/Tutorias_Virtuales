/*
  # Agregar campo tipo_general a sesiones

  1. Cambios en tabla `sesiones`
    - Agregar columna `tipo_general` (text)
      - Valores permitidos: 'General' (sesiones normales grupales) o 'Tutoría' (tutorías individuales)
      - Default: 'General'
      - NOT NULL para asegurar integridad
  
  2. Propósito
    - Diferenciar claramente entre sesiones grupales normales y tutorías individuales
    - Facilitar filtrado en reportes y paneles
    - Complementa el campo `es_tutoria` con una clasificación más explícita
  
  3. Lógica de uso
    - `tipo_general = 'General'` → Sesiones normales programadas desde módulo Sesiones
    - `tipo_general = 'Tutoría'` → Tutorías individuales programadas desde Solicitudes de Tutorías
  
  4. Seguridad
    - No se requieren cambios en RLS (las políticas existentes cubren este campo)
*/

-- Agregar columna tipo_general con constraint
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sesiones' AND column_name = 'tipo_general'
  ) THEN
    ALTER TABLE sesiones 
    ADD COLUMN tipo_general text DEFAULT 'General' NOT NULL
    CHECK (tipo_general IN ('General', 'Tutoría'));
  END IF;
END $$;

-- Actualizar sesiones existentes que son tutorías
UPDATE sesiones 
SET tipo_general = 'Tutoría' 
WHERE es_tutoria = true;

-- Crear índice para mejorar el rendimiento de búsquedas por tipo
CREATE INDEX IF NOT EXISTS idx_sesiones_tipo_general ON sesiones(tipo_general);