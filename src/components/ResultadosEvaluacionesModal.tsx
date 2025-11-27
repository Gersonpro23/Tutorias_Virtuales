import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { downloadFileFromUrl } from '../lib/storage'; 
import toast from 'react-hot-toast';
import {
  XMarkIcon,
  ChartBarIcon,
  CheckCircleIcon,
  ClockIcon,
  AcademicCapIcon,
  DocumentTextIcon,
  PaperClipIcon,
  ArrowDownTrayIcon,
} from '@heroicons/react/24/outline';

interface Evaluacion {
  id: number;
  titulo: string;
  descripcion: string | null;
  fecha_limite: string;
  archivo_url: string | null;
  grado_id: number;
  seccion_id: number;
}

interface Grado {
  id: number;
  nombre: string;
}

interface Seccion {
  id: number;
  nombre: string;
}

interface AlumnoEvaluacion {
  id: number;
  alumno_id: string;
  estado: string;
  nota: number | null;
  archivo_url: string | null;
  respuesta_texto: string | null;
  fecha_entrega: string | null;
  // Supabase devuelve array, pero lo transformaremos a objeto
  alumnos: {
    estudiante: string;
    dni: string;
  };
}

interface ResultadosEvaluacionesModalProps {
  isOpen: boolean;
  onClose: () => void;
  docenteId: string;
}

const ResultadosEvaluacionesModal: React.FC<ResultadosEvaluacionesModalProps> = ({
  isOpen,
  onClose,
  docenteId,
}) => {
  const [grados, setGrados] = useState<Grado[]>([]);
  const [secciones, setSecciones] = useState<Seccion[]>([]);
  const [gradoId, setGradoId] = useState<number | null>(null);
  const [seccionId, setSeccionId] = useState<number | null>(null);
  const [evaluaciones, setEvaluaciones] = useState<Evaluacion[]>([]);
  const [selectedEvaluacion, setSelectedEvaluacion] = useState<Evaluacion | null>(null);
  const [alumnosEvaluaciones, setAlumnosEvaluaciones] = useState<AlumnoEvaluacion[]>([]);
  const [loading, setLoading] = useState(false);
  const [calificandoId, setCalificandoId] = useState<number | null>(null);
  const [nota, setNota] = useState('');
  
  const [viewingSubmission, setViewingSubmission] = useState<AlumnoEvaluacion | null>(null);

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

      const { data, error } = await supabase
        .from('evaluaciones')
        .select('id, titulo, descripcion, fecha_limite, archivo_url, grado_id, seccion_id')
        .eq('docente_id', docenteId)
        .eq('grado_id', gradoId)
        .eq('seccion_id', seccionId)
        .order('creada_en', { ascending: false });

      if (error) throw error;
      setEvaluaciones(data || []);
    } catch (error: any) {
      console.error('Error loading evaluaciones:', error);
      toast.error('Error al cargar las evaluaciones');
    } finally {
      setLoading(false);
    }
  };

  const loadAlumnosEvaluaciones = async (evaluacionId: number) => {
    try {
      setLoading(true);

      const { data, error } = await supabase
        .from('evaluaciones_alumnos')
        .select(
          `
          id,
          alumno_id,
          estado,
          nota,
          archivo_url,
          respuesta_texto,
          fecha_entrega,
          alumnos:alumno_id(estudiante, dni)
        `
        )
        .eq('evaluacion_id', evaluacionId);
        // .order('alumnos(estudiante)'); // Ordenar por relación a veces falla en supabase-js simple, mejor ordenar en cliente

      if (error) throw error;

      // --- CORRECCIÓN IMPORTANTE ---
      // Transformamos los datos: Si 'alumnos' es un array, tomamos el primer elemento.
      // Esto hace que coincida con la interfaz AlumnoEvaluacion
      const dataTransformada = (data || []).map((item: any) => ({
        ...item,
        alumnos: Array.isArray(item.alumnos) ? item.alumnos[0] : item.alumnos
      }));

      // Ordenamos manualmente por nombre de estudiante ya que lo tenemos limpio
      dataTransformada.sort((a: any, b: any) => 
        (a.alumnos?.estudiante || '').localeCompare(b.alumnos?.estudiante || '')
      );

      setAlumnosEvaluaciones(dataTransformada);

    } catch (error: any) {
      console.error('Error loading alumnos evaluaciones:', error);
      toast.error('Error al cargar los resultados');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectEvaluacion = (evaluacion: Evaluacion) => {
    setSelectedEvaluacion(evaluacion);
    loadAlumnosEvaluaciones(evaluacion.id);
  };

  const handleCalificar = (e: React.MouseEvent, alumnoEvaluacionId: number, notaActual: number | null) => {
    e.stopPropagation(); 
    setCalificandoId(alumnoEvaluacionId);
    setNota(notaActual?.toString() || '');
  };

  const handleSaveNota = async (e: React.MouseEvent, alumnoEvaluacion: AlumnoEvaluacion) => {
    e.stopPropagation();
    const notaNumero = parseFloat(nota);

    if (isNaN(notaNumero) || notaNumero < 0 || notaNumero > 20) {
      toast.error('La nota debe estar entre 0 y 20');
      return;
    }

    try {
      const { error } = await supabase
        .from('evaluaciones_alumnos')
        .update({
          nota: notaNumero,
          estado: 'Calificado',
          fecha_entrega: alumnoEvaluacion.fecha_entrega || new Date().toISOString(),
        })
        .eq('id', alumnoEvaluacion.id);

      if (error) throw error;

      await supabase.from('notificaciones').insert({
        usuario_id: alumnoEvaluacion.alumno_id,
        tipo: 'evaluacion_calificada',
        mensaje: `Tu evaluación "${selectedEvaluacion?.titulo}" ha sido calificada. Nota: ${notaNumero}`,
        leido: false,
      });

      toast.success('Nota guardada exitosamente');
      setCalificandoId(null);
      setNota('');

      if (selectedEvaluacion) {
        loadAlumnosEvaluaciones(selectedEvaluacion.id);
      }
    } catch (error: any) {
      console.error('Error saving nota:', error);
      toast.error('Error al guardar la nota');
    }
  };

  const handleBack = () => {
    setSelectedEvaluacion(null);
    setAlumnosEvaluaciones([]);
    setCalificandoId(null);
    setNota('');
  };

  const handleViewSubmission = (submission: AlumnoEvaluacion) => {
    if (submission.estado !== 'Pendiente') {
      setViewingSubmission(submission);
    }
  };

  const handleDownload = async (url: string) => {
    const toastId = toast.loading('Descargando archivo...');
    try {
      const nombreArchivo = url.split('/').pop() || 'entrega_alumno';
      const nombreLimpio = nombreArchivo.replace(/^\d+_[^_]+_/, '');
      await downloadFileFromUrl(url, nombreLimpio);
      toast.dismiss(toastId);
      toast.success('Descarga completada');
    } catch (error) {
      console.error('Error descarga:', error);
      toast.dismiss(toastId);
      toast.error('Error al descargar');
    }
  };

  const formatDatePeru = (dateString: string | null) => {
    if (!dateString) return '-';
    
    const safeDateString = (dateString.endsWith('Z') || dateString.includes('+'))
      ? dateString 
      : dateString + 'Z';

    try {
      const date = new Date(safeDateString);
      return new Intl.DateTimeFormat('es-PE', {
        timeZone: 'America/Lima',
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      }).format(date);
    } catch (e) {
      console.error("Error formateando fecha:", e);
      return dateString;
    }
  };

  const getEstadoBadge = (estado: string) => {
    switch (estado) {
      case 'Pendiente':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
            <ClockIcon className="w-4 h-4 mr-1" />
            Pendiente
          </span>
        );
      case 'Entregado':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
            <CheckCircleIcon className="w-4 h-4 mr-1" />
            Entregado
          </span>
        );
      case 'Calificado':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
            <CheckCircleIcon className="w-4 h-4 mr-1" />
            Calificado
          </span>
        );
      default:
        return null;
    }
  };

  if (!isOpen) return null;

  return (
    <>
      {/* --- MODAL PRINCIPAL --- */}
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
        <div className="bg-white rounded-lg shadow-xl max-w-6xl w-full max-h-[90vh] overflow-y-auto">
          <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between z-10">
            <div>
              <h2 className="text-xl font-bold text-gray-900">
                {selectedEvaluacion
                  ? `Resultados: ${selectedEvaluacion.titulo}`
                  : 'Ver Resultados de Evaluaciones'}
              </h2>
              <p className="text-sm text-gray-600">
                {selectedEvaluacion
                  ? 'Califica las entregas de los alumnos. Haz clic en un alumno para ver detalles.'
                  : 'Selecciona grado, sección y evaluación'}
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
            {!selectedEvaluacion && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Grado
                  </label>
                  <select
                    value={gradoId || ''}
                    onChange={(e) => setGradoId(parseInt(e.target.value) || null)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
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
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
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
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
              </div>
            ) : !gradoId || !seccionId ? (
              <div className="text-center py-12">
                <ChartBarIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500">Selecciona un grado y sección para comenzar</p>
              </div>
            ) : !selectedEvaluacion ? (
              <div className="space-y-4">
                {evaluaciones.length === 0 ? (
                  <div className="text-center py-12">
                    <ChartBarIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                    <p className="text-gray-500">No hay evaluaciones creadas</p>
                  </div>
                ) : (
                  evaluaciones.map((evaluacion) => (
                    <button
                      key={evaluacion.id}
                      onClick={() => handleSelectEvaluacion(evaluacion)}
                      className="w-full text-left border border-gray-200 rounded-lg p-4 hover:shadow-md hover:border-purple-300 transition-all"
                    >
                      <h3 className="font-semibold text-gray-900 text-lg">
                        {evaluacion.titulo}
                      </h3>
                      {evaluacion.descripcion && (
                        <p className="text-sm text-gray-600 mt-1">
                          {evaluacion.descripcion}
                        </p>
                      )}
                      <p className="text-sm text-gray-500 mt-2">
                        Fecha límite:{' '}
                        {formatDatePeru(evaluacion.fecha_limite)}
                      </p>
                    </button>
                  ))
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <button
                  onClick={handleBack}
                  className="text-purple-600 hover:text-purple-700 text-sm font-medium mb-4"
                >
                  ← Volver a la lista
                </button>

                {alumnosEvaluaciones.length === 0 ? (
                  <div className="text-center py-12">
                    <AcademicCapIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                    <p className="text-gray-500">No hay alumnos asignados</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Alumno
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Estado
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Fecha Entrega
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Nota
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Acciones
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {alumnosEvaluaciones.map((alumnoEval) => (
                          <tr 
                            key={alumnoEval.id} 
                            className="hover:bg-purple-50 cursor-pointer transition-colors"
                            onClick={() => handleViewSubmission(alumnoEval)}
                          >
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div>
                                <div className="text-sm font-medium text-gray-900">
                                  {/* Ya no necesitamos 'as any' porque el tipo es correcto */}
                                  {alumnoEval.alumnos?.estudiante}
                                </div>
                                <div className="text-sm text-gray-500">
                                  DNI: {alumnoEval.alumnos?.dni}
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              {getEstadoBadge(alumnoEval.estado)}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                              {formatDatePeru(alumnoEval.fecha_entrega)}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              {calificandoId === alumnoEval.id ? (
                                <input
                                  type="number"
                                  min="0"
                                  max="20"
                                  step="0.5"
                                  value={nota}
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={(e) => setNota(e.target.value)}
                                  className="w-20 px-2 py-1 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-purple-500"
                                  placeholder="0-20"
                                  autoFocus
                                />
                              ) : (
                                <span className={`text-sm font-bold ${alumnoEval.nota !== null ? (alumnoEval.nota >= 11 ? 'text-blue-600' : 'text-red-600') : 'text-gray-400'}`}>
                                  {alumnoEval.nota !== null ? alumnoEval.nota : '-'}
                                </span>
                              )}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm">
                              {calificandoId === alumnoEval.id ? (
                                <div className="flex space-x-2">
                                  <button
                                    onClick={(e) => handleSaveNota(e, alumnoEval)}
                                    className="text-green-600 hover:text-green-700 font-medium"
                                  >
                                    Guardar
                                  </button>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setCalificandoId(null);
                                      setNota('');
                                    }}
                                    className="text-gray-600 hover:text-gray-700"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              ) : (
                                <button
                                  onClick={(e) => handleCalificar(e, alumnoEval.id, alumnoEval.nota)}
                                  className="text-purple-600 hover:text-purple-700 font-medium"
                                >
                                  Calificar
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* --- MODAL DE DETALLE DE ENTREGA --- */}
      {viewingSubmission && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black bg-opacity-60 p-4">
          <div className="bg-white rounded-lg shadow-2xl max-w-2xl w-full animate-fade-in">
            <div className="flex justify-between items-center p-5 border-b border-gray-100">
              <div>
                <h3 className="text-lg font-bold text-gray-900">Detalle de la Entrega</h3>
                {/* Corrección aquí también */}
                <p className="text-sm text-gray-500">{viewingSubmission.alumnos?.estudiante}</p>
              </div>
              <button 
                onClick={() => setViewingSubmission(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                <XMarkIcon className="w-6 h-6" />
              </button>
            </div>
            
            <div className="p-6 space-y-6">
              {/* Fecha de Entrega */}
              <div className="flex items-start gap-3">
                <ClockIcon className="w-5 h-5 text-gray-400 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-gray-700">Fecha de entrega</p>
                  <p className="text-gray-600">
                    {formatDatePeru(viewingSubmission.fecha_entrega)}
                  </p>
                </div>
              </div>

              {/* Respuesta de Texto */}
              <div className="flex items-start gap-3">
                <DocumentTextIcon className="w-5 h-5 text-gray-400 mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-700 mb-1">Respuesta del alumno</p>
                  <div className="bg-gray-50 p-3 rounded-lg border border-gray-200 text-gray-700 text-sm min-h-[60px] whitespace-pre-wrap">
                    {viewingSubmission.respuesta_texto || <span className="italic text-gray-400">Sin respuesta de texto.</span>}
                  </div>
                </div>
              </div>

              {/* Archivo Adjunto */}
              <div className="flex items-start gap-3">
                <PaperClipIcon className="w-5 h-5 text-gray-400 mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-700 mb-1">Archivo adjunto</p>
                  {viewingSubmission.archivo_url ? (
                    <div className="flex items-center justify-between p-3 bg-blue-50 border border-blue-100 rounded-lg">
                      <span className="text-sm text-blue-800 truncate max-w-[250px]">
                        {viewingSubmission.archivo_url.split('/').pop()?.replace(/^\d+_[^_]+_/, '')}
                      </span>
                      <button
                        onClick={() => handleDownload(viewingSubmission.archivo_url!)}
                        className="text-blue-600 hover:text-blue-800 font-medium text-sm flex items-center gap-1"
                      >
                        <ArrowDownTrayIcon className="w-4 h-4" />
                        Descargar
                      </button>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500 italic">No se adjuntó ningún archivo.</p>
                  )}
                </div>
              </div>
            </div>

            <div className="p-5 border-t border-gray-100 flex justify-end">
              <button
                onClick={() => setViewingSubmission(null)}
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ResultadosEvaluacionesModal;