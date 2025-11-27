import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { getFileIcon } from '../lib/storage';
import toast from 'react-hot-toast';
import { XMarkIcon } from '@heroicons/react/24/outline';

interface Entrega {
  id: number;
  alumno_id: string;
  respuesta_texto: string | null;
  archivo_respuesta_url: string | null;
  nota: number | null;
  estado: string;
  comentarios_docente: string | null;
  fecha_envio: string | null;
  estudiante: string;
}

interface CalificarEvaluacionModalProps {
  isOpen: boolean;
  onClose: () => void;
  evaluacionId: number;
  evaluacionTitulo: string;
  onSuccess: () => void;
}

const CalificarEvaluacionModal: React.FC<CalificarEvaluacionModalProps> = ({
  isOpen,
  onClose,
  evaluacionId,
  evaluacionTitulo,
  onSuccess,
}) => {
  const [entregas, setEntregas] = useState<Entrega[]>([]);
  const [selectedEntrega, setSelectedEntrega] = useState<Entrega | null>(null);
  const [nota, setNota] = useState('');
  const [comentarios, setComentarios] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadEntregas();
    }
  }, [isOpen, evaluacionId]);

  const loadEntregas = async () => {
    try {
      const { data, error } = await supabase
        .from('evaluaciones_alumnos')
        .select(`
          *,
          alumnos:alumno_id (
            estudiante
          )
        `)
        .eq('evaluacion_id', evaluacionId)
        .order('estado', { ascending: false });

      if (error) throw error;

      const entregasData = (data || []).map((item: any) => ({
        ...item,
        estudiante: item.alumnos?.estudiante || 'Desconocido',
      }));

      setEntregas(entregasData);
    } catch (error) {
      console.error('Error loading entregas:', error);
      toast.error('Error al cargar las entregas');
    }
  };

  const handleSelectEntrega = (entrega: Entrega) => {
    setSelectedEntrega(entrega);
    setNota(entrega.nota?.toString() || '');
    setComentarios(entrega.comentarios_docente || '');
  };

  const handleCalificar = async () => {
    if (!selectedEntrega) return;

    const notaNum = parseFloat(nota);
    if (isNaN(notaNum) || notaNum < 0 || notaNum > 20) {
      toast.error('La nota debe estar entre 0 y 20');
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase
        .from('evaluaciones_alumnos')
        .update({
          nota: notaNum,
          estado: 'Calificado',
          comentarios_docente: comentarios || null,
          fecha_calificacion: new Date().toISOString(),
        })
        .eq('id', selectedEntrega.id);

      if (error) throw error;

      toast.success('Evaluación calificada exitosamente');
      setSelectedEntrega(null);
      setNota('');
      setComentarios('');
      loadEntregas();
      onSuccess();
    } catch (error: any) {
      console.error('Error calificando:', error);
      toast.error('Error al calificar');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b sticky top-0 bg-white">
          <h2 className="text-xl font-bold text-gray-900">
            Calificar: {evaluacionTitulo}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6">
          {!selectedEntrega ? (
            <div className="space-y-3">
              <h3 className="font-semibold text-gray-900 mb-4">
                Entregas de los alumnos
              </h3>
              {entregas.length === 0 ? (
                <p className="text-center text-gray-500 py-8">
                  No hay entregas aún
                </p>
              ) : (
                entregas.map((entrega) => (
                  <div
                    key={entrega.id}
                    className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <h4 className="font-medium text-gray-900">
                          {entrega.estudiante}
                        </h4>
                        <div className="flex items-center space-x-4 mt-2 text-sm">
                          <span
                            className={`px-2 py-1 rounded-full text-xs font-medium ${
                              entrega.estado === 'Calificado'
                                ? 'bg-green-100 text-green-800'
                                : entrega.estado === 'Enviado'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-gray-100 text-gray-800'
                            }`}
                          >
                            {entrega.estado}
                          </span>
                          {entrega.nota && (
                            <span className="text-gray-600">
                              Nota: {entrega.nota}
                            </span>
                          )}
                          {entrega.fecha_envio && (
                            <span className="text-gray-500">
                              Enviado:{' '}
                              {new Date(entrega.fecha_envio).toLocaleDateString(
                                'es-PE'
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                      {entrega.estado === 'Enviado' && (
                        <button
                          onClick={() => handleSelectEntrega(entrega)}
                          className="ml-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                        >
                          Calificar
                        </button>
                      )}
                      {entrega.estado === 'Calificado' && (
                        <button
                          onClick={() => handleSelectEntrega(entrega)}
                          className="ml-4 px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700"
                        >
                          Ver/Editar
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="space-y-6">
              <button
                onClick={() => setSelectedEntrega(null)}
                className="text-blue-600 hover:text-blue-700 text-sm"
              >
                ← Volver a la lista
              </button>

              <div>
                <h3 className="font-semibold text-gray-900 mb-4">
                  Entrega de: {selectedEntrega.estudiante}
                </h3>

                {selectedEntrega.respuesta_texto && (
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Respuesta del alumno:
                    </label>
                    <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                      <p className="text-gray-700 whitespace-pre-wrap">
                        {selectedEntrega.respuesta_texto}
                      </p>
                    </div>
                  </div>
                )}

                {selectedEntrega.archivo_respuesta_url && (
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Archivo adjunto:
                    </label>
                    <a
                      href={selectedEntrega.archivo_respuesta_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center space-x-2 px-4 py-2 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100"
                    >
                      <span className="text-xl">
                        {getFileIcon(selectedEntrega.archivo_respuesta_url)}
                      </span>
                      <span>Ver archivo adjunto</span>
                    </a>
                  </div>
                )}

                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Nota (0-20) *
                  </label>
                  <input
                    type="number"
                    value={nota}
                    onChange={(e) => setNota(e.target.value)}
                    min="0"
                    max="20"
                    step="0.5"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Comentarios (opcional)
                  </label>
                  <textarea
                    value={comentarios}
                    onChange={(e) => setComentarios(e.target.value)}
                    rows={4}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Escribe comentarios para el alumno..."
                  />
                </div>

                <div className="flex justify-end space-x-3">
                  <button
                    onClick={() => setSelectedEntrega(null)}
                    disabled={loading}
                    className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={handleCalificar}
                    disabled={loading}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
                  >
                    {loading ? 'Guardando...' : 'Guardar Calificación'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CalificarEvaluacionModal;
