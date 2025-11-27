import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import {
  BookOpenIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline';
import DashboardEstudiante from './estudiante/Dashboard';

const Dashboard: React.FC = () => {
  const { profile } = useAuth();

  if ((profile?.rol as any) === 'alumno'){
    return <DashboardEstudiante />;
  }
  const [stats, setStats] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [recentActivities, setRecentActivities] = useState<any[]>([]);

  useEffect(() => {
    loadDashboardData();
  }, [profile]);

  const loadDashboardData = async () => {
    if (!profile) return;

    try {
      const rol = profile.rol?.toLowerCase();

      if (rol === 'administrador') {
        await loadAdminStats();
      } else if (rol === 'docente') {
        await loadTeacherStats();
      } else if (rol === 'alumno' || rol === 'estudiante') {
        await loadStudentStats();
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadAdminStats = async () => {
    const [
      { count: totalUsuarios },
      { count: totalDocentes },
      { count: totalAlumnos }
    ] = await Promise.all([
      supabase.from('usuarios').select('*', { count: 'exact', head: true }),
      supabase.from('docentes').select('*', { count: 'exact', head: true }),
      supabase.from('alumnos').select('*', { count: 'exact', head: true })
    ]);

    setStats({
      totalUsuarios: totalUsuarios || 0,
      totalDocentes: totalDocentes || 0,
      totalAlumnos: totalAlumnos || 0,
    });

    const { data: recentUsers } = await supabase
      .from('usuarios')
      .select('nombre_usuario, fecha_registro, roles(nombre)') 
      .order('fecha_registro', { ascending: false })
      .limit(5);

    setRecentActivities(recentUsers || []);
  };

  const loadTeacherStats = async () => {
    try {
      const { data: docenteData, error: docError } = await supabase
        .from('docentes')
        .select('materia_id, materias!docentes_materia_id_fkey(nombre_materia)')
        .eq('usuario_id', profile?.id)
        .maybeSingle();

      if (docError) throw docError;

      const materiaId = docenteData?.materia_id;
      // @ts-ignore: Ignoramos error de tipo para acceder a la propiedad anidada
      const materiaNombre = docenteData?.materias?.nombre_materia || 'No asignado';

      let totalAlumnos = 0;

      if (materiaId) {
        const { count, error: countError } = await supabase
          .from('alumnos_materias')
          .select('*', { count: 'exact', head: true })
          .eq('materia_id', materiaId);

        if (!countError) {
          totalAlumnos = count || 0;
        }
      }

      setStats({
        totalAlumnos,
        miCurso: materiaNombre,
      });

      const { data: proxSesiones, error: sesionesError } = await supabase
        .from('sesiones')
        .select('*, grados(nombre), secciones(nombre)')
        .eq('docente_id', profile?.id)
        .eq('estado', 'programada')
        .gte('fecha', new Date().toISOString().split('T')[0]) 
        .order('fecha', { ascending: true })
        .order('hora', { ascending: true })
        .limit(5);

      if (sesionesError) throw sesionesError;

      setRecentActivities(proxSesiones || []);

    } catch (error) {
      console.error('Error cargando estadísticas del docente:', error);
    }
  };

  const loadStudentStats = async () => {
    if (!profile?.grado_id || !profile?.seccion_id) {
      setStats({
        miGrado: 'N/A',
        miSeccion: 'N/A',
        misCompañeros: 0,
        miEdad: profile?.edad || 0,
      });
      setRecentActivities([]);
      return;
    }

    const [
      { count: miGrado },
      { count: miSeccion },
      { count: misCompañeros }
    ] = await Promise.all([
      supabase.from('grados').select('*', { count: 'exact', head: true }).eq('id', profile.grado_id),
      supabase.from('secciones').select('*', { count: 'exact', head: true }).eq('id', profile.seccion_id),
      supabase.from('alumnos').select('*', { count: 'exact', head: true }).eq('grado_id', profile.grado_id).eq('seccion_id', profile.seccion_id)
    ]);

    setStats({
      miGrado: miGrado || 0,
      miSeccion: miSeccion || 0,
      misCompañeros: (misCompañeros || 1) - 1, 
      miEdad: profile.edad || 0,
    });

    const { data: misDocentes } = await supabase
      .from('docentes')
      .select(`
        *,
        grados(nombre),
        secciones(nombre)
      `)
      .eq('grado_id', profile.grado_id)
      .eq('seccion_id', profile.seccion_id)
      .order('nombres', { ascending: true })
      .limit(5);

    setRecentActivities(misDocentes || []);
  };

  const getStatsCards = () => {
    if (profile?.rol === 'administrador') {
      return [
        { title: 'Total Usuarios', value: stats.totalUsuarios, icon: UserGroupIcon, color: 'blue' },
        { title: 'Total Docentes', value: stats.totalDocentes, icon: UserGroupIcon, color: 'green' },
        { title: 'Total Alumnos', value: stats.totalAlumnos, icon: UserGroupIcon, color: 'yellow' },
      ];
    } else if (profile?.rol === 'docente') {
      return [
        { title: 'Mis Alumnos', value: stats.totalAlumnos, icon: UserGroupIcon, color: 'blue' },
        { title: 'Mi Curso', value: stats.miCurso, icon: BookOpenIcon, color: 'green' },
      ];
    } else {
      return [
        { title: 'Mi Edad', value: `${stats.miEdad} años`, icon: UserGroupIcon, color: 'blue' },
        { title: 'Mis Compañeros', value: stats.misCompañeros, icon: UserGroupIcon, color: 'green' },
        { title: 'Mi Grado', value: `${stats.miGrado}°`, icon: BookOpenIcon, color: 'yellow' },
      ];
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const statsCards = getStatsCards();

  return (
    <div className="space-y-4 lg:space-y-6">
      <div className="bg-primary rounded-lg p-4 lg:p-6 text-white">
        <h2 className="text-xl lg:text-2xl font-bold mb-2">¡Bienvenido, {profile?.full_name}!</h2>
        <p className="text-sm lg:text-base opacity-90">
          {profile?.rol === 'administrador' && 'Panel de administración del sistema de tutorías virtuales.'}
          {profile?.rol === 'docente' && 'Gestiona tus sesiones de tutoría y horarios disponibles.'}
          {profile?.rol === 'estudiante' && 'Solicita tutorías y consulta tu progreso académico.'}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
        {statsCards.map((card, index) => {
          return (
            <div key={index} className="bg-white rounded-lg shadow-sm border p-4 lg:p-6">
              <div className="flex items-center">
                <div className="p-2 lg:p-3 rounded-lg bg-primary-light flex-shrink-0">
                  <card.icon className="w-5 h-5 lg:w-6 lg:h-6 text-primary" />
                </div>
                <div className="ml-3 lg:ml-4 min-w-0">
                  <p className="text-xs lg:text-sm font-medium text-gray-600 truncate">{card.title}</p>
                  <p className="text-xl lg:text-2xl font-bold text-gray-900 truncate">{card.value}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-white rounded-lg shadow-sm border">
        <div className="p-4 lg:p-6 border-b">
          <h3 className="text-base lg:text-lg font-semibold text-gray-900">
            {profile?.rol === 'administrador' && 'Usuarios Registrados Recientemente'}
            {profile?.rol === 'docente' && 'Próximas Sesiones Programadas'}
            {profile?.rol === 'estudiante' && 'Próximas Tutorías'}
          </h3>
        </div>
        <div className="p-4 lg:p-6">
          {recentActivities.length === 0 ? (
            <p className="text-gray-500 text-center py-8 text-sm">
              {profile?.rol === 'administrador' && 'No hay usuarios registrados recientemente'}
              {profile?.rol === 'docente' && 'No hay sesiones programadas'}
              {profile?.rol === 'estudiante' && 'No hay tutorías próximas'}
            </p>
          ) : (
            <div className="space-y-4">
              {profile?.rol === 'administrador' && recentActivities.map((activity: any, index: number) => (
                <div key={index} className="flex items-start sm:items-center justify-between py-3 border-b border-gray-100 last:border-b-0 gap-3">
                  <div className="flex items-start sm:items-center space-x-3 min-w-0 flex-1">
                    <div className="w-2 h-2 bg-primary rounded-full flex-shrink-0 mt-1 sm:mt-0"></div>
                    <div className="min-w-0 flex-1">
                       <p className="text-sm font-medium text-gray-900 truncate">
                         {activity.nombre_usuario}
                       </p>
                       <p className="text-xs text-gray-500 truncate">
                         {activity.roles?.nombre || 'Sin rol'}
                       </p>
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-xs text-gray-500 whitespace-nowrap">
                      {new Date(activity.fecha_registro).toLocaleDateString('es-PE')}
                    </p>
                  </div>
                </div>
              ))}
              {profile?.rol === 'docente' && recentActivities.map((activity: any, index: number) => (
                <div key={index} className="flex items-start sm:items-center justify-between py-3 border-b border-gray-100 last:border-b-0 gap-3 hover:bg-gray-50 px-3 rounded-lg transition-colors">
                  <div className="flex items-start sm:items-center space-x-3 min-w-0 flex-1">
                    <div className="w-2 h-2 bg-blue-600 rounded-full flex-shrink-0 mt-1 sm:mt-0"></div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-gray-900">
                        {activity.grados?.nombre} {activity.secciones?.nombre}
                      </p>
                      <p className="text-xs text-gray-500">
                        {activity.tipo_sesion}
                      </p>
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-xs font-medium text-blue-600 whitespace-nowrap">
                      {new Date(activity.fecha).toLocaleDateString('es-PE')}
                    </p>
                    <p className="text-xs text-gray-500">
                      {activity.hora}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;