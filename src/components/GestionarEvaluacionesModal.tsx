import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { uploadFile, validateFile, downloadFileFromUrl } from '../lib/storage';
import toast from 'react-hot-toast';
import {
  XMarkIcon,
  PencilIcon,
  TrashIcon,
  DocumentTextIcon,
  CloudArrowUpIcon,
  ArrowDownTrayIcon,
} from '@heroicons/react/24/outline';

interface Evaluacion {
  id: number;
  titulo: string;
  descripcion: string | null;
  fecha_limite: string;
  archivo_url: string | null;
  creada_en: string;
  grado_id: number;
  seccion_id: number;
  total_alumnos?: number;
}

interface Grado {
  id: number;
  nombre: string;
}

interface Seccion {
  id: number;
  nombre: string;
}

interface GestionarEvaluacionesModalProps {
  isOpen: boolean;
  onClose: () => void;
  docenteId: string;
}

const GestionarEvaluacionesModal: React.FC<GestionarEvaluacionesModalProps> = ({
  isOpen,
  onClose,
  docenteId,
}) => {
  const [grados, setGrados] = useState<Grado[]>([]);
  const [secciones, setSecciones] = useState<Seccion[]>([]);
  const [gradoId, setGradoId] = useState<number | null>(null);
  const [seccionId, setSeccionId] = useState<number | null>(null);
  const [evaluaciones, setEvaluaciones] = useState<Evaluacion[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingEvaluacion, setEditingEvaluacion] = useState<Evaluacion | null>(null);
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [fechaLimite, setFechaLimite] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadGradosYSecciones();
    }
  }, [isOpen]);

  useEffect(() => {
    if (gradoId && seccionId) {
      loadEvaluaciones();
    }
  }, [gradoId, seccionId]);

  const loadGradosYSecciones = async () => {
    try {
      const [gradosRes, seccionesRes] = await Promise.all([
        supabase.from('grados').select('*').order('nombre'),
        supabase.from('secciones').select('*').order('nombre'),
      ]);

      if (gradosRes.error) throw gradosRes.error;
      if (seccionesRes.error) throw seccionesRes.error;

      setGrados(gradosRes.data || []);
      setSecciones(seccionesRes.data || []);
    } catch (error: any) {
      console.error('Error loading grados/secciones:', error);
      toast.error('Error al cargar grados y secciones');
    }
  };

  const loadEvaluaciones = async () => {
    try {
      setLoading(true);

      const { data: evaluacionesData, error } = await supabase
        .from('evaluaciones')
        .select('*')
        .eq('docente_id', docenteId)
        .eq('grado_id', gradoId)
        .eq('seccion_id', seccionId)
        .order('creada_en', { ascending: false });

      if (error) throw error;

      const evaluacionesConTotal = await Promise.all(
        (evaluacionesData || []).map(async (ev) => {
          const { count } = await supabase
            .from('evaluaciones_alumnos')
            .select('*', { count: 'exact', head: true })
            .eq('evaluacion_id', ev.id);

          return { ...ev, total_alumnos: count || 0 };
        })
      );

      setEvaluaciones(evaluacionesConTotal);
    } catch (error: any) {
      console.error('Error loading evaluaciones:', error);
      toast.error('Error al cargar las evaluaciones');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (evaluacion: Evaluacion) => {
    setEditingEvaluacion(evaluacion);
    setTitulo(evaluacion.titulo);
    setDescripcion(evaluacion.descripcion || '');
    setFechaLimite(
      new Date(evaluacion.fecha_limite).toISOString().slice(0, 16)
    );
  };

  const handleCancelEdit = () => {
    setEditingEvaluacion(null);
    setTitulo('');
    setDescripcion('');
    setFechaLimite('');
    setFile(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      const validation = validateFile(selectedFile);
      if (!validation.valid) {
        toast.error(validation.error || 'Archivo no válido');
        return;
      }
      setFile(selectedFile);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!editingEvaluacion) return;

    try {
      setUploading(true);

      let archivoUrl = editingEvaluacion.archivo_url;
      if (file) {
        const uploadResult = await uploadFile(file, 'evaluaciones', docenteId);
        
        if (!uploadResult.success) {
          throw new Error(uploadResult.error);
        }
        // CORRECCIÓN: Usamos || null para asegurar que sea compatible con el tipo 'string | null'
        archivoUrl = uploadResult.url || null;
      }

      const { error } = await supabase
        .from('evaluaciones')
        .update({
          titulo: titulo.trim(),
          descripcion: descripcion.trim() || null,
          fecha_limite: new Date(fechaLimite).toISOString(),
          archivo_url: archivoUrl,
        })
        .eq('id', editingEvaluacion.id);

      if (error) throw error;

      toast.success('Evaluación actualizada');
      handleCancelEdit();
      loadEvaluaciones();
    } catch (error: any) {
      console.error('Error updating evaluacion:', error);
      toast.error('Error al actualizar la evaluación');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (evaluacion: Evaluacion) => {
    if (
      !confirm(
        `¿Estás seguro de eliminar la evaluación "${evaluacion.titulo}"? Esto eliminará también las entregas de los alumnos.`
      )
    )
      return;

    try {
      const { error } = await supabase
        .from('evaluaciones')
        .delete()
        .eq('id', evaluacion.id);

      if (error) throw error;

      toast.success('Evaluación eliminada');
      loadEvaluaciones();
    } catch (error: any) {
      console.error('Error deleting evaluacion:', error);
      toast.error('Error al eliminar la evaluación');
    }
  };

  // Función para forzar la descarga del archivo
  const handleDownload = async (url: string) => {
    const toastId = toast.loading('Iniciando descarga...');
    try {
      // Extraemos un nombre legible del archivo
      const nombreArchivo = url.split('/').pop() || 'archivo_adjunto';
      const nombreLimpio = nombreArchivo.replace(/^\d+_[^_]+_/, ''); // Limpia timestamps si los usas
      
      await downloadFileFromUrl(url, nombreLimpio);
      toast.dismiss(toastId);
      toast.success('Descarga completada');
    } catch (error) {
      console.error('Error en descarga:', error);
      toast.dismiss(toastId);
      toast.error('Error al descargar el archivo');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-5xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between z-10">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              Gestionar Evaluaciones
            </h2>
            <p className="text-sm text-gray-600">
              Editar o eliminar evaluaciones existentes
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6">
          {!editingEvaluacion && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Grado
                </label>
                <select
                  value={gradoId || ''}
                  onChange={(e) => setGradoId(parseInt(e.target.value) || null)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                >
                  <option value="">Seleccione un grado</option>
                  {grados.map((grado) => (
                    <option key={grado.id} value={grado.id}>
                      {grado.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Sección
                </label>
                <select
                  value={seccionId || ''}
                  onChange={(e) => setSeccionId(parseInt(e.target.value) || null)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                >
                  <option value="">Seleccione una sección</option>
                  {secciones.map((seccion) => (
                    <option key={seccion.id} value={seccion.id}>
                      {seccion.nombre}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600"></div>
            </div>
          ) : !gradoId || !seccionId ? (
            <div className="text-center py-12">
              <DocumentTextIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">Selecciona un grado y sección para ver evaluaciones</p>
            </div>
          ) : evaluaciones.length === 0 ? (
            <div className="text-center py-12">
              <DocumentTextIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">No hay evaluaciones creadas</p>
              <p className="text-sm text-gray-400 mt-2">
                Crea una evaluación para comenzar
              </p>
            </div>
          ) : editingEvaluacion ? (
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                <p className="text-sm font-medium text-blue-900">
                  Editando evaluación
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Título *
                </label>
                <input
                  type="text"
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Descripción
                </label>
                <textarea
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  rows={4}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Fecha Límite *
                </label>
                <input
                  type="datetime-local"
                  value={fechaLimite}
                  onChange={(e) => setFechaLimite(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Cambiar Archivo (Opcional)
                </label>
                
                {editingEvaluacion.archivo_url && !file && (
                  <div className="flex items-center gap-2 mb-2 text-sm text-gray-600">
                    <span>Archivo actual:</span>
                    <button
                      type="button"
                      onClick={() => handleDownload(editingEvaluacion.archivo_url!)}
                      className="text-blue-600 hover:text-blue-800 hover:underline font-medium bg-transparent border-none cursor-pointer flex items-center gap-1"
                    >
                      <ArrowDownTrayIcon className="w-4 h-4" />
                      Descargar archivo
                    </button>
                  </div>
                )}

                <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center">
                  <CloudArrowUpIcon className="w-10 h-10 text-gray-400 mx-auto mb-2" />
                  <label className="cursor-pointer">
                    <span className="text-blue-600 hover:text-blue-700 font-medium">
                      Seleccionar nuevo archivo
                    </span>
                    <input
                      type="file"
                      onChange={handleFileChange}
                      className="hidden"
                      accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png"
                    />
                  </label>
                  {file && (
                    <p className="text-sm text-green-600 mt-2 font-medium">
                      ✓ {file.name}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-300"
                >
                  {uploading ? 'Guardando...' : 'Guardar Cambios'}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              {evaluaciones.map((evaluacion) => (
                <div
                  key={evaluacion.id}
                  className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900 text-lg">
                        {evaluacion.titulo}
                      </h3>
                      {evaluacion.descripcion && (
                        <p className="text-sm text-gray-600 mt-2">
                          {evaluacion.descripcion}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-3 text-sm text-gray-500">
                        <span>
                          Creada:{' '}
                          {new Date(evaluacion.creada_en).toLocaleDateString(
                            'es-PE'
                          )}
                        </span>
                        <span>
                          Límite:{' '}
                          {new Date(evaluacion.fecha_limite).toLocaleDateString(
                            'es-PE'
                          )}{' '}
                          {new Date(evaluacion.fecha_limite).toLocaleTimeString(
                            'es-PE',
                            { hour: '2-digit', minute: '2-digit' }
                          )}
                        </span>
                        <span>{evaluacion.total_alumnos} alumno(s)</span>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2 ml-4">
                      <button
                        onClick={() => handleEdit(evaluacion)}
                        className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Editar"
                      >
                        <PencilIcon className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() => handleDelete(evaluacion)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Eliminar"
                      >
                        <TrashIcon className="w-5 h-5" />
                      </button>
                    </div>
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

export default GestionarEvaluacionesModal;