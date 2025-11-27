/*
  # Crear esquema completo del sistema de tutorías

  1. Tipos de datos personalizados
    - rol_usuario (enum)
    - estado_sesion (enum)

  2. Tablas principales
    - profiles: Perfiles de usuarios con DNI y contraseña
    - subjects: Materias disponibles
    - teacher_subjects: Relación profesor-materia
    - teacher_availability: Disponibilidad de profesores
    - tutoring_requests: Solicitudes de tutoría
    - tutoring_sessions: Sesiones programadas
    - messages: Sistema de mensajería
    - notifications: Notificaciones del sistema

  3. Seguridad
    - RLS habilitado en todas las tablas
    - Políticas de acceso por rol
    - Índices para optimización
*/

-- Crear tipos enum si no existen
DO $$ BEGIN
  CREATE TYPE rol_usuario AS ENUM ('administrador', 'estudiante', 'profesor');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE estado_sesion AS ENUM ('cancelada', 'completada', 'pendiente');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Tabla profiles (actualizada con DNI y password)
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  full_name text NOT NULL,
  role text NOT NULL CHECK (role IN ('admin', 'student', 'teacher')),
  grade text,
  section text,
  specialties text[],
  phone text,
  dni text UNIQUE,
  password_hash text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Tabla subjects
CREATE TABLE IF NOT EXISTS subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  created_at timestamptz DEFAULT now()
);

-- Tabla teacher_subjects
CREATE TABLE IF NOT EXISTS teacher_subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  subject_id uuid REFERENCES subjects(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE(teacher_id, subject_id)
);

-- Tabla teacher_availability
CREATE TABLE IF NOT EXISTS teacher_availability (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  day_of_week integer NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6),
  start_time time NOT NULL,
  end_time time NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- Tabla tutoring_requests
CREATE TABLE IF NOT EXISTS tutoring_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  teacher_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  subject_id uuid REFERENCES subjects(id) ON DELETE CASCADE,
  topic text NOT NULL,
  description text,
  preferred_date date NOT NULL,
  preferred_time time NOT NULL,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Tabla tutoring_sessions
CREATE TABLE IF NOT EXISTS tutoring_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid REFERENCES tutoring_requests(id) ON DELETE CASCADE,
  student_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  teacher_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  subject_id uuid REFERENCES subjects(id) ON DELETE CASCADE,
  topic text NOT NULL,
  scheduled_date date NOT NULL,
  scheduled_time time NOT NULL,
  duration_minutes integer DEFAULT 60,
  status text DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled', 'no_show')),
  meeting_link text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Tabla messages
CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  receiver_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  content text NOT NULL,
  is_read boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Tabla notifications
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  message text NOT NULL,
  type text DEFAULT 'info' CHECK (type IN ('info', 'success', 'warning', 'error')),
  is_read boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Crear índices para optimización
CREATE INDEX IF NOT EXISTS idx_profiles_dni ON profiles(dni);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON profiles(email);
CREATE INDEX IF NOT EXISTS idx_teacher_subjects_teacher ON teacher_subjects(teacher_id);
CREATE INDEX IF NOT EXISTS idx_teacher_availability_teacher ON teacher_availability(teacher_id);
CREATE INDEX IF NOT EXISTS idx_tutoring_requests_student ON tutoring_requests(student_id);
CREATE INDEX IF NOT EXISTS idx_tutoring_requests_teacher ON tutoring_requests(teacher_id);
CREATE INDEX IF NOT EXISTS idx_tutoring_sessions_student ON tutoring_sessions(student_id);
CREATE INDEX IF NOT EXISTS idx_tutoring_sessions_teacher ON tutoring_sessions(teacher_id);
CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_receiver ON messages(receiver_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);

-- Habilitar RLS en todas las tablas
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE teacher_subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE teacher_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE tutoring_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE tutoring_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Políticas RLS para profiles
CREATE POLICY "Users can read other profiles for app functionality" ON profiles
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Users can read own profile" ON profiles
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Users can update own profile" ON profiles
  FOR UPDATE TO authenticated USING (auth.uid() = user_id);

-- Políticas RLS para subjects
CREATE POLICY "Anyone can read subjects" ON subjects
  FOR SELECT TO authenticated USING (true);

-- Políticas RLS para teacher_subjects
CREATE POLICY "Anyone can read teacher subjects" ON teacher_subjects
  FOR SELECT TO authenticated USING (true);

-- Políticas RLS para teacher_availability
CREATE POLICY "Anyone can read teacher availability" ON teacher_availability
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Teachers can manage their availability" ON teacher_availability
  FOR ALL TO authenticated USING (
    teacher_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
  );

-- Políticas RLS para tutoring_requests
CREATE POLICY "Users can read relevant requests" ON tutoring_requests
  FOR SELECT TO authenticated USING (
    student_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()) OR
    teacher_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()) OR
    EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "Students can create requests" ON tutoring_requests
  FOR INSERT TO authenticated WITH CHECK (
    student_id IN (
      SELECT id FROM profiles 
      WHERE user_id = auth.uid() AND role = 'student'
    )
  );

CREATE POLICY "Teachers can update their requests" ON tutoring_requests
  FOR UPDATE TO authenticated USING (
    teacher_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
  );

-- Políticas RLS para tutoring_sessions
CREATE POLICY "Users can read relevant sessions" ON tutoring_sessions
  FOR SELECT TO authenticated USING (
    student_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()) OR
    teacher_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()) OR
    EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.uid() AND role = 'admin')
  );

-- Políticas RLS para messages
CREATE POLICY "Users can read relevant messages" ON messages
  FOR SELECT TO authenticated USING (
    sender_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()) OR
    receiver_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can send messages" ON messages
  FOR INSERT TO authenticated WITH CHECK (
    sender_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
  );

-- Políticas RLS para notifications
CREATE POLICY "Users can read own notifications" ON notifications
  FOR SELECT TO authenticated USING (
    user_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
  );