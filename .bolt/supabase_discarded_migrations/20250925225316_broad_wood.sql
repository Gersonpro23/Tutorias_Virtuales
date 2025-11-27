@@ .. @@
 CREATE TABLE profiles (
   id SERIAL PRIMARY KEY,
   user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
   email text UNIQUE NOT NULL,
+  dni text UNIQUE NOT NULL,
   full_name text NOT NULL,
   role text NOT NULL CHECK (role IN ('admin', 'student', 'teacher')),
   grade text,
   section text,
   specialties text[],
   phone text,
+  password_hash text,
   created_at timestamptz DEFAULT now(),
   updated_at timestamptz DEFAULT now()
 );