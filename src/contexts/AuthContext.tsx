import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { User } from '@supabase/supabase-js';

interface Profile {
  id: string;
  nombre_usuario: string;
  // CAMBIO: 'estudiante' -> 'alumno'
  rol: 'administrador' | 'alumno' | 'docente';
  full_name: string;
  dni?: string;
  email?: string;
  // Campos específicos de alumno
  estudiante?: string; // El nombre de la columna en BD sigue siendo 'estudiante'
  sexo?: string;
  fecha_nacimiento?: string;
  edad?: number;
  grado_id?: number;
  seccion_id?: number;
  // Campos específicos de docente
  nombres?: string;
  apellidos?: string;
  curso?: string;
  // Campos específicos de administrador
  cargo?: string;
}

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  signInWithUsernameAndPassword: (username: string, password: string) => Promise<any>;
  signOut: () => Promise<void>;
  updateProfile: (updates: any) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedUser = localStorage.getItem('tutoring_user');
    const savedProfile = localStorage.getItem('tutoring_profile');
    
    if (savedUser && savedProfile) {
      setUser(JSON.parse(savedUser));
      setProfile(JSON.parse(savedProfile));
    }
    
    setLoading(false);
  }, []);

  // CAMBIO: Retorno 'alumno'
  const mapRoleNumber = (roleNumber: number): 'administrador' | 'alumno' | 'docente' => {
    switch (roleNumber) {
      case 1:
        return 'administrador';
      case 2:
        return 'docente';
      case 3:
        return 'alumno';
      default:
        return 'alumno';
    }
  };

  const signInWithUsernameAndPassword = async (username: string, password: string) => {
    try {
      const { data: userData, error: userError } = await supabase
        .from('usuarios')
        .select(`
          *,
          roles(nombre)
        `)
        .eq('nombre_usuario', username)
        .single();

      if (userError || !userData) {
        return { data: null, error: { message: 'Usuario no encontrado' } };
      }

      if (userData.contraseña !== password) {
        return { data: null, error: { message: 'Contraseña incorrecta' } };
      }

      // CAMBIO: Tipo 'alumno'
      let roleString: 'administrador' | 'alumno' | 'docente';
      
      if (userData.roles && userData.roles.nombre) {
        const dbRole = userData.roles.nombre.toLowerCase();
        
        // Normalización
        if (dbRole === 'profesor') {
            roleString = 'docente';
        } else if (dbRole === 'estudiante') { 
            roleString = 'alumno'; // Si en BD dice estudiante, lo pasamos a alumno
        } else {
            roleString = dbRole as 'administrador' | 'alumno' | 'docente';
        }
      } else {
        roleString = mapRoleNumber(userData.rol_id);
      }

      let profileData: Profile = {
        id: userData.id,
        nombre_usuario: userData.nombre_usuario,
        rol: roleString,
        full_name: userData.nombre_usuario,
      };

      // CAMBIO: Verificación 'alumno'
      if (roleString === 'alumno') {
        const { data: studentData, error: studentError } = await supabase
          .from('alumnos')
          .select(`
            *,
            grados(nombre),
            secciones(nombre)
          `)
          .eq('usuario_id', userData.id)
          .limit(1);

        if (!studentError && studentData && studentData.length > 0) {
          const student = studentData[0];
          profileData = {
            ...profileData,
            full_name: student.estudiante,
            dni: student.dni,
            estudiante: student.estudiante,
            sexo: student.sexo,
            fecha_nacimiento: student.fecha_nacimiento,
            edad: student.edad,
            grado_id: student.grado_id,
            seccion_id: student.seccion_id,
          };
        }
      } else if (roleString === 'docente') {
        const { data: teacherData, error: teacherError } = await supabase
          .from('docentes')
          .select(`
            *,
            grados(nombre),
            secciones(nombre)
          `)
          .eq('usuario_id', userData.id)
          .limit(1);

        if (!teacherError && teacherData && teacherData.length > 0) {
          const teacher = teacherData[0];
          profileData = {
            ...profileData,
            full_name: `${teacher.nombres} ${teacher.apellidos}`,
            nombres: teacher.nombres,
            apellidos: teacher.apellidos,
            curso: teacher.curso,
            grado_id: teacher.grado_id,
            seccion_id: teacher.seccion_id,
          };
        }
      } else if (roleString === 'administrador') {
        const { data: adminData, error: adminError } = await supabase
          .from('administradores')
          .select('*')
          .eq('usuario_id', userData.id)
          .limit(1);

        if (!adminError && adminData && adminData.length > 0) {
          const admin = adminData[0];
          profileData = {
            ...profileData,
            full_name: `${admin.nombres} ${admin.apellidos}`,
            nombres: admin.nombres,
            apellidos: admin.apellidos,
            cargo: admin.cargo,
          };
        }
      }

      const mockUser = {
        id: userData.id,
        email: `${userData.nombre_usuario}@sistema.edu`,
      };

      localStorage.setItem('tutoring_user', JSON.stringify(mockUser));
      localStorage.setItem('tutoring_profile', JSON.stringify(profileData));

      setUser(mockUser as User);
      setProfile(profileData);

      return { data: mockUser, error: null };
    } catch (error) {
      console.error('Error in signInWithUsernameAndPassword:', error);
      return { data: null, error: { message: 'Error interno del sistema' } };
    }
  };

  const signOut = async () => {
    localStorage.removeItem('tutoring_user');
    localStorage.removeItem('tutoring_profile');
    setUser(null);
    setProfile(null);
  };

  const updateProfile = async (updates: any) => {
    if (!user || !profile) return;

    try {
      if (updates.nombre_usuario) {
        await supabase
          .from('usuarios')
          .update({ nombre_usuario: updates.nombre_usuario })
          .eq('id', user.id);
      }

      // CAMBIO: 'alumno'
      if (profile.rol === 'alumno') {
        const studentUpdates: any = {};
        if (updates.estudiante) studentUpdates.estudiante = updates.estudiante;
        if (updates.dni) studentUpdates.dni = updates.dni;
        if (updates.sexo) studentUpdates.sexo = updates.sexo;
        if (updates.fecha_nacimiento) studentUpdates.fecha_nacimiento = updates.fecha_nacimiento;
        if (updates.edad) studentUpdates.edad = updates.edad;
        if (updates.grado_id) studentUpdates.grado_id = updates.grado_id;
        if (updates.seccion_id) studentUpdates.seccion_id = updates.seccion_id;

        if (Object.keys(studentUpdates).length > 0) {
          await supabase
            .from('alumnos')
            .update(studentUpdates)
            .eq('usuario_id', user.id);
        }
      } else if (profile.rol === 'docente') {
        const teacherUpdates: any = {};
        if (updates.nombres) teacherUpdates.nombres = updates.nombres;
        if (updates.apellidos) teacherUpdates.apellidos = updates.apellidos;
        if (updates.curso) teacherUpdates.curso = updates.curso;
        if (updates.grado_id) teacherUpdates.grado_id = updates.grado_id;
        if (updates.seccion_id) teacherUpdates.seccion_id = updates.seccion_id;

        if (Object.keys(teacherUpdates).length > 0) {
          await supabase
            .from('docentes')
            .update(teacherUpdates)
            .eq('usuario_id', user.id);
        }
      } else if (profile.rol === 'administrador') {
        const adminUpdates: any = {};
        if (updates.nombres) adminUpdates.nombres = updates.nombres;
        if (updates.apellidos) adminUpdates.apellidos = updates.apellidos;
        if (updates.cargo) adminUpdates.cargo = updates.cargo;

        if (Object.keys(adminUpdates).length > 0) {
          await supabase
            .from('administradores')
            .update(adminUpdates)
            .eq('usuario_id', user.id);
        }
      }

      const updatedProfile = { ...profile, ...updates };
      setProfile(updatedProfile);
      localStorage.setItem('tutoring_profile', JSON.stringify(updatedProfile));
    } catch (error) {
      console.error('Error updating profile:', error);
    }
  };

  const value = {
    user,
    profile,
    loading,
    signInWithUsernameAndPassword,
    signOut,
    updateProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};