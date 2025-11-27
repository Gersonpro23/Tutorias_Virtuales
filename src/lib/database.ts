import { createClient } from '@supabase/supabase-js';

// Para desarrollo local con PostgreSQL
const isDevelopment = import.meta.env.DEV;
const useLocalDB = import.meta.env.VITE_USE_LOCAL_DB === 'true';

let supabase: any;

if (useLocalDB && isDevelopment) {
  // Configuración para PostgreSQL local
  console.log('Usando base de datos local PostgreSQL (Mock)');
  
  // Ejemplo con un wrapper que simule la API de Supabase
  // Agregamos '_' a las variables no usadas para evitar advertencias TS6133
  supabase = {
    from: (_table: string) => ({
      select: (_columns: string) => ({
        eq: (_column: string, _value: any) => ({
          single: () => Promise.resolve({ data: null, error: null })
        })
      }),
      insert: (_data: any) => Promise.resolve({ data: null, error: null }),
      update: (_data: any) => ({
        eq: (_column: string, _value: any) => Promise.resolve({ data: null, error: null })
      }),
      delete: () => ({
        eq: (_column: string, _value: any) => Promise.resolve({ data: null, error: null })
      })
    }),
    auth: {
      signInWithPassword: (_credentials: any) => Promise.resolve({ data: null, error: null }),
      signUp: (_credentials: any) => Promise.resolve({ data: null, error: null }),
      signOut: () => Promise.resolve({ error: null }),
      getUser: () => Promise.resolve({ data: { user: null }, error: null }),
      onAuthStateChange: (_callback: any) => ({ data: { subscription: { unsubscribe: () => {} } } })
    }
  };
} else {
  // Configuración normal de Supabase
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Missing Supabase environment variables');
  }
  
  supabase = createClient(supabaseUrl, supabaseAnonKey);
}

export { supabase };