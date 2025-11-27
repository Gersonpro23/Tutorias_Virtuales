# Sistema de Tutorías Virtuales

## Configuración Local

### Opción 1: Supabase (Recomendado)
1. Crear cuenta en [supabase.com](https://supabase.com)
2. Crear nuevo proyecto
3. Copiar credenciales al archivo `.env`:
```env
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=tu-clave-anonima
```
4. Ejecutar las migraciones SQL en el editor SQL de Supabase

### Opción 2: PostgreSQL Local con Docker
1. Instalar Docker
2. Ejecutar: `docker-compose up -d`
3. Configurar `.env`:
```env
VITE_USE_LOCAL_DB=true
VITE_LOCAL_DB_HOST=localhost
VITE_LOCAL_DB_PORT=5432
```

### Instalación
```bash
npm install
npm run dev
```

### Usuarios de Prueba
- **Admin**: admin@test.com / admin123
- **Profesor**: teacher@test.com / teacher123  
- **Estudiante**: student@test.com / student123

### Estructura de Base de Datos
- `profiles`: Información de usuarios
- `subjects`: Materias disponibles
- `teacher_subjects`: Relación profesor-materia
- `teacher_availability`: Horarios de profesores
- `tutoring_requests`: Solicitudes de tutoría
- `tutoring_sessions`: Sesiones programadas
- `session_attendance`: Registro de asistencia
- `session_evaluations`: Evaluaciones de progreso
- `messages`: Sistema de chat
- `notifications`: Notificaciones del sistema