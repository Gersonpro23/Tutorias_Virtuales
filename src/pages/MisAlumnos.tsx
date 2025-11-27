import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';
import { formatDatePeru } from '../lib/dateUtils';
import {
  AcademicCapIcon,
  UserGroupIcon,
  ClipboardDocumentCheckIcon,
} from '@heroicons/react/24/outline';
import TomarAsistenciaModal from '../components/TomarAsistenciaModal';

interface Grado {
  id: number;
  nombre: string;
}

interface Seccion {
  id: number;
  nombre: string;
}

interface Alumno {
  usuario_id: string;
  estudiante: string;
  dni: string;
  grado_id: number;
  seccion_id: number;
}

interface ActiveSession {
  id_sesion: number;
  materia: string;
  fecha: string;
  hora: string;
}

const MisAlumnos: React.FC = () => {
  const { profile } = useAuth();
  const [grados, setGrados] = useState<Grado[]>([]);
  const [secciones, setSecciones] = useState<Seccion[]>([]);
  const [alumnos, setAlumnos] = useState<Alumno[]>([]);
  const [selectedGrado, setSelectedGrado] = useState<string>('');
  const [selectedSeccion, setSelectedSeccion] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [loadingAlumnos, setLoadingAlumnos] = useState(false);
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(null);
  const [showAsistenciaModal, setShowAsistenciaModal] = useState(false);
  const [materiaId, setMateriaId] = useState<number | null>(null);

  useEffect(() => {
    if (profile?.id) {
      loadInitialData();
    }
  }, [profile]);

  useEffect(() => {
    if (selectedGrado && selectedSeccion) {
      loadAlumnos();
      checkActiveSession();
    } else {
      setAlumnos([]);
      setActiveSession(null);
    }
  }, [selectedGrado, selectedSeccion]);

  const loadInitialData = async () => {
    try {
      setLoading(true);
      const [gradosRes, seccionesRes, docenteRes] = await Promise.all([
        supabase.from('grados').select('*').order('nombre'),
        supabase.from('secciones').select('*').order('nombre'),
        supabase
          .from('docentes')
          .select('materia_id')
          .eq('usuario_id', profile?.id)
          .maybeSingle(),
      ]);

      if (gradosRes.error) throw gradosRes.error;
      if (seccionesRes.error) throw seccionesRes.error;
      if (docenteRes.error) throw docenteRes.error;

      setGrados(gradosRes.data || []);
      setSecciones(seccionesRes.data || []);
      setMateriaId(docenteRes.data?.materia_id || null);
    } catch (error: any) {
      console.error('Error loading initial data:', error);
      toast.error('Error al cargar los datos');
    } finally {
      setLoading(false);
    }
  };

  const loadAlumnos = async () => {
    try {
      setLoadingAlumnos(true);

      const { data, error } = await supabase
        .from('alumnos_materias')
        .select(`
          alumno_id,
          alumnos:alumno_id (
            usuario_id,
            estudiante,
            dni,
            grado_id,
            seccion_id
          )
        `)
        .eq('docente_id', profile?.id)
        .not('alumno_id', 'is', null);

      if (error) throw error;

      const alumnosData = (data || [])
        .filter((item: any) => {
          const alumno = item.alumnos;
          return (
            alumno &&
            alumno.grado_id === parseInt(selectedGrado) &&
            alumno.seccion_id === parseInt(selectedSeccion)
          );
        })
        .map((item: any) => item.alumnos)
        .sort((a: any, b: any) => a.estudiante.localeCompare(b.estudiante));

      setAlumnos(alumnosData);
    } catch (error: any) {
      console.error('Error loading alumnos:', error);
      toast.error('Error al cargar los alumnos');
    } finally {
      setLoadingAlumnos(false);
    }
  };

  const checkActiveSession = async () => {
    try {
      const { data, error } = await supabase
        .from('sesiones')
        .select(
          `
          id_sesion,
          fecha,
          hora,
          materia:materias(nombre_materia)
        `
        )
        .eq('docente_id', profile?.id)
        .eq('grado_id', parseInt(selectedGrado))
        .eq('seccion_id', parseInt(selectedSeccion))
        .eq('estado', 'en_curso')
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setActiveSession({
          id_sesion: data.id_sesion,
          materia: (data.materia as any)?.nombre_materia || '',
          fecha: data.fecha,
          hora: data.hora,
        });
      } else {
        setActiveSession(null);
      }
    } catch (error: any) {
      console.error('Error checking active session:', error);
    }
  };

  const handleTomarAsistencia = () => {
    if (!activeSession) {
      toast.error('Esta función solo está disponible durante una sesión activa.', {
        duration: 3000,
      });
      return;
    }
    setShowAsistenciaModal(true);
  };

  const selectedGradoObj = grados.find((g) => g.id === parseInt(selectedGrado));
  const selectedSeccionObj = secciones.find((s) => s.id === parseInt(selectedSeccion));

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 lg:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div className="flex items-center">
            <UserGroupIcon className="w-8 h-8 text-primary mr-3" />
            <div>
              <h2 className="text-xl lg:text-2xl font-bold text-gray-900">Mis Alumnos</h2>
              <p className="text-sm text-gray-600 mt-1">
                Gestiona y visualiza tus alumnos por grado y sección
              </p>
            </div>
          </div>
          {selectedGrado && selectedSeccion && (
            <button
              onClick={handleTomarAsistencia}
              className={`flex items-center justify-center px-6 py-3 rounded-lg font-semibold transition-colors shadow-sm ${
                activeSession
                  ? 'bg-green-600 text-white hover:bg-green-700'
                  : 'bg-gray-300 text-gray-600 cursor-not-allowed'
              }`}
            >
              <ClipboardDocumentCheckIcon className="w-5 h-5 mr-2" />
              Tomar Asistencia
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Seleccionar Grado <span className="text-red-500">*</span>
            </label>
            <select
              value={selectedGrado}
              onChange={(e) => {
                setSelectedGrado(e.target.value);
                setSelectedSeccion('');
              }}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
            >
              <option value="">-- Seleccionar grado --</option>
              {grados.map((grado) => (
                <option key={grado.id} value={grado.id}>
                  {grado.nombre}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Seleccionar Sección <span className="text-red-500">*</span>
            </label>
            <select
              value={selectedSeccion}
              onChange={(e) => setSelectedSeccion(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
              disabled={!selectedGrado}
            >
              <option value="">-- Seleccionar sección --</option>
              {secciones.map((seccion) => (
                <option key={seccion.id} value={seccion.id}>
                  {seccion.nombre}
                </option>
              ))}
            </select>
          </div>
        </div>

        {activeSession && selectedGrado && selectedSeccion && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0">
                <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse mt-1"></div>
              </div>
              <div className="flex-1">
                <h3 className="text-sm font-semibold text-green-900">Sesión Activa</h3>
                <p className="text-sm text-green-800 mt-1">
                  {activeSession.materia} - {selectedGradoObj?.nombre}{' '}
                  {selectedSeccionObj?.nombre}
                </p>
                <p className="text-xs text-green-700 mt-1">
                  Fecha: {formatDatePeru(activeSession.fecha)} • Hora:{' '}
                  {activeSession.hora}
                </p>
              </div>
            </div>
          </div>
        )}

        {selectedGrado && selectedSeccion && (
          <div className="border-t pt-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">
                Alumnos de {selectedGradoObj?.nombre} - {selectedSeccionObj?.nombre}
              </h3>
              <span className="text-sm text-gray-600">
                Total: {alumnos.length} alumno{alumnos.length !== 1 ? 's' : ''}
              </span>
            </div>

            {loadingAlumnos ? (
              <div className="flex justify-center py-12">
                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary"></div>
              </div>
            ) : alumnos.length === 0 ? (
              <div className="text-center py-12">
                <AcademicCapIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500 font-medium">
                  No hay alumnos registrados en esta materia.
                </p>
                <p className="text-sm text-gray-400 mt-1">
                  Selecciona otro grado o sección para ver más alumnos
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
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
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {alumnos.map((alumno, index) => (
                      <tr key={alumno.usuario_id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">
                          {index + 1}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <div className="flex-shrink-0 h-8 w-8 bg-primary rounded-full flex items-center justify-center">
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
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {!selectedGrado && !selectedSeccion && (
          <div className="text-center py-12">
            <UserGroupIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500 font-medium">Selecciona un grado y sección</p>
            <p className="text-sm text-gray-400 mt-1">
              Para ver la lista de alumnos, primero selecciona un grado y una sección
            </p>
          </div>
        )}
      </div>

      {showAsistenciaModal && activeSession && (
        <TomarAsistenciaModal
          sessionId={activeSession.id_sesion}
          sessionInfo={{
            materia: activeSession.materia,
            grado: selectedGradoObj?.nombre || '',
            seccion: selectedSeccionObj?.nombre || '',
            fecha: activeSession.fecha,
            hora: activeSession.hora,
          }}
          alumnos={alumnos}
          onClose={() => setShowAsistenciaModal(false)}
        />
      )}
    </div>
  );
};

export default MisAlumnos;
