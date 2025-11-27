/*
  # Sistema de Gestión Académica y Evaluaciones
  
  ## Nuevas Tablas
  
  ### 1. evaluaciones
  - `id` (serial, primary key) - ID único de la evaluación
  - `nombre` (text) - Nombre de la evaluación
  - `descripcion` (text) - Descripción de la evaluación
  - `materia_id` (int) - Referencia a materias
  - `grado_id` (int) - Referencia a grados
  - `tipo` (text) - Tipo de evaluación (examen, tarea, proyecto, participación)
  - `puntaje_maximo` (numeric) - Puntaje máximo posible
  - `fecha_creacion` (timestamptz) - Fecha de creación
  - `created_by` (uuid) - Usuario que creó la evaluación
  
  ### 2. calificaciones
  - `id` (serial, primary key) - ID único de la calificación
  - `evaluacion_id` (int) - Referencia a evaluaciones
  - `alumno_id` (uuid) - Referencia a alumnos
  - `puntaje` (numeric) - Puntaje obtenido
  - `comentarios` (text) - Comentarios del docente
  - `fecha_calificacion` (timestamptz) - Fecha de calificación
  - `calificado_por` (uuid) - Docente que calificó
  
  ### 3. asistencias
  - `id` (serial, primary key) - ID único
  - `alumno_id` (uuid) - Referencia a alumnos
  - `materia_id` (int) - Referencia a materias
  - `fecha` (date) - Fecha de la asistencia
  - `estado` (text) - Estado (presente, ausente, tardanza, justificado)
  - `observaciones` (text) - Observaciones adicionales
  - `registrado_por` (uuid) - Usuario que registró
  - `created_at` (timestamptz) - Fecha de registro
  
  ### 4. plantillas_evaluacion
  - `id` (serial, primary key) - ID único
  - `nombre` (text) - Nombre de la plantilla
  - `descripcion` (text) - Descripción de la plantilla
  - `tipo` (text) - Tipo de evaluación
  - `estructura` (jsonb) - Estructura de la plantilla (preguntas, secciones, etc)
  - `created_by` (uuid) - Usuario que creó la plantilla
  - `created_at` (timestamptz) - Fecha de creación
  
  ## Seguridad
  - Habilitar RLS en todas las tablas
  - Políticas para usuarios autenticados
*/

-- Tabla de evaluaciones
CREATE TABLE IF NOT EXISTS evaluaciones (
  id serial PRIMARY KEY,
  nombre text NOT NULL,
  descripcion text,
  materia_id int REFERENCES materias(id) ON DELETE CASCADE,
  grado_id int REFERENCES grados(id) ON DELETE CASCADE,
  tipo text NOT NULL CHECK (tipo IN ('examen', 'tarea', 'proyecto', 'participacion', 'otro')),
  puntaje_maximo numeric NOT NULL DEFAULT 100,
  fecha_creacion timestamptz DEFAULT now(),
  created_by uuid REFERENCES usuarios(id) ON DELETE SET NULL
);

-- Tabla de calificaciones
CREATE TABLE IF NOT EXISTS calificaciones (
  id serial PRIMARY KEY,
  evaluacion_id int NOT NULL REFERENCES evaluaciones(id) ON DELETE CASCADE,
  alumno_id uuid NOT NULL REFERENCES alumnos(usuario_id) ON DELETE CASCADE,
  puntaje numeric NOT NULL,
  comentarios text,
  fecha_calificacion timestamptz DEFAULT now(),
  calificado_por uuid REFERENCES docentes(usuario_id) ON DELETE SET NULL
);

-- Tabla de asistencias
CREATE TABLE IF NOT EXISTS asistencias (
  id serial PRIMARY KEY,
  alumno_id uuid NOT NULL REFERENCES alumnos(usuario_id) ON DELETE CASCADE,
  materia_id int NOT NULL REFERENCES materias(id) ON DELETE CASCADE,
  fecha date NOT NULL,
  estado text NOT NULL CHECK (estado IN ('presente', 'ausente', 'tardanza', 'justificado')),
  observaciones text,
  registrado_por uuid REFERENCES usuarios(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(alumno_id, materia_id, fecha)
);

-- Tabla de plantillas de evaluación
CREATE TABLE IF NOT EXISTS plantillas_evaluacion (
  id serial PRIMARY KEY,
  nombre text NOT NULL,
  descripcion text,
  tipo text NOT NULL CHECK (tipo IN ('examen', 'tarea', 'proyecto', 'participacion', 'otro')),
  estructura jsonb NOT NULL DEFAULT '{}',
  created_by uuid REFERENCES usuarios(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);

-- Índices para optimizar consultas
CREATE INDEX IF NOT EXISTS idx_evaluaciones_materia ON evaluaciones(materia_id);
CREATE INDEX IF NOT EXISTS idx_evaluaciones_grado ON evaluaciones(grado_id);
CREATE INDEX IF NOT EXISTS idx_calificaciones_evaluacion ON calificaciones(evaluacion_id);
CREATE INDEX IF NOT EXISTS idx_calificaciones_alumno ON calificaciones(alumno_id);
CREATE INDEX IF NOT EXISTS idx_asistencias_alumno ON asistencias(alumno_id);
CREATE INDEX IF NOT EXISTS idx_asistencias_materia ON asistencias(materia_id);
CREATE INDEX IF NOT EXISTS idx_asistencias_fecha ON asistencias(fecha);

-- Habilitar Row Level Security
ALTER TABLE evaluaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE calificaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE asistencias ENABLE ROW LEVEL SECURITY;
ALTER TABLE plantillas_evaluacion ENABLE ROW LEVEL SECURITY;

-- Políticas RLS para evaluaciones
CREATE POLICY "Usuarios autenticados pueden ver evaluaciones"
  ON evaluaciones FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Usuarios autenticados pueden crear evaluaciones"
  ON evaluaciones FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Usuarios autenticados pueden actualizar evaluaciones"
  ON evaluaciones FOR UPDATE
  TO authenticated
  USING (true);

CREATE POLICY "Usuarios autenticados pueden eliminar evaluaciones"
  ON evaluaciones FOR DELETE
  TO authenticated
  USING (true);

-- Políticas RLS para calificaciones
CREATE POLICY "Usuarios autenticados pueden ver calificaciones"
  ON calificaciones FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Usuarios autenticados pueden crear calificaciones"
  ON calificaciones FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Usuarios autenticados pueden actualizar calificaciones"
  ON calificaciones FOR UPDATE
  TO authenticated
  USING (true);

CREATE POLICY "Usuarios autenticados pueden eliminar calificaciones"
  ON calificaciones FOR DELETE
  TO authenticated
  USING (true);

-- Políticas RLS para asistencias
CREATE POLICY "Usuarios autenticados pueden ver asistencias"
  ON asistencias FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Usuarios autenticados pueden crear asistencias"
  ON asistencias FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Usuarios autenticados pueden actualizar asistencias"
  ON asistencias FOR UPDATE
  TO authenticated
  USING (true);

CREATE POLICY "Usuarios autenticados pueden eliminar asistencias"
  ON asistencias FOR DELETE
  TO authenticated
  USING (true);

-- Políticas RLS para plantillas de evaluación
CREATE POLICY "Usuarios autenticados pueden ver plantillas"
  ON plantillas_evaluacion FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Usuarios autenticados pueden crear plantillas"
  ON plantillas_evaluacion FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Usuarios autenticados pueden actualizar plantillas"
  ON plantillas_evaluacion FOR UPDATE
  TO authenticated
  USING (true);

CREATE POLICY "Usuarios autenticados pueden eliminar plantillas"
  ON plantillas_evaluacion FOR DELETE
  TO authenticated
  USING (true);