@@ .. @@
 -- Crear índices para optimizar consultas
 CREATE INDEX idx_profiles_user_id ON profiles(user_id);
 CREATE INDEX idx_profiles_role ON profiles(role);
+CREATE INDEX idx_profiles_dni ON profiles(dni);