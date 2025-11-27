import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import toast from 'react-hot-toast';
import { formatDateShortPeru } from '../../lib/dateUtils';
import {
  VideoCameraIcon,
  CalendarDaysIcon,
  ClockIcon,
  CheckCircleIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline';

interface Sesion {
  id_sesion: number;
  fecha: string;
  hora: string;
  estado: string;
  tipo_general?: string;
  es_tutoria?: boolean;
  zoom_join_url?: string;
  materia?: { nombre_materia: string };
  docente?: { docente: string };
  grado?: { nombre: string };
  seccion?: { nombre: string };
}

const SesionesEstudiante: React.FC = () => {
  const { profile } = useAuth();
  const [sesiones, setSesiones] = useState<Sesion[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtroEstado, setFiltroEstado] = useState<string>('todas');

  useEffect(() => {
    if (profile?.id) {
      loadSesiones();
    }
  }, [profile]);

  const loadSesiones = async () => {
    try {
      setLoading(true);

      const { data: alumno, error: alumnoError } = await supabase
        .from('alumnos')
        .select('grado_id, seccion_id')
        .eq('usuario_id', profile?.id)
        .maybeSingle();

      if (alumnoError) throw alumnoError;

      if (!alumno) {
        toast.error('No se encontró información del alumno');
        return;
      }

      const { data: sesionesAlumno, error: sesionesAlumnoError } = await supabase
        .from('sesiones_alumno')
        .select('sesion_id')
        .eq('alumno_id', profile?.id);

      if (sesionesAlumnoError) {
        console.error('Error loading sesiones_alumno:', sesionesAlumnoError);
      }

      const sesionIdsAlumno = (sesionesAlumno || []).map((sa) => sa.sesion_id);

      const { data, error } = await supabase
        .from('sesiones')
        .select(
          `
          id_sesion,
          fecha,
          hora,
          estado,
          es_tutoria,
          zoom_join_url,
          materia:materias(nombre_materia),
          docente:docentes(docente),
          grado:grados(nombre),
          seccion:secciones(nombre)
        `
        )
        .or(
          `and(grado_id.eq.${alumno.grado_id},seccion_id.eq.${alumno.seccion_id},para_todos.eq.true),id_sesion.in.(${sesionIdsAlumno.length > 0 ? sesionIdsAlumno.join(',') : '-1'})`
        )
        .order('fecha', { ascending: false })
        .order('hora', { ascending: false });

      if (error) throw error;
      setSesiones(data || []);
    } catch (error: any) {
      console.error('Error loading sesiones:', error);
      toast.error('Error al cargar las sesiones');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinSession = (sesion: Sesion) => {
    if (sesion.estado !== 'en_curso') {
      toast.error('La sesión aún no ha comenzado. Por favor, espera a que el docente la inicie.');
      return;
    }

    if (sesion.zoom_join_url) {
      window.open(sesion.zoom_join_url, '_blank');
      toast.success('Uniéndote a la sesión...');
    } else {
      toast.error('No hay enlace de Zoom disponible para esta sesión');
    }
  };

  const sesionesFiltradas = sesiones.filter((sesion) => {
    if (filtroEstado === 'todas') return true;
    if (filtroEstado === 'en_curso') return sesion.estado === 'en_curso';
    if (filtroEstado === 'programada') return sesion.estado === 'programada';
    if (filtroEstado === 'finalizada') return sesion.estado === 'finalizada';
    return true;
  });

  const getEstadoBadge = (estado: string) => {
    switch (estado) {
      case 'en_curso':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'programada':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'finalizada':
        return 'bg-gray-100 text-gray-800 border-gray-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getEstadoLabel = (estado: string) => {
    switch (estado) {
      case 'en_curso':
        return 'En Curso';
      case 'programada':
        return 'Programada';
      case 'finalizada':
        return 'Finalizada';
      default:
        return estado;
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  const sesionesEnCurso = sesiones.filter((s) => s.estado === 'en_curso').length;
  const sesionesProgramadas = sesiones.filter((s) => s.estado === 'programada').length;
  const sesionesFinalizadas = sesiones.filter((s) => s.estado === 'finalizada').length;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 lg:p-6">
        <div className="flex items-center mb-6">
          <VideoCameraIcon className="w-8 h-8 text-primary mr-3" />
          <div>
            <h2 className="text-xl lg:text-2xl font-bold text-gray-900">Mis Sesiones</h2>
            <p className="text-sm text-gray-600 mt-1">
              Todas las sesiones de tus materias: activas, programadas y finalizadas
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          <div className="bg-gray-50 rounded-lg p-4 text-center">
            <p className="text-2xl font-bold text-gray-900">{sesiones.length}</p>
            <p className="text-sm text-gray-600 mt-1">Total</p>
          </div>
          <div className="bg-green-50 rounded-lg p-4 text-center">
            <p className="text-2xl font-bold text-green-700">{sesionesEnCurso}</p>
            <p className="text-sm text-green-600 mt-1">En Curso</p>
          </div>
          <div className="bg-blue-50 rounded-lg p-4 text-center">
            <p className="text-2xl font-bold text-blue-700">{sesionesProgramadas}</p>
            <p className="text-sm text-blue-600 mt-1">Programadas</p>
          </div>
          <div className="bg-gray-50 rounded-lg p-4 text-center">
            <p className="text-2xl font-bold text-gray-700">{sesionesFinalizadas}</p>
            <p className="text-sm text-gray-600 mt-1">Finalizadas</p>
          </div>
        </div>

        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">Filtrar por estado</label>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setFiltroEstado('todas')}
              className={`px-4 py-2 rounded-lg font-medium text-sm transition-colors ${
                filtroEstado === 'todas'
                  ? 'bg-primary text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Todas
            </button>
            <button
              onClick={() => setFiltroEstado('en_curso')}
              className={`px-4 py-2 rounded-lg font-medium text-sm transition-colors ${
                filtroEstado === 'en_curso'
                  ? 'bg-green-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              En Curso
            </button>
            <button
              onClick={() => setFiltroEstado('programada')}
              className={`px-4 py-2 rounded-lg font-medium text-sm transition-colors ${
                filtroEstado === 'programada'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Programadas
            </button>
            <button
              onClick={() => setFiltroEstado('finalizada')}
              className={`px-4 py-2 rounded-lg font-medium text-sm transition-colors ${
                filtroEstado === 'finalizada'
                  ? 'bg-gray-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Finalizadas
            </button>
          </div>
        </div>

        {sesionesFiltradas.length === 0 ? (
          <div className="text-center py-12 bg-gray-50 rounded-lg">
            <VideoCameraIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500 font-medium">No hay sesiones para mostrar</p>
            <p className="text-sm text-gray-400 mt-1">
              {filtroEstado === 'todas'
                ? 'Aún no tienes sesiones registradas'
                : `No hay sesiones con estado "${getEstadoLabel(filtroEstado)}"`}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {sesionesFiltradas.map((sesion) => (
              <div
                key={sesion.id_sesion}
                className={`border rounded-lg p-4 transition-all ${
                  sesion.estado === 'en_curso'
                    ? 'border-green-300 bg-green-50'
                    : 'border-gray-200 bg-white hover:shadow-md'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-gray-900 text-lg">
                            {(sesion.materia as any)?.nombre_materia}
                          </h3>
                          {sesion.es_tutoria && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800 border border-purple-200">
                              🎓 Tutoría
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-600 mt-1">
                          Docente: {(sesion.docente as any)?.docente}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${getEstadoBadge(
                          sesion.estado
                        )}`}
                      >
                        {sesion.estado === 'en_curso' && (
                          <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse mr-2"></span>
                        )}
                        {getEstadoLabel(sesion.estado)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-sm text-gray-600">
                      <div className="flex items-center">
                        <CalendarDaysIcon className="w-4 h-4 mr-2" />
                        {formatDateShortPeru(sesion.fecha)}
                      </div>
                      <div className="flex items-center">
                        <ClockIcon className="w-4 h-4 mr-2" />
                        {sesion.hora}
                      </div>
                    </div>
                  </div>

                  {sesion.estado === 'en_curso' && (
                    <button
                      onClick={() => handleJoinSession(sesion)}
                      className="bg-green-600 hover:bg-green-700 text-white font-semibold py-2 px-6 rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
                    >
                      <VideoCameraIcon className="w-5 h-5" />
                      Unirme
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default SesionesEstudiante;
