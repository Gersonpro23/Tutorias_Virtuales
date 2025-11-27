/*
  # Sistema de Tutorías Virtuales - Schema Completo

  1. Tablas principales
    - `profiles` - Perfiles de usuarios con roles
    - `subjects` - Materias disponibles
    - `teacher_subjects` - Relación profesor-materias
    - `teacher_availability` - Horarios disponibles de profesores
    - `tutoring_requests` - Solicitudes de tutorías
    - `tutoring_sessions` - Sesiones de tutoría confirmadas
    - `session_attendance` - Registro de asistencia
    - `session_evaluations` - Evaluaciones de progreso
    - `messages` - Sistema de chat
    - `notifications` - Notificaciones del sistema

  2. Seguridad
    - Habilitar RLS en todas las tablas
    - Políticas específicas por rol
    - Restricciones de acceso por usuario
*/

-- Tabla de perfiles de usuarios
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
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Tabla de materias
CREATE TABLE IF NOT EXISTS subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  created_at timestamptz DEFAULT now()
);

-- Relación profesor-materias
CREATE TABLE IF NOT EXISTS teacher_subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  subject_id uuid REFERENCES subjects(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE(teacher_id, subject_id)
);

-- Disponibilidad de horarios de profesores
CREATE TABLE IF NOT EXISTS teacher_availability (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  day_of_week integer NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6),
  start_time time NOT NULL,
  end_time time NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- Solicitudes de tutorías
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

-- Sesiones de tutoría confirmadas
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

-- Registro de asistencia
CREATE TABLE IF NOT EXISTS session_attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid REFERENCES tutoring_sessions(id) ON DELETE CASCADE,
  student_attended boolean DEFAULT false,
  teacher_attended boolean DEFAULT false,
  attendance_notes text,
  recorded_by uuid REFERENCES profiles(id),
  recorded_at timestamptz DEFAULT now()
);

-- Evaluaciones de progreso
CREATE TABLE IF NOT EXISTS session_evaluations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid REFERENCES tutoring_sessions(id) ON DELETE CASCADE,
  student_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  teacher_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  progress_score integer CHECK (progress_score >= 1 AND progress_score <= 5),
  teacher_comments text,
  student_understanding text,
  areas_to_improve text,
  created_at timestamptz DEFAULT now()
);

-- Sistema de mensajes/chat
CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  receiver_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  content text NOT NULL,
  is_read boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Notificaciones
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  message text NOT NULL,
  type text DEFAULT 'info' CHECK (type IN ('info', 'success', 'warning', 'error')),
  is_read boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Habilitar RLS en todas las tablas
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE teacher_subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE teacher_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE tutoring_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE tutoring_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Políticas RLS para profiles
CREATE POLICY "Users can read own profile"
  ON profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update own profile"
  ON profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

-- Política para que los usuarios puedan ver otros perfiles (necesario para el sistema)
CREATE POLICY "Users can read other profiles for app functionality"
  ON profiles
  FOR SELECT
  TO authenticated
  USING (true);

-- Políticas para subjects
CREATE POLICY "Anyone can read subjects"
  ON subjects
  FOR SELECT
  TO authenticated
  USING (true);

-- Políticas para teacher_subjects
CREATE POLICY "Anyone can read teacher subjects"
  ON teacher_subjects
  FOR SELECT
  TO authenticated
  USING (true);

-- Políticas para teacher_availability
CREATE POLICY "Anyone can read teacher availability"
  ON teacher_availability
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Teachers can manage their availability"
  ON teacher_availability
  FOR ALL
  TO authenticated
  USING (teacher_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Políticas para tutoring_requests
CREATE POLICY "Users can read relevant requests"
  ON tutoring_requests
  FOR SELECT
  TO authenticated
  USING (
    student_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
    OR teacher_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
    OR EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "Students can create requests"
  ON tutoring_requests
  FOR INSERT
  TO authenticated
  WITH CHECK (student_id IN (SELECT id FROM profiles WHERE user_id = auth.uid() AND role = 'student'));

CREATE POLICY "Teachers can update their requests"
  ON tutoring_requests
  FOR UPDATE
  TO authenticated
  USING (teacher_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Políticas similares para las demás tablas
CREATE POLICY "Users can read relevant sessions"
  ON tutoring_sessions
  FOR SELECT
  TO authenticated
  USING (
    student_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
    OR teacher_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
    OR EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "Users can read relevant messages"
  ON messages
  FOR SELECT
  TO authenticated
  USING (
    sender_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
    OR receiver_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can send messages"
  ON messages
  FOR INSERT
  TO authenticated
  WITH CHECK (sender_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

CREATE POLICY "Users can read own notifications"
  ON notifications
  FOR SELECT
  TO authenticated
  USING (user_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Insertar datos de prueba
INSERT INTO subjects (name, description) VALUES
('Matemáticas', 'Álgebra, Geometría, Cálculo'),
('Ciencias', 'Física, Química, Biología'),
('Lengua y Literatura', 'Gramática, Redacción, Literatura'),
('Historia', 'Historia Universal y Nacional'),
('Inglés', 'Gramática, Conversación, Comprensión');

-- Usuarios de prueba (estos se crearán mediante la aplicación)