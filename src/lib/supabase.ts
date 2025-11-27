import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          user_id: string;
          email: string;
          full_name: string;
          role: 'admin' | 'student' | 'teacher';
          grade?: string;
          section?: string;
          specialties?: string[];
          phone?: string;
          created_at: string;
          updated_at: string;
          dni?: string;
          password_hash?: string;
        };
        Insert: {
          user_id: string;
          email: string;
          full_name: string;
          role: 'admin' | 'student' | 'teacher';
          grade?: string;
          section?: string;
          specialties?: string[];
          phone?: string;
          dni?: string;
          password_hash?: string;
        };
        Update: {
          full_name?: string;
          grade?: string;
          section?: string;
          specialties?: string[];
          phone?: string;
          updated_at?: string;
          dni?: string;
          password_hash?: string;
        };
      };
    };
  };
};