import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';
import { XMarkIcon, AcademicCapIcon, UserIcon } from '@heroicons/react/24/outline';

interface Materia {
  id: number;
  nombre_materia: string;
  docente_id: string;
  docente_nombre: string;
}

interface SolicitarTutoriaModalProps {
  isOpen: boolean;
  onClose: () => void;
  alumnoId: string;
  onSuccess: () => void;
}

const SolicitarTutoriaModal: React.FC<SolicitarTutoriaModalProps> = ({
  isOpen,
  onClose,
  alumnoId,
  onSuccess,
}) => {
  const [materias, setMaterias] = useState<Materia[]>([]);
  const [selectedMateriaId, setSelectedMateriaId] = useState<number | null>(null);
  const [selectedDocenteId, setSelectedDocenteId] = useState<string>('');
  const [tema, setTema] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingMaterias, setLoadingMaterias] = useState(true);

  useEffect(() => {
    if (isOpen) {
      loadMaterias();
    }
  }, [isOpen, alumnoId]);

  useEffect(() => {
    if (selectedMateriaId) {
      const materia = materias.find((m) => m.id === selectedMateriaId);
      if (materia) {
        setSelectedDocenteId(materia.docente_id);
      }
    }
  }, [selectedMateriaId, materias]);

  const loadMaterias = async () => {
    try {
      setLoadingMaterias(true);
      const { data, error } = await supabase
        .from('alumnos_materias')
        .select(`
          materia_id,
          docente_id,
          materia:materias (
            id,
            nombre_materia
          ),
          docente:docentes!docente_id (
            docente
          )
        `)
        .eq('alumno_id', alumnoId);

      if (error) throw error;

      const materiasFormateadas = (data || []).map((item: any) => ({
        id: item.materia?.id,
        nombre_materia: item.materia?.nombre_materia,
        docente_id: item.docente_id,
        docente_nombre: item.docente?.docente || 'Sin docente',
      }));

      setMaterias(materiasFormateadas);
    } catch (error: any) {
      console.error('Error loading materias:', error);
      toast.error('Error al cargar las materias');
    } finally {
      setLoadingMaterias(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedMateriaId || !selectedDocenteId) {
      toast.error('Por favor selecciona una materia');
      return;
    }

    if (!tema.trim()) {
      toast.error('Por favor ingresa el tema de la tutoría');
      return;
    }

    setLoading(true);

    try {
      const { data: solicitud, error: solicitudError } = await supabase
        .from('tutorias_solicitudes')
        .insert({
          alumno_id: alumnoId,
          materia_id: selectedMateriaId,
          docente_id: selectedDocenteId,
          tema: tema.trim(),
          descripcion: descripcion.trim() || null,
          estado: 'Pendiente',
        })
        .select()
        .single();

      if (solicitudError) throw solicitudError;

      const { error: historialError } = await supabase
        .from('tutorias_historial')
        .insert({
          solicitud_id: solicitud.id,
          actor_role: 'Alumno',
          actor_id: alumnoId,
          accion: 'Solicitud creada',
          detalle: `Tema: ${tema}`,
        });

      if (historialError) throw historialError;

      await supabase.from('notificaciones').insert({
        usuario_id: selectedDocenteId,
        tipo: 'tutoria_solicitada',
        mensaje: `Nueva solicitud de tutoría: ${tema}`,
        leido: false,
      });

      toast.success('Solicitud de tutoría enviada exitosamente');
      onSuccess();
      handleClose();
    } catch (error: any) {
      console.error('Error creating tutoria:', error);
      toast.error('Error al crear la solicitud de tutoría');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setSelectedMateriaId(null);
    setSelectedDocenteId('');
    setTema('');
    setDescripcion('');
    onClose();
  };

  if (!isOpen) return null;

  const selectedMateria = materias.find((m) => m.id === selectedMateriaId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4 flex items-center justify-between text-white">
          <div className="flex items-center gap-3">
            <AcademicCapIcon className="w-7 h-7" />
            <div>
              <h2 className="text-xl font-bold">Solicitar Tutoría</h2>
              <p className="text-sm opacity-90">Completa el formulario para solicitar una tutoría</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="text-white hover:bg-white hover:bg-opacity-20 p-2 rounded-full transition-colors"
          >
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {loadingMaterias ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
            </div>
          ) : materias.length === 0 ? (
            <div className="text-center py-8">
              <AcademicCapIcon className="w-16 h-16 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-600">No estás inscrito en ninguna materia</p>
              <p className="text-sm text-gray-500 mt-1">
                Contacta con tu administrador para ser asignado a materias
              </p>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Materia <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <AcademicCapIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <select
                    value={selectedMateriaId || ''}
                    onChange={(e) => setSelectedMateriaId(Number(e.target.value))}
                    required
                    disabled={loading}
                    className="w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:bg-gray-50"
                  >
                    <option value="">Selecciona una materia</option>
                    {materias.map((materia) => (
                      <option key={materia.id} value={materia.id}>
                        {materia.nombre_materia}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {selectedMateria && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <div className="flex items-center gap-2 text-blue-900">
                    <UserIcon className="w-5 h-5" />
                    <div>
                      <p className="text-sm font-medium">Docente asignado:</p>
                      <p className="text-sm">{selectedMateria.docente_nombre}</p>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Tema <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={tema}
                  onChange={(e) => setTema(e.target.value)}
                  required
                  disabled={loading}
                  maxLength={100}
                  placeholder="Ej: Ecuaciones cuadráticas, Verbos irregulares..."
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:bg-gray-50"
                />
                <p className="text-xs text-gray-500 mt-1">
                  {tema.length}/100 caracteres
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Descripción (opcional)
                </label>
                <textarea
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  disabled={loading}
                  rows={4}
                  maxLength={500}
                  placeholder="Describe brevemente qué aspectos del tema necesitas reforzar o qué dudas tienes..."
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:bg-gray-50 resize-none"
                />
                <p className="text-xs text-gray-500 mt-1">
                  {descripcion.length}/500 caracteres
                </p>
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={loading}
                  className="px-5 py-2.5 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50 font-medium"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={loading || !selectedMateriaId || !tema.trim()}
                  className="px-6 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium flex items-center gap-2"
                >
                  {loading && (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  )}
                  {loading ? 'Enviando...' : 'Enviar Solicitud'}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
};

export default SolicitarTutoriaModal;
