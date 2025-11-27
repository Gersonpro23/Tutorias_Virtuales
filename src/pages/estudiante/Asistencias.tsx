import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import toast from 'react-hot-toast';
import { formatDateShortPeru } from '../../lib/dateUtils';
import {
  CalendarDaysIcon,
  CheckCircleIcon,
  XCircleIcon,
  AcademicCapIcon,
} from '@heroicons/react/24/outline';

interface AsistenciaRecord {
  id: number;
  estado: string;
  fecha: string;
  sesion?: {
    fecha: string;
    hora: string;
    materia?: { nombre_materia: string };
    grado?: { nombre: string };
    seccion?: { nombre: string };
  };
}

const AsistenciasEstudiante: React.FC = () => {
  const { profile } = useAuth();
  const [asistencias, setAsistencias] = useState<AsistenciaRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (profile?.id) {
      loadAsistencias();
    }
  }, [profile]);

  const loadAsistencias = async () => {
    try {
      setLoading(true);

      const { data, error } = await supabase
        .from('asistencias')
        .select(
          `
          id,
          estado,
          fecha,
          sesion:sesiones(
            fecha,
            hora,
            materia:materias(nombre_materia),
            grado:grados(nombre),
            seccion:secciones(nombre)
          )
        `
        )
        .eq('alumno_id', profile?.id)
        .order('fecha', { ascending: false });

      if (error) throw error;
      setAsistencias(data || []);
    } catch (error: any) {
      console.error('Error loading asistencias:', error);
      toast.error('Error al cargar las asistencias');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  const totalAsistencias = asistencias.length;
  const totalAsistio = asistencias.filter((a) => a.estado === 'Asistió').length;
  const totalFalto = asistencias.filter((a) => a.estado === 'Faltó').length;
  const porcentajeAsistencia = totalAsistencias > 0
    ? ((totalAsistio / totalAsistencias) * 100).toFixed(1)
    : 0;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 lg:p-6">
        <div className="flex items-center mb-6">
          <CalendarDaysIcon className="w-8 h-8 text-primary mr-3" />
          <div>
            <h2 className="text-xl lg:text-2xl font-bold text-gray-900">Mis Asistencias</h2>
            <p className="text-sm text-gray-600 mt-1">
              Historial completo de tu asistencia a clases
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
          <div className="bg-blue-50 rounded-lg p-4 text-center border border-blue-200">
            <p className="text-3xl font-bold text-blue-700">{totalAsistencias}</p>
            <p className="text-sm text-blue-600 mt-1">Total Sesiones</p>
          </div>
          <div className="bg-green-50 rounded-lg p-4 text-center border border-green-200">
            <p className="text-3xl font-bold text-green-700">{totalAsistio}</p>
            <p className="text-sm text-green-600 mt-1">Asistencias</p>
          </div>
          <div className="bg-red-50 rounded-lg p-4 text-center border border-red-200">
            <p className="text-3xl font-bold text-red-700">{totalFalto}</p>
            <p className="text-sm text-red-600 mt-1">Inasistencias</p>
          </div>
          <div className="bg-purple-50 rounded-lg p-4 text-center border border-purple-200">
            <p className="text-3xl font-bold text-purple-700">{porcentajeAsistencia}%</p>
            <p className="text-sm text-purple-600 mt-1">Asistencia</p>
          </div>
        </div>

        {asistencias.length === 0 ? (
          <div className="text-center py-12 bg-gray-50 rounded-lg">
            <CalendarDaysIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500 font-medium">Aún no tienes registros de asistencia</p>
            <p className="text-sm text-gray-400 mt-1">
              Tu historial de asistencias aparecerá aquí cuando asistas a clases
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border rounded-lg">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    #
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Fecha
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Materia
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Grado y Sección
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Estado
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {asistencias.map((record, index) => {
                  const asistio = record.estado === 'Asistió';
                  return (
                    <tr
                      key={record.id}
                      className={`hover:bg-gray-50 transition-colors ${
                        asistio ? 'bg-green-50 bg-opacity-30' : 'bg-red-50 bg-opacity-30'
                      }`}
                    >
                      <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">
                        {index + 1}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900">
                        {formatDateShortPeru(record.sesion?.fecha || '')}{' '}
                        {record.sesion?.hora || ''}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <AcademicCapIcon className="w-5 h-5 text-gray-400 mr-2" />
                          <span className="text-sm font-medium text-gray-900">
                            {(record.sesion?.materia as any)?.nombre_materia || 'N/A'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900">
                        {(record.sesion?.grado as any)?.nombre || 'N/A'} -{' '}
                        {(record.sesion?.seccion as any)?.nombre || 'N/A'}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-center">
                        <span
                          className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${
                            asistio
                              ? 'bg-green-100 text-green-800 border border-green-200'
                              : 'bg-red-100 text-red-800 border border-red-200'
                          }`}
                        >
                          {asistio ? (
                            <>
                              <CheckCircleIcon className="w-4 h-4 mr-1" />
                              Asistió
                            </>
                          ) : (
                            <>
                              <XCircleIcon className="w-4 h-4 mr-1" />
                              Faltó
                            </>
                          )}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {asistencias.length > 0 && (
          <div className="mt-4 text-sm text-gray-600 text-center">
            Mostrando {asistencias.length} registro{asistencias.length !== 1 ? 's' : ''} de
            asistencia
          </div>
        )}
      </div>

      {totalAsistencias > 0 && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Resumen de Asistencia</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">Porcentaje de Asistencia</span>
              <span className="text-sm font-semibold text-gray-900">{porcentajeAsistencia}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
              <div
                className="bg-gradient-to-r from-green-500 to-green-600 h-3 rounded-full transition-all duration-300"
                style={{ width: `${porcentajeAsistencia}%` }}
              ></div>
            </div>
            {parseFloat(porcentajeAsistencia as string) >= 80 ? (
              <p className="text-sm text-green-600 font-medium">
                ¡Excelente! Mantén tu buena asistencia.
              </p>
            ) : parseFloat(porcentajeAsistencia as string) >= 60 ? (
              <p className="text-sm text-yellow-600 font-medium">
                Buen trabajo. Intenta mejorar tu asistencia.
              </p>
            ) : (
              <p className="text-sm text-red-600 font-medium">
                Atención: Tu asistencia es baja. Intenta asistir más a clases.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AsistenciasEstudiante;
