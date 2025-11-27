import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import toast from 'react-hot-toast';
import {
  AcademicCapIcon,
  PlusIcon,
  ClockIcon,
  CheckCircleIcon,
  XCircleIcon,
  FlagIcon,
  CalendarIcon,
  BookOpenIcon,
  InformationCircleIcon,
} from '@heroicons/react/24/outline';
import SolicitarTutoriaModal from '../../components/SolicitarTutoriaModal';

interface Tutoria {
  id: number;
  materia_nombre: string;
  docente_nombre: string;
  tema: string;
  descripcion: string | null;
  estado: string;
  creada_en: string;
  sesion_id: number | null;
  sesion?: {
    fecha: string;
    hora: string;
    tipo_sesion: string;
  };
}

interface Historial {
  id: number;
  accion: string;
  detalle: string | null;
  creada_en: string;
  actor_role: string;
}

const Tutorias: React.FC = () => {
  const { profile } = useAuth();
  const [tutorias, setTutorias] = useState<Tutoria[]>([]);
  const [loading, setLoading] = useState(true);
  const [showSolicitarModal, setShowSolicitarModal] = useState(false);
  const [selectedTutoriaId, setSelectedTutoriaId] = useState<number | null>(null);
  const [historial, setHistorial] = useState<Historial[]>([]);
  const [showHistorialModal, setShowHistorialModal] = useState(false);

  useEffect(() => {
    if (profile?.id) {
      loadTutorias();
    }
  }, [profile]);

  const loadTutorias = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('tutorias_solicitudes')
        .select(`
          id,
          tema,
          descripcion,
          estado,
          creada_en,
          sesion_id,
          materia:materias!materia_id (
            nombre_materia
          ),
          docente:docentes!docente_id (
            docente
          ),
          sesion:sesiones!sesion_id (
            fecha,
            hora,
            tipo_sesion
          )
        `)
        .eq('alumno_id', profile?.id)
        .order('creada_en', { ascending: false });

      if (error) throw error;

      const tutoriasFormateadas = (data || []).map((item: any) => ({
        id: item.id,
        materia_nombre: item.materia?.nombre_materia || 'Sin materia',
        docente_nombre: item.docente?.docente || 'Sin docente',
        tema: item.tema,
        descripcion: item.descripcion,
        estado: item.estado,
        creada_en: item.creada_en,
        sesion_id: item.sesion_id,
        sesion: item.sesion ? {
          fecha: item.sesion.fecha,
          hora: item.sesion.hora,
          tipo_sesion: item.sesion.tipo_sesion,
        } : undefined,
      }));

      setTutorias(tutoriasFormateadas);
    } catch (error: any) {
      console.error('Error loading tutorias:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelar = async (tutoriaId: number) => {
    if (!confirm('¿Estás seguro de que deseas cancelar esta solicitud de tutoría?')) {
      return;
    }

    try {
      const { error: updateError } = await supabase
        .from('tutorias_solicitudes')
        .update({ estado: 'Cancelada' })
        .eq('id', tutoriaId);

      if (updateError) throw updateError;

      const { error: historialError } = await supabase
        .from('tutorias_historial')
        .insert({
          solicitud_id: tutoriaId,
          actor_role: 'Alumno',
          actor_id: profile?.id,
          accion: 'Solicitud cancelada',
          detalle: 'El alumno canceló la solicitud',
        });

      if (historialError) throw historialError;

      toast.success('Solicitud cancelada exitosamente');
      loadTutorias();
    } catch (error: any) {
      console.error('Error canceling tutoria:', error);
      toast.error('Error al cancelar la solicitud');
    }
  };

  const handleVerHistorial = async (tutoriaId: number) => {
    try {
      const { data, error } = await supabase
        .from('tutorias_historial')
        .select('*')
        .eq('solicitud_id', tutoriaId)
        .order('creada_en', { ascending: true });

      if (error) throw error;

      setHistorial(data || []);
      setSelectedTutoriaId(tutoriaId);
      setShowHistorialModal(true);
    } catch (error: any) {
      console.error('Error loading historial:', error);
      toast.error('Error al cargar el historial');
    }
  };

  const getEstadoColor = (estado: string) => {
    switch (estado) {
      case 'Pendiente':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'Aceptada':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'Rechazada':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'Finalizada':
        return 'bg-gray-100 text-gray-800 border-gray-200';
      case 'Cancelada':
        return 'bg-orange-100 text-orange-800 border-orange-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getEstadoIcon = (estado: string) => {
    switch (estado) {
      case 'Pendiente':
        return <ClockIcon className="w-5 h-5" />;
      case 'Aceptada':
        return <CheckCircleIcon className="w-5 h-5" />;
      case 'Rechazada':
        return <XCircleIcon className="w-5 h-5" />;
      case 'Finalizada':
        return <FlagIcon className="w-5 h-5" />;
      default:
        return <InformationCircleIcon className="w-5 h-5" />;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div className="flex items-center space-x-3">
            <div className="bg-blue-100 p-3 rounded-lg">
              <BookOpenIcon className="w-8 h-8 text-blue-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Mis Tutorías</h1>
              <p className="text-sm text-gray-600">
                Solicita y gestiona tus tutorías personalizadas
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowSolicitarModal(true)}
            className="flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors shadow-sm hover:shadow-md font-medium"
          >
            <PlusIcon className="w-5 h-5" />
            Solicitar Tutoría
          </button>
        </div>

        {tutorias.length === 0 ? (
          <div className="text-center py-16">
            <div className="bg-blue-50 w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-4">
              <BookOpenIcon className="w-12 h-12 text-blue-600" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              No tienes tutorías solicitadas
            </h3>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {tutorias.map((tutoria) => (
              <div
                key={tutoria.id}
                className="border border-gray-200 rounded-lg p-5 hover:shadow-md transition-shadow bg-white"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <h3 className="font-bold text-gray-900 text-lg mb-1">{tutoria.tema}</h3>
                    <p className="text-sm text-gray-600 flex items-center gap-1">
                      <AcademicCapIcon className="w-4 h-4" />
                      {tutoria.materia_nombre}
                    </p>
                  </div>
                  <div
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border ${getEstadoColor(
                      tutoria.estado
                    )}`}
                  >
                    {getEstadoIcon(tutoria.estado)}
                    {tutoria.estado}
                  </div>
                </div>

                <div className="space-y-2 mb-4">
                  <p className="text-sm text-gray-600 flex items-center gap-1">
                    <span className="font-medium">Docente:</span>
                    {tutoria.docente_nombre}
                  </p>
                  <p className="text-xs text-gray-500 flex items-center gap-1">
                    <CalendarIcon className="w-4 h-4" />
                    Solicitado:{' '}
                    {new Date(tutoria.creada_en).toLocaleDateString('es-PE', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </p>
                </div>

                {tutoria.descripcion && (
                  <div className="bg-gray-50 p-3 rounded-lg mb-4">
                    <p className="text-xs text-gray-700 line-clamp-2">{tutoria.descripcion}</p>
                  </div>
                )}

                {tutoria.estado === 'Aceptada' && tutoria.sesion && (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-4">
                    <p className="text-xs font-semibold text-green-900 mb-1">
                      Sesión programada:
                    </p>
                    <p className="text-xs text-green-800">
                      📅 {new Date(tutoria.sesion.fecha).toLocaleDateString('es-PE')}
                    </p>
                    <p className="text-xs text-green-800">
                      🕐 {tutoria.sesion.hora}
                    </p>
                    <p className="text-xs text-green-800">
                      📍 {tutoria.sesion.tipo_sesion}
                    </p>
                  </div>
                )}

                <div className="flex gap-2 pt-3 border-t">
                  {tutoria.estado === 'Pendiente' && (
                    <button
                      onClick={() => handleCancelar(tutoria.id)}
                      className="flex-1 px-3 py-2 text-sm bg-red-50 text-red-700 rounded-lg hover:bg-red-100 transition-colors font-medium"
                    >
                      Cancelar
                    </button>
                  )}
                  {(tutoria.estado === 'Aceptada' || tutoria.estado === 'Programada') && tutoria.sesion_id && (
                    <a
                      href="/estudiante/sesiones"
                      className="flex-1 px-3 py-2 text-sm bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors font-medium text-center"
                    >
                      Ver Sesión
                    </a>
                  )}
                  {(tutoria.estado === 'Finalizada' || tutoria.estado === 'Cancelada') && (
                    <button
                      onClick={() => handleVerHistorial(tutoria.id)}
                      className="flex-1 px-3 py-2 text-sm bg-gray-50 text-gray-700 rounded-lg hover:bg-gray-100 transition-colors font-medium"
                    >
                      Ver Historial
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <SolicitarTutoriaModal
        isOpen={showSolicitarModal}
        onClose={() => setShowSolicitarModal(false)}
        alumnoId={profile?.id || ''}
        onSuccess={loadTutorias}
      />

      {showHistorialModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[80vh] overflow-hidden flex flex-col">
            <div className="bg-gradient-to-r from-gray-600 to-gray-700 px-6 py-4 flex items-center justify-between text-white">
              <h2 className="text-xl font-bold">Historial de la Tutoría</h2>
              <button
                onClick={() => setShowHistorialModal(false)}
                className="hover:bg-white hover:bg-opacity-20 p-2 rounded-full transition-colors"
              >
                <XCircleIcon className="w-6 h-6" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {historial.length === 0 ? (
                <p className="text-center text-gray-500 py-8">No hay historial disponible</p>
              ) : (
                <div className="space-y-4">
                  {historial.map((evento, index) => (
                    <div key={evento.id} className="flex gap-4">
                      <div className="flex flex-col items-center">
                        <div className="w-3 h-3 bg-blue-600 rounded-full"></div>
                        {index < historial.length - 1 && (
                          <div className="w-0.5 h-full bg-gray-300 mt-1"></div>
                        )}
                      </div>
                      <div className="flex-1 pb-6">
                        <p className="font-semibold text-gray-900">{evento.accion}</p>
                        {evento.detalle && (
                          <p className="text-sm text-gray-600 mt-1">{evento.detalle}</p>
                        )}
                        <p className="text-xs text-gray-500 mt-2">
                          {new Date(evento.creada_en).toLocaleString('es-PE')}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t p-4 bg-gray-50">
              <button
                onClick={() => setShowHistorialModal(false)}
                className="w-full px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors font-medium"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Tutorias;
