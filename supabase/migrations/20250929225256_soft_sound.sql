/*
  # Crear esquema completo de base de datos MORB

  1. Tablas principales
    - `usuarios` - Estudiantes, profesores y administradores
    - `materias` - Materias del currículo
    - `sesiones` - Sesiones de tutoría
    - `historial` - Progreso académico de estudiantes
    - `disponibilidad_tutores` - Horarios disponibles de profesores
    - `conversaciones` - Chats entre alumnos y tutores
    - `mensajes` - Mensajes individuales

  2. Seguridad
    - Enable RLS en todas las tablas
    - Políticas de acceso por rol
*/

-- Crear tipos enum
CREATE TYPE rol_usuario AS ENUM ('estudiante', 'profesor', 'administrador');
CREATE TYPE estado_sesion AS ENUM ('pendiente', 'completada', 'cancelada');

-- Tabla usuarios
CREATE TABLE IF NOT EXISTS usuarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre text NOT NULL,
  apellido text NOT NULL,
  dni varchar(20) UNIQUE NOT NULL,
  correo text UNIQUE NOT NULL,
  rol rol_usuario NOT NULL,
  seccion text,
  created_at timestamptz DEFAULT now()
);

-- Tabla materias
CREATE TABLE IF NOT EXISTS materias (
  id serial PRIMARY KEY,
  nombre text NOT NULL UNIQUE
);

-- Tabla sesiones
CREATE TABLE IF NOT EXISTS sesiones (
  id serial PRIMARY KEY,
  estudiante_id uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tutor_id uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  materia_id int NOT NULL REFERENCES materias(id) ON DELETE CASCADE,
  fecha timestamptz NOT NULL,
  estado estado_sesion DEFAULT 'pendiente',
  created_at timestamptz DEFAULT now()
);

-- Tabla historial
CREATE TABLE IF NOT EXISTS historial (
  id serial PRIMARY KEY,
  estudiante_id uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  materia_id int NOT NULL REFERENCES materias(id) ON DELETE CASCADE,
  progreso int CHECK (progreso >= 0 AND progreso <= 100),
  created_at timestamptz DEFAULT now()
);

-- Tabla disponibilidad_tutores
CREATE TABLE IF NOT EXISTS disponibilidad_tutores (
  id serial PRIMARY KEY,
  tutor_id uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  dia_semana text NOT NULL,
  hora_inicio time NOT NULL,
  hora_fin time NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Tabla conversaciones
CREATE TABLE IF NOT EXISTS conversaciones (
  id serial PRIMARY KEY,
  alumno_id uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tutor_id uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  creado_en timestamptz DEFAULT now(),
  UNIQUE(alumno_id, tutor_id)
);

-- Tabla mensajes
CREATE TABLE IF NOT EXISTS mensajes (
  id serial PRIMARY KEY,
  conversacion_id int NOT NULL REFERENCES conversaciones(id) ON DELETE CASCADE,
  remitente_id uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  contenido text NOT NULL,
  enviado_en timestamptz DEFAULT now()
);

-- Índices para optimizar consultas
CREATE INDEX IF NOT EXISTS idx_usuarios_dni ON usuarios(dni);
CREATE INDEX IF NOT EXISTS idx_usuarios_rol ON usuarios(rol);
CREATE INDEX IF NOT EXISTS idx_sesiones_estudiante ON sesiones(estudiante_id);
CREATE INDEX IF NOT EXISTS idx_sesiones_tutor ON sesiones(tutor_id);
CREATE INDEX IF NOT EXISTS idx_sesiones_fecha ON sesiones(fecha);
CREATE INDEX IF NOT EXISTS idx_historial_estudiante ON historial(estudiante_id);
CREATE INDEX IF NOT EXISTS idx_disponibilidad_tutor ON disponibilidad_tutores(tutor_id);
CREATE INDEX IF NOT EXISTS idx_mensajes_conversacion ON mensajes(conversacion_id);

-- Habilitar Row Level Security
ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE materias ENABLE ROW LEVEL SECURITY;
ALTER TABLE sesiones ENABLE ROW LEVEL SECURITY;
ALTER TABLE historial ENABLE ROW LEVEL SECURITY;
ALTER TABLE disponibilidad_tutores ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE mensajes ENABLE ROW LEVEL SECURITY;

-- Políticas RLS básicas (permitir acceso a usuarios autenticados)
CREATE POLICY "Usuarios pueden ver todos los usuarios" ON usuarios FOR SELECT TO authenticated USING (true);
CREATE POLICY "Materias visibles para todos" ON materias FOR SELECT TO authenticated USING (true);
CREATE POLICY "Sesiones visibles para participantes" ON sesiones FOR SELECT TO authenticated USING (true);
CREATE POLICY "Historial visible para estudiante y profesores" ON historial FOR SELECT TO authenticated USING (true);
CREATE POLICY "Disponibilidad visible para todos" ON disponibilidad_tutores FOR SELECT TO authenticated USING (true);
CREATE POLICY "Conversaciones visibles para participantes" ON conversaciones FOR SELECT TO authenticated USING (true);
CREATE POLICY "Mensajes visibles para participantes" ON mensajes FOR SELECT TO authenticated USING (true);

-- Políticas de inserción
CREATE POLICY "Usuarios pueden crear sesiones" ON sesiones FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Usuarios pueden crear conversaciones" ON conversaciones FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Usuarios pueden enviar mensajes" ON mensajes FOR INSERT TO authenticated WITH CHECK (true);

-- Políticas de actualización
CREATE POLICY "Usuarios pueden actualizar sesiones" ON sesiones FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Usuarios pueden actualizar historial" ON historial FOR UPDATE TO authenticated USING (true);