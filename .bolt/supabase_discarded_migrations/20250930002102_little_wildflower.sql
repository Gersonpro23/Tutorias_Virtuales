/*
  # Insertar datos de prueba

  1. Materias básicas
  2. Perfiles de usuarios (admin, profesores, estudiantes)
  3. Relaciones profesor-materia
  4. Disponibilidad de profesores
  5. Solicitudes y sesiones de ejemplo
*/

-- Insertar materias
INSERT INTO subjects (id, name, description) VALUES
  ('550e8400-e29b-41d4-a716-446655440001', 'Matemáticas', 'Álgebra, geometría y cálculo'),
  ('550e8400-e29b-41d4-a716-446655440002', 'Comunicación', 'Lenguaje y literatura'),
  ('550e8400-e29b-41d4-a716-446655440003', 'Ciencias', 'Física, química y biología'),
  ('550e8400-e29b-41d4-a716-446655440004', 'Historia', 'Historia del Perú y universal'),
  ('550e8400-e29b-41d4-a716-446655440005', 'Inglés', 'Idioma inglés'),
  ('550e8400-e29b-41d4-a716-446655440006', 'Computación', 'Informática y programación')
ON CONFLICT (id) DO NOTHING;

-- Insertar perfil administrador
INSERT INTO profiles (id, email, full_name, role, dni, password_hash) VALUES
  ('550e8400-e29b-41d4-a716-446655440100', 'admin@test.com', 'Administrador Sistema', 'admin', '12345678', 'admin123')
ON CONFLICT (email) DO NOTHING;

-- Insertar profesores
INSERT INTO profiles (id, email, full_name, role, dni, password_hash, phone) VALUES
  ('550e8400-e29b-41d4-a716-446655440101', 'teacher1@test.com', 'María García López', 'teacher', '20001001', 'teacher123', '987654321'),
  ('550e8400-e29b-41d4-a716-446655440102', 'teacher2@test.com', 'Carlos Rodríguez Pérez', 'teacher', '20001002', 'teacher123', '987654322'),
  ('550e8400-e29b-41d4-a716-446655440103', 'teacher3@test.com', 'Ana Martínez Silva', 'teacher', '20001003', 'teacher123', '987654323'),
  ('550e8400-e29b-41d4-a716-446655440104', 'teacher4@test.com', 'Luis Fernández Torres', 'teacher', '20001004', 'teacher123', '987654324'),
  ('550e8400-e29b-41d4-a716-446655440105', 'teacher5@test.com', 'Carmen Jiménez Ruiz', 'teacher', '20001005', 'teacher123', '987654325'),
  ('550e8400-e29b-41d4-a716-446655440106', 'teacher6@test.com', 'Roberto Sánchez Morales', 'teacher', '20001006', 'teacher123', '987654326')
ON CONFLICT (email) DO NOTHING;

-- Insertar estudiantes
INSERT INTO profiles (id, email, full_name, role, grade, section, dni, password_hash) VALUES
  ('550e8400-e29b-41d4-a716-446655440201', 'student1@test.com', 'Andrea González Vega', 'student', '3ro', 'A', '30001001', 'student123'),
  ('550e8400-e29b-41d4-a716-446655440202', 'student2@test.com', 'Diego Morales Castro', 'student', '3ro', 'A', '30001002', 'student123'),
  ('550e8400-e29b-41d4-a716-446655440203', 'student3@test.com', 'Sofía Herrera Díaz', 'student', '3ro', 'B', '30001003', 'student123'),
  ('550e8400-e29b-41d4-a716-446655440204', 'student4@test.com', 'Mateo Vargas Luna', 'student', '3ro', 'B', '30001004', 'student123'),
  ('550e8400-e29b-41d4-a716-446655440205', 'student5@test.com', 'Valentina Cruz Mendoza', 'student', '3ro', 'C', '30001005', 'student123'),
  ('550e8400-e29b-41d4-a716-446655440206', 'student6@test.com', 'Sebastián Ramos Flores', 'student', '3ro', 'C', '30001006', 'student123'),
  ('550e8400-e29b-41d4-a716-446655440207', 'student7@test.com', 'Isabella Torres Aguilar', 'student', '3ro', 'D', '30001007', 'student123'),
  ('550e8400-e29b-41d4-a716-446655440208', 'student8@test.com', 'Alejandro Paredes Ríos', 'student', '3ro', 'D', '30001008', 'student123')
ON CONFLICT (email) DO NOTHING;

-- Asignar materias a profesores
INSERT INTO teacher_subjects (teacher_id, subject_id) VALUES
  ('550e8400-e29b-41d4-a716-446655440101', '550e8400-e29b-41d4-a716-446655440001'), -- María - Matemáticas
  ('550e8400-e29b-41d4-a716-446655440102', '550e8400-e29b-41d4-a716-446655440002'), -- Carlos - Comunicación
  ('550e8400-e29b-41d4-a716-446655440103', '550e8400-e29b-41d4-a716-446655440003'), -- Ana - Ciencias
  ('550e8400-e29b-41d4-a716-446655440104', '550e8400-e29b-41d4-a716-446655440004'), -- Luis - Historia
  ('550e8400-e29b-41d4-a716-446655440105', '550e8400-e29b-41d4-a716-446655440005'), -- Carmen - Inglés
  ('550e8400-e29b-41d4-a716-446655440106', '550e8400-e29b-41d4-a716-446655440006')  -- Roberto - Computación
ON CONFLICT (teacher_id, subject_id) DO NOTHING;

-- Crear disponibilidad para profesores (Lunes a Viernes, 2:00 PM - 6:00 PM)
INSERT INTO teacher_availability (teacher_id, day_of_week, start_time, end_time) 
SELECT teacher_id, day_num, '14:00'::time, '18:00'::time
FROM (
  SELECT id as teacher_id FROM profiles WHERE role = 'teacher'
) teachers
CROSS JOIN (
  SELECT generate_series(1, 5) as day_num -- Lunes a Viernes
) days
ON CONFLICT DO NOTHING;

-- Insertar algunas solicitudes de tutoría
INSERT INTO tutoring_requests (student_id, teacher_id, subject_id, topic, description, preferred_date, preferred_time, status) VALUES
  ('550e8400-e29b-41d4-a716-446655440201', '550e8400-e29b-41d4-a716-446655440101', '550e8400-e29b-41d4-a716-446655440001', 'Ecuaciones cuadráticas', 'Necesito ayuda con la resolución de ecuaciones de segundo grado', '2024-01-15', '15:00', 'pending'),
  ('550e8400-e29b-41d4-a716-446655440203', '550e8400-e29b-41d4-a716-446655440102', '550e8400-e29b-41d4-a716-446655440002', 'Análisis literario', 'Ayuda con el análisis de textos narrativos', '2024-01-16', '16:00', 'approved'),
  ('550e8400-e29b-41d4-a716-446655440205', '550e8400-e29b-41d4-a716-446655440103', '550e8400-e29b-41d4-a716-446655440003', 'Química orgánica', 'Conceptos básicos de química orgánica', '2024-01-17', '15:30', 'pending')
ON CONFLICT DO NOTHING;

-- Insertar algunas sesiones programadas
INSERT INTO tutoring_sessions (student_id, teacher_id, subject_id, topic, scheduled_date, scheduled_time, status) VALUES
  ('550e8400-e29b-41d4-a716-446655440203', '550e8400-e29b-41d4-a716-446655440102', '550e8400-e29b-41d4-a716-446655440002', 'Análisis literario', '2024-01-16', '16:00', 'scheduled'),
  ('550e8400-e29b-41d4-a716-446655440201', '550e8400-e29b-41d4-a716-446655440101', '550e8400-e29b-41d4-a716-446655440001', 'Álgebra básica', '2024-01-10', '15:00', 'completed'),
  ('550e8400-e29b-41d4-a716-446655440207', '550e8400-e29b-41d4-a716-446655440104', '550e8400-e29b-41d4-a716-446655440004', 'Historia del Perú', '2024-01-18', '14:30', 'scheduled')
ON CONFLICT DO NOTHING;

-- Insertar algunos mensajes de ejemplo
INSERT INTO messages (sender_id, receiver_id, content) VALUES
  ('550e8400-e29b-41d4-a716-446655440201', '550e8400-e29b-41d4-a716-446655440101', 'Hola profesora, ¿podríamos revisar los ejercicios de la clase pasada?'),
  ('550e8400-e29b-41d4-a716-446655440101', '550e8400-e29b-41d4-a716-446655440201', 'Por supuesto Andrea, podemos programar una sesión para mañana.'),
  ('550e8400-e29b-41d4-a716-446655440203', '550e8400-e29b-41d4-a716-446655440102', 'Profesor, tengo dudas sobre el análisis del último texto que vimos.'),
  ('550e8400-e29b-41d4-a716-446655440102', '550e8400-e29b-41d4-a716-446655440203', 'Perfecto Sofía, en nuestra próxima sesión lo revisamos detalladamente.')
ON CONFLICT DO NOTHING;

-- Insertar notificaciones de ejemplo
INSERT INTO notifications (user_id, title, message, type) VALUES
  ('550e8400-e29b-41d4-a716-446655440201', 'Sesión programada', 'Tu sesión de matemáticas está programada para mañana a las 3:00 PM', 'info'),
  ('550e8400-e29b-41d4-a716-446655440203', 'Solicitud aprobada', 'Tu solicitud de tutoría en comunicación ha sido aprobada', 'success'),
  ('550e8400-e29b-41d4-a716-446655440101', 'Nueva solicitud', 'Tienes una nueva solicitud de tutoría pendiente', 'warning')
ON CONFLICT DO NOTHING;