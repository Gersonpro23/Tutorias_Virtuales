/*
  # Limpiar base de datos - Solo tablas necesarias

  1. Eliminar tablas innecesarias
    - Elimina tablas duplicadas y no utilizadas
    - Mantiene solo las tablas esenciales para cada módulo

  2. Tablas que se mantienen por módulo:
    
    **Autenticación:**
    - usuarios_login (DNI, contraseña, rol, primera_vez)
    - roles (id, nombre)
    
    **Gestión de Usuarios:**
    - profesores (datos completos de profesores)
    - alumnos (datos completos de estudiantes)
    - aulas (grados y secciones)
    
    **Sistema de Tutorías:**
    - subjects (materias disponibles)
    - teacher_subjects (relación profesor-materia)
    - teacher_availability (horarios de profesores)
    - tutoring_requests (solicitudes de tutoría)
    - tutoring_sessions (sesiones programadas)
    - session_evaluations (evaluaciones de progreso)
    
    **Comunicación:**
    - messages (sistema de chat)
    - notifications (notificaciones)

  3. Tablas eliminadas:
    - profiles (duplicada con profesores/alumnos)
    - session_attendance (redundante)
    - cursos (duplicada con subjects)
    - alumno_curso (redundante)
    - profesor_aula (redundante)
    - usuarios (duplicada con usuarios_login)
    - grados (redundante con aulas)
    - secciones (redundante con aulas)
    - alumnoaula (redundante)
    - profesorcursoaula (redundante)
*/

-- Eliminar tablas innecesarias
DROP TABLE IF EXISTS profiles CASCADE;
DROP TABLE IF EXISTS session_attendance CASCADE;
DROP TABLE IF EXISTS cursos CASCADE;
DROP TABLE IF EXISTS alumno_curso CASCADE;
DROP TABLE IF EXISTS profesor_aula CASCADE;
DROP TABLE IF EXISTS usuarios CASCADE;
DROP TABLE IF EXISTS grados CASCADE;
DROP TABLE IF EXISTS secciones CASCADE;
DROP TABLE IF EXISTS alumnoaula CASCADE;
DROP TABLE IF EXISTS profesorcursoaula CASCADE;

-- Limpiar funciones que ya no se necesitan
DROP FUNCTION IF EXISTS update_updated_at_column() CASCADE;

-- Actualizar tabla usuarios_login para que sea la principal de autenticación
ALTER TABLE usuarios_login 
ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now(),
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

-- Actualizar tabla profesores para incluir campos necesarios
ALTER TABLE profesores 
ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now(),
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now(),
ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;

-- Actualizar tabla alumnos para incluir campos necesarios  
ALTER TABLE alumnos
ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now(),
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now(),
ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;

-- Actualizar referencias en tutoring_requests para usar profesores/alumnos directamente
ALTER TABLE tutoring_requests 
DROP CONSTRAINT IF EXISTS tutoring_requests_student_id_fkey,
DROP CONSTRAINT IF EXISTS tutoring_requests_teacher_id_fkey;

ALTER TABLE tutoring_requests
ADD CONSTRAINT tutoring_requests_student_id_fkey 
  FOREIGN KEY (student_id) REFERENCES alumnos(id) ON DELETE CASCADE,
ADD CONSTRAINT tutoring_requests_teacher_id_fkey 
  FOREIGN KEY (teacher_id) REFERENCES profesores(id) ON DELETE SET NULL;

-- Actualizar referencias en tutoring_sessions
ALTER TABLE tutoring_sessions
DROP CONSTRAINT IF EXISTS tutoring_sessions_student_id_fkey,
DROP CONSTRAINT IF EXISTS tutoring_sessions_teacher_id_fkey;

ALTER TABLE tutoring_sessions
ADD CONSTRAINT tutoring_sessions_student_id_fkey 
  FOREIGN KEY (student_id) REFERENCES alumnos(id) ON DELETE CASCADE,
ADD CONSTRAINT tutoring_sessions_teacher_id_fkey 
  FOREIGN KEY (teacher_id) REFERENCES profesores(id) ON DELETE CASCADE;

-- Actualizar referencias en session_evaluations
ALTER TABLE session_evaluations
DROP CONSTRAINT IF EXISTS session_evaluations_student_id_fkey,
DROP CONSTRAINT IF EXISTS session_evaluations_teacher_id_fkey;

ALTER TABLE session_evaluations
ADD CONSTRAINT session_evaluations_student_id_fkey 
  FOREIGN KEY (student_id) REFERENCES alumnos(id) ON DELETE CASCADE,
ADD CONSTRAINT session_evaluations_teacher_id_fkey 
  FOREIGN KEY (teacher_id) REFERENCES profesores(id) ON DELETE CASCADE;

-- Actualizar referencias en teacher_subjects
ALTER TABLE teacher_subjects
DROP CONSTRAINT IF EXISTS teacher_subjects_teacher_id_fkey;

ALTER TABLE teacher_subjects
ADD CONSTRAINT teacher_subjects_teacher_id_fkey 
  FOREIGN KEY (teacher_id) REFERENCES profesores(id) ON DELETE CASCADE;

-- Actualizar referencias en teacher_availability
ALTER TABLE teacher_availability
DROP CONSTRAINT IF EXISTS teacher_availability_teacher_id_fkey;

ALTER TABLE teacher_availability
ADD CONSTRAINT teacher_availability_teacher_id_fkey 
  FOREIGN KEY (teacher_id) REFERENCES profesores(id) ON DELETE CASCADE;

-- Actualizar referencias en messages
ALTER TABLE messages
DROP CONSTRAINT IF EXISTS messages_sender_id_fkey,
DROP CONSTRAINT IF EXISTS messages_receiver_id_fkey;

-- Agregar columna para identificar el tipo de usuario en messages
ALTER TABLE messages
ADD COLUMN IF NOT EXISTS sender_type TEXT CHECK (sender_type IN ('profesor', 'alumno')),
ADD COLUMN IF NOT EXISTS receiver_type TEXT CHECK (receiver_type IN ('profesor', 'alumno'));

-- Actualizar referencias en notifications
ALTER TABLE notifications
DROP CONSTRAINT IF EXISTS notifications_user_id_fkey;

-- Agregar columna para identificar el tipo de usuario en notifications
ALTER TABLE notifications
ADD COLUMN IF NOT EXISTS user_type TEXT CHECK (user_type IN ('profesor', 'alumno'));

-- Deshabilitar RLS en todas las tablas para simplificar
ALTER TABLE subjects DISABLE ROW LEVEL SECURITY;
ALTER TABLE teacher_subjects DISABLE ROW LEVEL SECURITY;
ALTER TABLE teacher_availability DISABLE ROW LEVEL SECURITY;
ALTER TABLE tutoring_requests DISABLE ROW LEVEL SECURITY;
ALTER TABLE tutoring_sessions DISABLE ROW LEVEL SECURITY;
ALTER TABLE session_evaluations DISABLE ROW LEVEL SECURITY;
ALTER TABLE messages DISABLE ROW LEVEL SECURITY;
ALTER TABLE notifications DISABLE ROW LEVEL SECURITY;

-- Eliminar todas las políticas RLS
DROP POLICY IF EXISTS "Everyone can read subjects" ON subjects;
DROP POLICY IF EXISTS "Admins can manage subjects" ON subjects;
DROP POLICY IF EXISTS "Everyone can read teacher subjects" ON teacher_subjects;
DROP POLICY IF EXISTS "Admins can manage teacher subjects" ON teacher_subjects;
DROP POLICY IF EXISTS "Teachers can manage own subjects" ON teacher_subjects;
DROP POLICY IF EXISTS "Everyone can read teacher availability" ON teacher_availability;
DROP POLICY IF EXISTS "Teachers can manage own availability" ON teacher_availability;
DROP POLICY IF EXISTS "Admins can manage all requests" ON tutoring_requests;
DROP POLICY IF EXISTS "Students can create requests" ON tutoring_requests;
DROP POLICY IF EXISTS "Students can read own requests" ON tutoring_requests;
DROP POLICY IF EXISTS "Teachers can read assigned requests" ON tutoring_requests;
DROP POLICY IF EXISTS "Admins can manage all sessions" ON tutoring_sessions;
DROP POLICY IF EXISTS "Users can read own sessions" ON tutoring_sessions;
DROP POLICY IF EXISTS "Users can read own messages" ON messages;
DROP POLICY IF EXISTS "Users can send messages" ON messages;
DROP POLICY IF EXISTS "Users can update own messages" ON messages;
DROP POLICY IF EXISTS "Users can read own notifications" ON notifications;
DROP POLICY IF EXISTS "Users can update own notifications" ON notifications;

-- Insertar datos de prueba básicos
INSERT INTO roles (id, nombre) VALUES 
(1, 'Administrador'),
(2, 'Profesor'), 
(3, 'Estudiante')
ON CONFLICT (id) DO NOTHING;

-- Usuario administrador
INSERT INTO usuarios_login (id, dni, password, rol_id, primera_vez) VALUES 
(1, '12345678', NULL, 1, true)
ON CONFLICT (dni) DO NOTHING;

-- Algunas materias básicas
INSERT INTO subjects (name, description) VALUES 
('Matemáticas', 'Matemáticas básicas y avanzadas'),
('Comunicación', 'Lenguaje y comunicación'),
('Ciencias', 'Ciencias naturales'),
('Historia', 'Historia y ciencias sociales'),
('Inglés', 'Idioma inglés')
ON CONFLICT (name) DO NOTHING;

-- Aula de ejemplo
INSERT INTO aulas (grado, seccion) VALUES 
('1ro', 'A'),
('2do', 'A'),
('3ro', 'A')
ON CONFLICT (grado, seccion) DO NOTHING;