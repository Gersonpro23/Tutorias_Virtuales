import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import toast from 'react-hot-toast';
import { AcademicCapIcon, UserIcon, XMarkIcon, ClockIcon } from '@heroicons/react/24/outline';
import ResolverEvaluacionModal from '../../components/ResolverEvaluacionModal';

interface Materia {
  id: number;
  nombre_materia: string;
  docente_id: string;
  docente?: { docente: string };
  color?: string;
}

interface Evaluacion {
  id: number;
  evaluacion_id: number;
  titulo: string;
  descripcion: string | null;
  fecha_limite: string;
  archivo_url: string | null;
  estado: string;
  respuesta_texto: string | null;
  archivo_respuesta_url: string | null;
  materia_nombre: string;
  docente_id: string;
}

const coloresMateria = [
  'from-blue-500 to-blue-600',
  'from-green-500 to-green-600',
  'from-purple-500 to-purple-600',
  'from-red-500 to-red-600',
  'from-yellow-500 to-yellow-600',
  'from-pink-500 to-pink-600',
  'from-indigo-500 to-indigo-600',
  'from-teal-500 to-teal-600',
];

const MisMaterias: React.FC = () => {
  const { profile } = useAuth();
  const [materias, setMaterias] = useState<Materia[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMateria, setSelectedMateria] = useState<Materia | null>(null);
  const [evaluaciones, setEvaluaciones] = useState<Evaluacion[]>([]);
  const [loadingEvaluaciones, setLoadingEvaluaciones] = useState(false);
  const [selectedEvaluacion, setSelectedEvaluacion] = useState<Evaluacion | null>(null);
  const [showResolverModal, setShowResolverModal] = useState(false);

  useEffect(() => {
    if (profile?.id) {
      loadMaterias();
    }
  }, [profile]);

  useEffect(() => {
    if (selectedMateria) {
      loadEvaluaciones();
    }
  }, [selectedMateria]);

  const loadMaterias = async () => {
    try {
      setLoading(true);

      const { data, error } = await supabase
        .from('alumnos_materias')
        .select(
          `
          materia_id,
          docente_id,
          materia:materias(id, nombre_materia),
          docente:docentes(docente)
        `
        )
        .eq('alumno_id', profile?.id);

      if (error) throw error;

      const materiasConColor = (data || []).map((item: any, index) => ({
        id: item.materia?.id,
        nombre_materia: item.materia?.nombre_materia,
        docente_id: item.docente_id,
        docente: item.docente,
        color: coloresMateria[index % coloresMateria.length],
      }));

      setMaterias(materiasConColor);
    } catch (error: any) {
      console.error('Error loading materias:', error);
      toast.error('Error al cargar las materias');
    } finally {
      setLoading(false);
    }
  };

  const loadEvaluaciones = async () => {
    if (!selectedMateria) return;

    try {
      setLoadingEvaluaciones(true);

      const { data, error } = await supabase
        .from('evaluaciones_alumnos')
        .select(`
          id,
          evaluacion_id,
          estado,
          respuesta_texto,
          archivo_url,
          docente_id,
          evaluaciones:evaluacion_id (
            titulo,
            descripcion,
            fecha_limite,
            archivo_url
          )
        `)
        .eq('alumno_id', profile?.id)
        .eq('docente_id', selectedMateria.docente_id)
        .eq('estado', 'Pendiente');

      if (error) throw error;

      const evaluacionesFormateadas = (data || [])
        .filter((item: any) => item.evaluaciones)
        .map((item: any) => ({
          id: item.id,
          evaluacion_id: item.evaluacion_id,
          titulo: item.evaluaciones.titulo,
          descripcion: item.evaluaciones.descripcion,
          fecha_limite: item.evaluaciones.fecha_limite,
          archivo_url: item.evaluaciones.archivo_url,
          estado: item.estado,
          respuesta_texto: item.respuesta_texto,
          archivo_respuesta_url: item.archivo_url,
          materia_nombre: selectedMateria.nombre_materia,
          docente_id: item.docente_id,
        }))
        .sort((a: any, b: any) => new Date(a.fecha_limite).getTime() - new Date(b.fecha_limite).getTime());

      setEvaluaciones(evaluacionesFormateadas);
    } catch (error: any) {
      console.error('Error loading evaluaciones:', error);
      toast.error('Error al cargar las evaluaciones');
    } finally {
      setLoadingEvaluaciones(false);
    }
  };

  const handleResolverEvaluacion = (evaluacion: Evaluacion) => {
    setSelectedEvaluacion(evaluacion);
    setShowResolverModal(true);
  };

  const handleCloseResolverModal = () => {
    setShowResolverModal(false);
    setSelectedEvaluacion(null);
  };

  const handleSuccessResolver = () => {
    loadEvaluaciones();
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 lg:p-6">
        <div className="flex items-center mb-6">
          <AcademicCapIcon className="w-8 h-8 text-primary mr-3" />
          <div>
            <h2 className="text-xl lg:text-2xl font-bold text-gray-900">Mis Materias</h2>
            <p className="text-sm text-gray-600 mt-1">
              Materias en las que estás inscrito este periodo
            </p>
          </div>
        </div>

        {materias.length === 0 ? (
          <div className="text-center py-12">
            <AcademicCapIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500 font-medium">Aún no estás inscrito en ninguna materia.</p>
            <p className="text-sm text-gray-400 mt-1">
              Contacta con tu administrador para ser asignado a tus materias
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {materias.map((materia) => (
              <div
                key={materia.id}
                onClick={() => setSelectedMateria(materia)}
                className="cursor-pointer group"
              >
                <div
                  className={`bg-gradient-to-br ${materia.color} rounded-lg shadow-md hover:shadow-xl transition-all duration-300 transform hover:scale-105 p-6 text-white h-48 flex flex-col justify-between`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div className="bg-white bg-opacity-20 rounded-full p-3">
                        <AcademicCapIcon className="w-6 h-6" />
                      </div>
                    </div>
                    <h3 className="text-xl font-bold mb-2 line-clamp-2">
                      {materia.nombre_materia}
                    </h3>
                  </div>
                  <div className="flex items-center text-sm">
                    <UserIcon className="w-4 h-4 mr-2" />
                    <span className="truncate">{materia.docente?.docente || 'Sin docente'}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedMateria && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
            <div
              className={`bg-gradient-to-r ${selectedMateria.color} px-6 py-4 flex items-center justify-between text-white`}
            >
              <div>
                <h3 className="text-2xl font-bold">{selectedMateria.nombre_materia}</h3>
                <p className="text-sm mt-1 opacity-90">
                  Docente: {selectedMateria.docente?.docente || 'Sin docente'}
                </p>
              </div>
              <button
                onClick={() => setSelectedMateria(null)}
                className="hover:bg-white hover:bg-opacity-20 p-2 rounded-full transition-colors"
              >
                <XMarkIcon className="w-6 h-6" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              <div className="space-y-6">
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <h4 className="font-semibold text-blue-900 mb-2 flex items-center gap-2">
                    <AcademicCapIcon className="w-5 h-5" />
                    Información de la Materia
                  </h4>
                  <div className="space-y-2 text-sm text-blue-800">
                    <p>
                      <strong>Materia:</strong> {selectedMateria.nombre_materia}
                    </p>
                    <p>
                      <strong>Docente:</strong> {selectedMateria.docente?.docente || 'Sin docente'}
                    </p>
                  </div>
                </div>

                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                  <h4 className="font-semibold text-yellow-900 mb-3 flex items-center gap-2">
                    <ClockIcon className="w-5 h-5" />
                    Evaluaciones Pendientes
                  </h4>
                  {loadingEvaluaciones ? (
                    <div className="flex justify-center py-4">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-yellow-600"></div>
                    </div>
                  ) : evaluaciones.length === 0 ? (
                    <p className="text-sm text-yellow-700">
                      No tienes evaluaciones pendientes en esta materia.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {evaluaciones.map((evaluacion) => (
                        <div
                          key={evaluacion.id}
                          className="bg-white p-4 rounded-lg border border-yellow-300 shadow-sm hover:shadow-md transition-shadow"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1">
                              <h5 className="font-semibold text-gray-900 mb-1">
                                {evaluacion.titulo}
                              </h5>
                              <p className="text-xs text-gray-600 mb-2 flex items-center gap-1">
                                <ClockIcon className="w-4 h-4" />
                                Límite:{' '}
                                {new Date(evaluacion.fecha_limite).toLocaleDateString('es-PE', {
                                  year: 'numeric',
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </p>
                              {evaluacion.descripcion && (
                                <p className="text-xs text-gray-500 line-clamp-2">
                                  {evaluacion.descripcion}
                                </p>
                              )}
                            </div>
                            <button
                              onClick={() => handleResolverEvaluacion(evaluacion)}
                              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm font-medium whitespace-nowrap"
                            >
                              Resolver
                            </button>
                          </div>
                        </div>
                      ))}
                      <a
                        href="/estudiante/evaluaciones"
                        className="block mt-3 text-center text-sm text-blue-600 hover:text-blue-700 font-medium"
                      >
                        Ver todas mis evaluaciones →
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="border-t p-4 bg-gray-50">
              <button
                onClick={() => setSelectedMateria(null)}
                className="w-full px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors font-medium"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      <ResolverEvaluacionModal
        isOpen={showResolverModal}
        onClose={handleCloseResolverModal}
        evaluacion={selectedEvaluacion}
        alumnoId={profile?.id || ''}
        onSuccess={handleSuccessResolver}
      />
    </div>
  );
};

export default MisMaterias;
