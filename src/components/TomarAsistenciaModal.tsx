import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';
import { formatDatePeru } from '../lib/dateUtils';
import {
  XMarkIcon,
  ClipboardDocumentCheckIcon,
  CheckCircleIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline';

interface Alumno {
  usuario_id: string;
  estudiante: string;
  dni: string;
}

interface AsistenciaRecord {
  id: number;
  alumno_id: string;
  estado: string;
}

interface TomarAsistenciaModalProps {
  sessionId: number;
  sessionInfo: {
    materia: string;
    grado: string;
    seccion: string;
    fecha: string;
    hora: string;
  };
  alumnos: Alumno[];
  onClose: () => void;
}

const TomarAsistenciaModal: React.FC<TomarAsistenciaModalProps> = ({
  sessionId,
  sessionInfo,
  alumnos,
  onClose,
}) => {
  const { profile } = useAuth();
  const [asistencias, setAsistencias] = useState<Map<string, boolean>>(new Map());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [existingRecords, setExistingRecords] = useState<AsistenciaRecord[]>([]);

  useEffect(() => {
    loadAsistencias();
  }, []);

  const loadAsistencias = async () => {
    try {
      setLoading(true);

      const { data: existingData, error: fetchError } = await supabase
        .from('asistencias')
        .select('id, alumno_id, estado')
        .eq('id_sesion', sessionId);

      if (fetchError) throw fetchError;

      if (existingData && existingData.length > 0) {
        setExistingRecords(existingData);
        const asistenciaMap = new Map<string, boolean>();
        existingData.forEach((record) => {
          asistenciaMap.set(record.alumno_id, record.estado === 'Asistió');
        });
        setAsistencias(asistenciaMap);
      } else {
        const insertPromises = alumnos.map((alumno) =>
          supabase.from('asistencias').insert({
            id_sesion: sessionId,
            alumno_id: alumno.usuario_id,
            docente_id: profile?.id,
            estado: 'Faltó',
          })
        );

        await Promise.all(insertPromises);

        const { data: newData, error: newFetchError } = await supabase
          .from('asistencias')
          .select('id, alumno_id, estado')
          .eq('id_sesion', sessionId);

        if (newFetchError) throw newFetchError;

        setExistingRecords(newData || []);
        const asistenciaMap = new Map<string, boolean>();
        alumnos.forEach((alumno) => {
          asistenciaMap.set(alumno.usuario_id, false);
        });
        setAsistencias(asistenciaMap);
      }
    } catch (error: any) {
      console.error('Error loading asistencias:', error);
      toast.error('Error al cargar las asistencias');
    } finally {
      setLoading(false);
    }
  };

  const toggleAsistencia = (alumnoId: string) => {
    const newAsistencias = new Map(asistencias);
    newAsistencias.set(alumnoId, !asistencias.get(alumnoId));
    setAsistencias(newAsistencias);
  };

  const handleSave = async () => {
    try {
      setSaving(true);

      const updatePromises = Array.from(asistencias.entries()).map(([alumnoId, asistio]) => {
        const record = existingRecords.find((r) => r.alumno_id === alumnoId);
        if (record) {
          return supabase
            .from('asistencias')
            .update({ estado: asistio ? 'Asistió' : 'Faltó' })
            .eq('id', record.id);
        }
        return Promise.resolve();
      });

      await Promise.all(updatePromises);

      toast.success('Asistencia guardada correctamente');
      onClose();
    } catch (error: any) {
      console.error('Error saving asistencias:', error);
      toast.error('Error al guardar la asistencia');
    } finally {
      setSaving(false);
    }
  };

  const totalAlumnos = alumnos.length;
  const totalAsistieron = Array.from(asistencias.values()).filter((a) => a).length;
  const totalFaltaron = totalAlumnos - totalAsistieron;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center text-white">
            <ClipboardDocumentCheckIcon className="w-7 h-7 mr-3" />
            <div>
              <h3 className="text-lg font-bold">Tomar Asistencia</h3>
              <p className="text-sm text-blue-100 mt-0.5">
                {sessionInfo.materia} - {sessionInfo.grado} {sessionInfo.seccion}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-white hover:bg-white/20 p-2 rounded-full transition-colors"
          >
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>

        <div className="bg-blue-50 px-6 py-3 border-b border-blue-100">
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-4">
              <span className="text-blue-900">
                <strong>Fecha:</strong> {formatDatePeru(sessionInfo.fecha)}
              </span>
              <span className="text-blue-900">
                <strong>Hora:</strong> {sessionInfo.hora}
              </span>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1 text-green-700 font-medium">
                <CheckCircleIcon className="w-4 h-4" />
                Asistieron: {totalAsistieron}
              </span>
              <span className="flex items-center gap-1 text-red-700 font-medium">
                <XCircleIcon className="w-4 h-4" />
                Faltaron: {totalFaltaron}
              </span>
              <span className="text-gray-700 font-medium">Total: {totalAlumnos}</span>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex justify-center py-12">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary"></div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50 sticky top-0">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      #
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Apellidos y Nombres
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      DNI
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Asistencia
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {alumnos.map((alumno, index) => {
                    const asistio = asistencias.get(alumno.usuario_id) || false;
                    return (
                      <tr
                        key={alumno.usuario_id}
                        className="hover:bg-gray-50 transition-colors"
                      >
                        <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">
                          {index + 1}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <div
                              className={`flex-shrink-0 h-8 w-8 rounded-full flex items-center justify-center ${
                                asistio ? 'bg-green-500' : 'bg-gray-400'
                              }`}
                            >
                              <span className="text-white text-xs font-semibold">
                                {alumno.estudiante.charAt(0).toUpperCase()}
                              </span>
                            </div>
                            <div className="ml-3">
                              <div className="text-sm font-medium text-gray-900">
                                {alumno.estudiante}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900">
                          {alumno.dni}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-center">
                          <button
                            onClick={() => toggleAsistencia(alumno.usuario_id)}
                            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 ${
                              asistio
                                ? 'bg-green-600 focus:ring-green-500'
                                : 'bg-gray-300 focus:ring-gray-400'
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                                asistio ? 'translate-x-6' : 'translate-x-1'
                              }`}
                            />
                          </button>
                          <span
                            className={`ml-3 text-sm font-medium ${
                              asistio ? 'text-green-700' : 'text-red-700'
                            }`}
                          >
                            {asistio ? 'Asistió' : 'Faltó'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="border-t bg-gray-50 px-6 py-4 flex flex-col sm:flex-row gap-3 justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-100 transition-colors font-medium"
          >
            Cancelar
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? 'Guardando...' : 'Guardar Cambios'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default TomarAsistenciaModal;
