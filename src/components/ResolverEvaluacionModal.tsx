import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { uploadFile, validateFile, downloadFileFromUrl } from '../lib/storage';
import toast from 'react-hot-toast';
import {
  XMarkIcon,
  CloudArrowUpIcon,
  PaperAirplaneIcon,
  DocumentIcon,
  DocumentArrowDownIcon
} from '@heroicons/react/24/outline';

interface EvaluacionData {
  id: number;
  evaluacion_id: number;
  titulo: string;
  descripcion: string | null;
  fecha_limite: string;
  archivo_url: string | null;
  materia_nombre: string;
  respuesta_texto: string | null;
  archivo_respuesta_url: string | null;
  estado: string;
  docente_id: string;
  nota: number | null;
  fecha_entrega: string | null;
}

interface ResolverEvaluacionModalProps {
  isOpen: boolean;
  onClose: () => void;
  evaluacion: EvaluacionData | null;
  alumnoId: string;
  onSuccess: () => void;
  readOnly?: boolean; // Propiedad para controlar el modo lectura
}

const ResolverEvaluacionModal: React.FC<ResolverEvaluacionModalProps> = ({
  isOpen,
  onClose,
  evaluacion,
  alumnoId,
  onSuccess,
  readOnly = false,
}) => {
  const [respuestaTexto, setRespuestaTexto] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // Efecto para cargar los datos cuando se abre el modal
  useEffect(() => {
    if (evaluacion) {
      setRespuestaTexto(evaluacion.respuesta_texto || '');
      setFile(null);
    }
  }, [evaluacion]);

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

  const handleSubmit = async () => {
    if (!evaluacion) return;

    if (!respuestaTexto.trim() && !file && !evaluacion.archivo_respuesta_url) {
      toast.error('Debes escribir una respuesta o subir un archivo');
      return;
    }

    setUploading(true);

    try {
      let archivoUrl = evaluacion.archivo_respuesta_url;

      if (file) {
        const uploadResult = await uploadFile(file, 'evaluaciones_respuestas', alumnoId);
        if (!uploadResult.success) {
          throw new Error(uploadResult.error);
        }
        archivoUrl = uploadResult.url || null;
      }

      const { error } = await supabase
        .from('evaluaciones_alumnos')
        .update({
          respuesta_texto: respuestaTexto.trim() || null,
          archivo_url: archivoUrl,
          estado: 'Entregado',
          fecha_entrega: new Date().toISOString(),
        })
        .eq('id', evaluacion.id);

      if (error) throw error;

      // Crear notificación para el docente
      await supabase.from('notificaciones').insert({
        usuario_id: evaluacion.docente_id,
        tipo: 'evaluacion_entregada',
        mensaje: `El alumno ha entregado la evaluación: ${evaluacion.titulo}`,
        leido: false,
      });

      toast.success(
        evaluacion.estado === 'Entregado'
          ? 'Evaluación actualizada exitosamente'
          : 'Evaluación enviada exitosamente'
      );
      onSuccess();
      onClose();
    } catch (error: any) {
      console.error('Error submitting evaluacion:', error);
      toast.error('Error al enviar la evaluación');
    } finally {
      setUploading(false);
    }
  };

  if (!isOpen || !evaluacion) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        
        {/* --- HEADER --- */}
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between z-10">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              {readOnly 
                ? 'Detalle de la Entrega' 
                : evaluacion.estado === 'Entregado' ? 'Editar Envío' : 'Resolver Evaluación'}
            </h2>
            <p className="text-sm text-gray-500 mt-1">{evaluacion.titulo}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Información General */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="space-y-2">
              <div>
                <span className="text-sm font-medium text-blue-900">Materia:</span>
                <span className="text-sm text-blue-800 ml-2">{evaluacion.materia_nombre}</span>
              </div>
              <div>
                <span className="text-sm font-medium text-blue-900">Fecha límite:</span>
                <span className="text-sm text-blue-800 ml-2">
                  {new Date(evaluacion.fecha_limite).toLocaleDateString('es-PE', {
                    year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
                  })}
                </span>
              </div>
            </div>
          </div>

          {/* Descripción e Instrucciones */}
          {evaluacion.descripcion && (
            <div>
              <h3 className="text-sm font-medium text-gray-700 mb-2">Descripción:</h3>
              <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                <p className="text-gray-700 whitespace-pre-wrap">{evaluacion.descripcion}</p>
              </div>
            </div>
          )}

          {/* Archivo del Docente */}
          {evaluacion.archivo_url && (
            <div>
              <h3 className="text-sm font-medium text-gray-700 mb-2">Archivo de instrucciones:</h3>
              <button
                type="button"
                onClick={async () => {
                  const toastId = toast.loading('Descargando instrucciones...');
                  const nombreSucio = evaluacion.archivo_url?.split('/').pop() || 'instrucciones';
                  // Limpiar timestamp del nombre si existe
                  const nombreLimpio = nombreSucio.replace(/^\d+_[^_]+_/, '');
                  await downloadFileFromUrl(evaluacion.archivo_url!, nombreLimpio);
                  toast.dismiss(toastId);
                  toast.success('Descarga completada');
                }}
                className="inline-flex items-center space-x-2 px-4 py-2 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors border border-blue-200 cursor-pointer"
              >
                <DocumentArrowDownIcon className="w-5 h-5" />
                <span>Descargar archivo del docente</span>
              </button>
            </div>
          )}

          {/* --- RESPUESTA DEL ALUMNO --- */}
          <div>
            <h3 className="text-sm font-medium text-gray-700 mb-2">
              {readOnly ? 'Tu respuesta enviada:' : 'Respuesta en texto'}
            </h3>
            
            {readOnly ? (
               // MODO LECTURA: Div estático
               <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 min-h-[60px]">
                 <p className="text-gray-800 whitespace-pre-wrap">
                   {respuestaTexto || <span className="text-gray-400 italic">Sin respuesta de texto.</span>}
                 </p>
               </div>
            ) : (
               // MODO EDICIÓN: Textarea
               <textarea
                 value={respuestaTexto}
                 onChange={(e) => setRespuestaTexto(e.target.value)}
                 rows={8}
                 className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                 placeholder="Escribe tu respuesta aquí..."
                 disabled={uploading}
               />
            )}
          </div>

          {/* Archivo de respuesta */}
          <div>
            <h3 className="text-sm font-medium text-gray-700 mb-2">
              {readOnly ? 'Archivo adjunto enviado:' : 'Archivo de respuesta (opcional)'}
            </h3>
            
            {(file || evaluacion.archivo_respuesta_url) ? (
              <div className="mb-3 flex items-center gap-3 p-3 bg-gray-50 border border-gray-200 rounded-lg">
                  <DocumentIcon className="w-8 h-8 text-blue-600" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {file ? file.name : evaluacion.archivo_respuesta_url?.split('/').pop()?.replace(/^\d+_[^_]+_/, '')}
                    </p>
                  </div>
                  
                  {/* Botón Descargar (Siempre visible si hay URL remota) */}
                  {!file && evaluacion.archivo_respuesta_url && (
                    <button
                      type="button"
                      onClick={async () => {
                        const toastId = toast.loading('Descargando respuesta...');
                        const nombreSucio = evaluacion.archivo_respuesta_url?.split('/').pop() || 'mi_respuesta';
                        const nombreLimpio = nombreSucio.replace(/^\d+_[^_]+_/, '');
                        await downloadFileFromUrl(evaluacion.archivo_respuesta_url!, nombreLimpio);
                        toast.dismiss(toastId);
                        toast.success('Descarga completada');
                      }}
                      className="text-blue-600 hover:text-blue-800 text-sm font-medium underline bg-transparent border-none cursor-pointer"
                    >
                      Descargar
                    </button>
                  )}

                  {/* Botón Eliminar (SOLO en modo edición) */}
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => setFile(null)}
                      className="text-red-600 hover:text-red-700 text-sm ml-3"
                    >
                       {file ? 'Quitar' : ''}
                    </button>
                  )}
              </div>
            ) : (
               /* Mensaje si no hay archivo y es readOnly */
               readOnly && (
                 <div className="text-sm text-gray-500 italic p-2 border border-dashed border-gray-300 rounded-lg bg-gray-50">
                    No se adjuntó ningún archivo.
                 </div>
               )
            )}

            {/* Selector de archivo (SOLO en modo edición) */}
            {!readOnly && !file && !evaluacion.archivo_respuesta_url && (
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-blue-500 transition-colors">
                 <CloudArrowUpIcon className="w-12 h-12 text-gray-400 mx-auto mb-2" />
                 <label className="cursor-pointer">
                   <span className="text-blue-600 hover:text-blue-700 font-medium">Seleccionar archivo</span>
                   <input type="file" onChange={handleFileChange} className="hidden" disabled={uploading} />
                 </label>
                 <p className="text-xs text-gray-500 mt-2">PDF, Word, Excel o Imagen (máx. 10MB)</p>
              </div>
            )}
            
            {/* Botón reemplazar (SOLO en modo edición) */}
            {!readOnly && evaluacion.archivo_respuesta_url && !file && (
               <div className="mt-2 text-center">
                 <label className="cursor-pointer text-sm text-blue-600 hover:text-blue-800 hover:underline">
                    Reemplazar archivo actual
                    <input type="file" onChange={handleFileChange} className="hidden" disabled={uploading} />
                 </label>
               </div>
             )}
          </div>

          {/* --- FOOTER CON BOTONES --- */}
          <div className="flex justify-end space-x-3 pt-4 border-t">
            <button
              type="button"
              onClick={onClose}
              disabled={uploading}
              className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
            >
              {readOnly ? 'Cerrar' : 'Cancelar'}
            </button>
            
            {/* Botón de Enviar (SOLO en modo edición) */}
            {!readOnly && (
              <button
                onClick={handleSubmit}
                disabled={uploading}
                className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 flex items-center space-x-2"
              >
                {uploading && <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>}
                <PaperAirplaneIcon className="w-5 h-5" />
                <span>{evaluacion.estado === 'Entregado' ? 'Actualizar Envío' : 'Enviar Evaluación'}</span>
              </button>
            )}
          </div>

        </div>
      </div>
    </div>
  );
};

export default ResolverEvaluacionModal;