import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import toast from 'react-hot-toast';
import {
  VideoCameraIcon,
  CalendarDaysIcon,
  ClockIcon,
  AcademicCapIcon,
  ArrowRightIcon,
} from '@heroicons/react/24/outline';
import { formatDatePeru, formatDateTimeWithHourPeru } from '../../lib/dateUtils';

interface Sesion {
  id_sesion: number;
  materia_id: number;
  materia: { nombre_materia: string };
  tipo_sesion: string;
  fecha: string;
  hora: string;
  estado: string;
  zoom_join_url?: string;
  docente: { nombres: string; apellidos: string; docente: string };
  para_todos: boolean | null;
  es_tutoria: boolean;
}

interface Alumno {
  grado_id: number;
  seccion_id: number;
  estudiante: string;
  grado?: { nombre: string };
  seccion?: { nombre: string };
}

const DashboardEstudiante: React.FC = () => {
  const { profile } = useAuth();
  const [alumnoData, setAlumnoData] = useState<Alumno | null>(null);
  const [sesionesActivas, setSesionesActivas] = useState<Sesion[]>([]);
  const [proximasSesiones, setProximasSesiones] = useState<Sesion[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (profile?.id) {
      loadData();
    }
  }, [profile]);

  const loadData = async () => {
    try {
      setLoading(true);

      // 1. Cargar datos del alumno (Grado/Sección)
      const { data: alumno, error: alumnoError } = await supabase
        .from('alumnos')
        .select(`
          grado_id,
          seccion_id,
          estudiante,
          grado:grados!grado_id (nombre),
          seccion:secciones!seccion_id (nombre)
        `)
        .eq('usuario_id', profile?.id)
        .maybeSingle();

      if (alumnoError) throw alumnoError;
      if (!alumno) return;

      const alumnoFormateado: Alumno = {
        ...alumno,
        grado: Array.isArray(alumno.grado) ? alumno.grado[0] : alumno.grado,
        seccion: Array.isArray(alumno.seccion) ? alumno.seccion[0] : alumno.seccion,
      };
      setAlumnoData(alumnoFormateado);

      // 2. Obtener invitaciones privadas
      const { data: misInvitaciones } = await supabase
        .from('sesiones_alumno')
        .select('sesion_id')
        .eq('alumno_id', profile?.id);
      
      const misSesionesPrivadasIds = new Set(misInvitaciones?.map(i => i.sesion_id));

      // 3. Cargar sesiones activas
      const { data: todasSesiones, error: sesionesError } = await supabase
        .from('sesiones')
        .select(`
          *,
          materia:materias(nombre_materia),
          docente:docentes(docente)
        `)
        .eq('grado_id', alumno.grado_id)
        .eq('seccion_id', alumno.seccion_id)
        .in('estado', ['en_curso', 'programada']);

      if (sesionesError) throw sesionesError;

      // 4. Filtrado en memoria
      const hoyLocal = new Date().toLocaleDateString('en-CA');

      const sesionesVisibles = (todasSesiones || []).filter((sesion: any) => {
        // A. FILTRO DE PRIVACIDAD
        let tienePermiso = false;

        if (sesion.para_todos === true) {
          tienePermiso = true;
        } else if (sesion.para_todos === false) {
          tienePermiso = misSesionesPrivadasIds.has(sesion.id_sesion);
        } else {
          tienePermiso = !sesion.es_tutoria || misSesionesPrivadasIds.has(sesion.id_sesion);
        }

        if (!tienePermiso) return false;

        // B. FILTRO DE FECHA
        if (sesion.estado === 'en_curso') return true;
        return sesion.fecha >= hoyLocal;
      });

      // Ordenar
      sesionesVisibles.sort((a: any, b: any) => {
        const dateA = new Date(`${a.fecha}T${a.hora}`);
        const dateB = new Date(`${b.fecha}T${b.hora}`);
        return dateA.getTime() - dateB.getTime();
      });

      const activas = sesionesVisibles.filter((s: any) => s.estado === 'en_curso');
      const proximas = sesionesVisibles.filter((s: any) => s.estado === 'programada');

      setSesionesActivas(activas);
      setProximasSesiones(proximas.slice(0, 5));

    } catch (error: any) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleJoinSession = (sesion: Sesion) => {
    if (sesion.zoom_join_url) {
      window.open(sesion.zoom_join_url, '_blank');
      toast.success('Uniéndote a la sesión...');
    } else {
      toast.error('No hay enlace de Zoom disponible para esta sesión');
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* --- SECCIÓN 1: BIENVENIDA --- */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 rounded-lg shadow-sm p-6 text-white">
        <h1 className="text-2xl lg:text-3xl font-bold mb-2">
          ¡Bienvenido, {alumnoData?.estudiante}!
        </h1>
        {alumnoData?.grado && alumnoData?.seccion && (
          <p className="text-blue-100 font-medium mb-2">
            {alumnoData.grado.nombre} - Sección {alumnoData.seccion.nombre}
          </p>
        )}
        <p className="text-blue-100">
          Aquí puedes ver tus sesiones y gestionar tus clases virtuales
        </p>
      </div>

      {/* --- SECCIÓN 2: SESIONES EN CURSO --- */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center mb-4">
          <div className={`flex-shrink-0 w-3 h-3 rounded-full mr-3 ${sesionesActivas.length > 0 ? 'bg-green-500 animate-pulse' : 'bg-gray-300'}`}></div>
          <h2 className="text-xl font-bold text-gray-900">Sesiones en Curso</h2>
        </div>

        {sesionesActivas.length === 0 ? (
          <div className="text-center py-8 bg-gray-50 rounded-lg border border-dashed border-gray-200">
            <VideoCameraIcon className="w-12 h-12 text-gray-300 mx-auto mb-2" />
            <p className="text-gray-500 font-medium">No hay sesiones en curso actualmente</p>
            <p className="text-xs text-gray-400 mt-1">
              Las clases aparecerán aquí cuando el docente las inicie
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sesionesActivas.map((sesion) => (
              <div
                key={sesion.id_sesion}
                className="bg-green-50 border-2 border-green-200 rounded-lg p-4 hover:shadow-md transition-shadow relative overflow-hidden"
              >
                {/* Etiqueta Tutoría */}
                {sesion.es_tutoria && (
                  <div className="absolute top-0 right-0 bg-purple-100 text-purple-700 text-xs px-2 py-1 rounded-bl-lg font-semibold border-l border-b border-purple-200">
                    Tutoría Privada
                  </div>
                )}

                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900 text-lg">
                      {sesion.materia?.nombre_materia}
                    </h3>
                    <p className="text-sm text-gray-600 mt-1">
                      Docente: {sesion.docente?.docente || 'Sin asignar'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center text-sm text-gray-600 mb-3">
                  <CalendarDaysIcon className="w-4 h-4 mr-2" />
                  {formatDateTimeWithHourPeru(sesion.fecha, sesion.hora)}
                </div>
                <button
                  onClick={() => handleJoinSession(sesion)}
                  className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  <VideoCameraIcon className="w-5 h-5" />
                  Unirme ahora
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* --- SECCIÓN 3: PRÓXIMAS SESIONES --- */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-gray-900 flex items-center">
            <ClockIcon className="w-6 h-6 text-blue-600 mr-2" />
            Próximas Sesiones Programadas
          </h2>
          {proximasSesiones.length > 0 && (
            <Link
              to="/estudiante/sesiones"
              className="text-sm text-blue-600 hover:text-blue-800 font-medium flex items-center gap-1"
            >
              Ver todas
              <ArrowRightIcon className="w-4 h-4" />
            </Link>
          )}
        </div>

        {proximasSesiones.length === 0 ? (
          <div className="text-center py-8">
            <CalendarDaysIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500 font-medium">No hay sesiones programadas próximamente</p>
            <p className="text-sm text-gray-400 mt-1">
              Las sesiones aparecerán aquí cuando el docente las programe
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {proximasSesiones.map((sesion) => (
              <div
                key={sesion.id_sesion}
                className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors bg-white relative overflow-hidden"
              >
                {/* Etiquetas */}
                {sesion.es_tutoria ? (
                  <div className="absolute top-0 right-0 bg-purple-100 text-purple-700 text-xs px-2 py-1 rounded-bl-lg font-semibold">
                    Tutoría Privada
                  </div>
                ) : (
                  <div className="absolute top-0 right-0 bg-blue-100 text-blue-700 text-xs px-2 py-1 rounded-bl-lg font-semibold">
                    Clase General
                  </div>
                )}

                <div className="flex items-start justify-between mb-2 mt-2">
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900">
                      {sesion.materia?.nombre_materia}
                    </h3>
                    <p className="text-sm text-gray-600 mt-1">
                      Docente: {sesion.docente?.docente || 'Sin asignar'}
                    </p>
                  </div>
                </div>
                
                <div className="space-y-2 text-sm text-gray-700 mb-4">
                  <div className="flex items-center gap-2">
                    <CalendarDaysIcon className="w-4 h-4 text-gray-400" />
                    <span>{formatDatePeru(sesion.fecha)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <ClockIcon className="w-4 h-4 text-gray-400" />
                    <span>{sesion.hora}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <VideoCameraIcon className="w-4 h-4 text-gray-400" />
                    <span>Virtual (Zoom)</span>
                  </div>
                </div>
                
                {/* CAMBIO: Eliminamos el botón "Unirse" de aquí */}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* --- SECCIÓN 4: TARJETAS DE ACCESO RÁPIDO --- */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Link
          to="/estudiante/materias"
          className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg shadow-sm p-6 text-white hover:shadow-md transition-shadow flex flex-col justify-between"
        >
          <div>
            <AcademicCapIcon className="w-12 h-12 mb-3 opacity-80" />
            <h3 className="text-xl font-bold mb-2">Mis Materias</h3>
            <p className="text-purple-100 text-sm">
              Ver todas las materias en las que estás inscrito
            </p>
          </div>
        </Link>

        <Link
          to="/estudiante/asistencias"
          className="bg-gradient-to-br from-green-500 to-green-600 rounded-lg shadow-sm p-6 text-white hover:shadow-md transition-shadow flex flex-col justify-between"
        >
          <div>
            <CalendarDaysIcon className="w-12 h-12 mb-3 opacity-80" />
            <h3 className="text-xl font-bold mb-2">Mis Asistencias</h3>
            <p className="text-green-100 text-sm">Consulta tu historial de asistencias</p>
          </div>
        </Link>
      </div>
    </div>
  );
};

export default DashboardEstudiante;