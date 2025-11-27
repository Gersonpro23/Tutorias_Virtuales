/*
  # Sistema de Tutorías Virtuales - Migración Completa

  1. Tablas Principales
    - `profiles` - Perfiles de usuarios (admin, teacher, student)
    - `subjects` - Materias disponibles
    - `teacher_subjects` - Relación profesor-materia
    - `teacher_availability` - Horarios disponibles de profesores
    - `tutoring_requests` - Solicitudes de tutoría
    - `tutoring_sessions` - Sesiones programadas
    - `session_attendance` - Registro de asistencia
    - `session_evaluations` - Evaluaciones de progreso
    - `messages` - Sistema de mensajería
    - `notifications` - Notificaciones del sistema

  2. Características
    - IDs simples secuenciales (1, 2, 3...)
    - Seguridad RLS habilitada
    - Políticas de acceso por roles
    - Datos iniciales incluidos
    - Triggers para timestamps automáticos
*/

-- Función para actualizar updated_at automáticamente
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Tabla de perfiles de usuario
CREATE TABLE IF NOT EXISTS profiles (
  id SERIAL PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE NOT NULL,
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

-- Índices para profiles
CREATE INDEX IF NOT EXISTS idx_profiles_user_id ON profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON profiles(role);

-- RLS para profiles
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can read all profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Admins can insert profiles"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- Trigger para updated_at en profiles
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Tabla de materias
CREATE TABLE IF NOT EXISTS subjects (
  id SERIAL PRIMARY KEY,
  name text UNIQUE NOT NULL,
  description text,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- RLS para subjects
ALTER TABLE subjects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Everyone can read subjects"
  ON subjects FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins can manage subjects"
  ON subjects FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- Tabla de relación profesor-materia
CREATE TABLE IF NOT EXISTS teacher_subjects (
  id SERIAL PRIMARY KEY,
  teacher_id integer REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  subject_id integer REFERENCES subjects(id) ON DELETE CASCADE NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(teacher_id, subject_id)
);

-- Índices para teacher_subjects
CREATE INDEX IF NOT EXISTS idx_teacher_subjects_teacher_id ON teacher_subjects(teacher_id);
CREATE INDEX IF NOT EXISTS idx_teacher_subjects_subject_id ON teacher_subjects(subject_id);

-- RLS para teacher_subjects
ALTER TABLE teacher_subjects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Everyone can read teacher subjects"
  ON teacher_subjects FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Teachers can manage own subjects"
  ON teacher_subjects FOR ALL
  TO authenticated
  USING (
    teacher_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Admins can manage teacher subjects"
  ON teacher_subjects FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- Tabla de disponibilidad de profesores
CREATE TABLE IF NOT EXISTS teacher_availability (
  id SERIAL PRIMARY KEY,
  teacher_id integer REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  day_of_week integer NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6),
  start_time time NOT NULL,
  end_time time NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  CHECK (start_time < end_time)
);

-- Índices para teacher_availability
CREATE INDEX IF NOT EXISTS idx_teacher_availability_teacher_id ON teacher_availability(teacher_id);

-- RLS para teacher_availability
ALTER TABLE teacher_availability ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Everyone can read teacher availability"
  ON teacher_availability FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Teachers can manage own availability"
  ON teacher_availability FOR ALL
  TO authenticated
  USING (
    teacher_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
  );

-- Tabla de solicitudes de tutoría
CREATE TABLE IF NOT EXISTS tutoring_requests (
  id SERIAL PRIMARY KEY,
  student_id integer REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  teacher_id integer REFERENCES profiles(id) ON DELETE SET NULL,
  subject_id integer REFERENCES subjects(id) ON DELETE CASCADE NOT NULL,
  topic text NOT NULL,
  description text,
  preferred_date date,
  preferred_time time,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  admin_notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Índices para tutoring_requests
CREATE INDEX IF NOT EXISTS idx_tutoring_requests_student_id ON tutoring_requests(student_id);
CREATE INDEX IF NOT EXISTS idx_tutoring_requests_teacher_id ON tutoring_requests(teacher_id);
CREATE INDEX IF NOT EXISTS idx_tutoring_requests_status ON tutoring_requests(status);

-- RLS para tutoring_requests
ALTER TABLE tutoring_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Students can read own requests"
  ON tutoring_requests FOR SELECT
  TO authenticated
  USING (
    student_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Students can create requests"
  ON tutoring_requests FOR INSERT
  TO authenticated
  WITH CHECK (
    student_id IN (
      SELECT id FROM profiles 
      WHERE user_id = auth.uid() AND role = 'student'
    )
  );

CREATE POLICY "Teachers can read assigned requests"
  ON tutoring_requests FOR SELECT
  TO authenticated
  USING (
    teacher_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Admins can manage all requests"
  ON tutoring_requests FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- Trigger para updated_at en tutoring_requests
CREATE TRIGGER update_tutoring_requests_updated_at
  BEFORE UPDATE ON tutoring_requests
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Tabla de sesiones de tutoría
CREATE TABLE IF NOT EXISTS tutoring_sessions (
  id SERIAL PRIMARY KEY,
  request_id integer REFERENCES tutoring_requests(id) ON DELETE SET NULL,
  student_id integer REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  teacher_id integer REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  subject_id integer REFERENCES subjects(id) ON DELETE CASCADE NOT NULL,
  topic text NOT NULL,
  description text,
  scheduled_date date NOT NULL,
  scheduled_time time NOT NULL,
  duration_minutes integer DEFAULT 60,
  status text DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled', 'no_show')),
  meeting_link text,
  session_notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Índices para tutoring_sessions
CREATE INDEX IF NOT EXISTS idx_tutoring_sessions_student_id ON tutoring_sessions(student_id);
CREATE INDEX IF NOT EXISTS idx_tutoring_sessions_teacher_id ON tutoring_sessions(teacher_id);
CREATE INDEX IF NOT EXISTS idx_tutoring_sessions_scheduled_date ON tutoring_sessions(scheduled_date);

-- RLS para tutoring_sessions
ALTER TABLE tutoring_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own sessions"
  ON tutoring_sessions FOR SELECT
  TO authenticated
  USING (
    student_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    ) OR teacher_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Admins can manage all sessions"
  ON tutoring_sessions FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- Trigger para updated_at en tutoring_sessions
CREATE TRIGGER update_tutoring_sessions_updated_at
  BEFORE UPDATE ON tutoring_sessions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Tabla de asistencia a sesiones
CREATE TABLE IF NOT EXISTS session_attendance (
  id SERIAL PRIMARY KEY,
  session_id integer REFERENCES tutoring_sessions(id) ON DELETE CASCADE NOT NULL,
  student_attended boolean DEFAULT false,
  teacher_attended boolean DEFAULT false,
  attendance_notes text,
  recorded_by integer REFERENCES profiles(id) ON DELETE SET NULL,
  recorded_at timestamptz DEFAULT now()
);

-- RLS para session_attendance
ALTER TABLE session_attendance ENABLE ROW LEVEL SECURITY;

-- Tabla de evaluaciones de sesiones
CREATE TABLE IF NOT EXISTS session_evaluations (
  id SERIAL PRIMARY KEY,
  session_id integer REFERENCES tutoring_sessions(id) ON DELETE CASCADE NOT NULL,
  student_id integer REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  teacher_id integer REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  progress_score integer CHECK (progress_score >= 1 AND progress_score <= 5),
  teacher_comments text,
  student_understanding text,
  areas_to_improve text,
  homework_assigned text,
  next_session_recommendations text,
  created_at timestamptz DEFAULT now()
);

-- RLS para session_evaluations
ALTER TABLE session_evaluations ENABLE ROW LEVEL SECURITY;

-- Tabla de mensajes
CREATE TABLE IF NOT EXISTS messages (
  id SERIAL PRIMARY KEY,
  sender_id integer REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  receiver_id integer REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  content text NOT NULL,
  is_read boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Índices para messages
CREATE INDEX IF NOT EXISTS idx_messages_sender_id ON messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_receiver_id ON messages(receiver_id);

-- RLS para messages
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own messages"
  ON messages FOR SELECT
  TO authenticated
  USING (
    sender_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    ) OR receiver_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can send messages"
  ON messages FOR INSERT
  TO authenticated
  WITH CHECK (
    sender_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update own messages"
  ON messages FOR UPDATE
  TO authenticated
  USING (
    receiver_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
  );

-- Tabla de notificaciones
CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  user_id integer REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  type text DEFAULT 'info' CHECK (type IN ('info', 'success', 'warning', 'error')),
  is_read boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Índices para notifications
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON notifications(is_read);

-- RLS para notifications
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own notifications"
  ON notifications FOR SELECT
  TO authenticated
  USING (
    user_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update own notifications"
  ON notifications FOR UPDATE
  TO authenticated
  USING (
    user_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
  );

-- Insertar datos iniciales de materias
INSERT INTO subjects (name, description) VALUES
  ('Matemáticas', 'Álgebra, geometría, cálculo y estadística'),
  ('Física', 'Mecánica, termodinámica, electromagnetismo'),
  ('Química', 'Química orgánica, inorgánica y analítica'),
  ('Biología', 'Biología celular, genética y ecología'),
  ('Historia', 'Historia universal y nacional'),
  ('Geografía', 'Geografía física y humana'),
  ('Literatura', 'Literatura clásica y contemporánea'),
  ('Inglés', 'Gramática, conversación y comprensión'),
  ('Filosofía', 'Lógica, ética y filosofía contemporánea'),
  ('Informática', 'Programación, bases de datos y sistemas')
ON CONFLICT (name) DO NOTHING;