import React, { useState, useEffect, useMemo } from 'react';
import toast from 'react-hot-toast';
import { formatDatePeru } from '../lib/dateUtils';
import {
  VideoCameraIcon,
  PlusCircleIcon,
  XMarkIcon,
  PencilSquareIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline';

import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import ProgramarSesionModal from '../components/ProgramarSesionModal';
import EditSessionModal from '../components/EditSessionModal';

interface Sesion {
  id_sesion: number;
  docente_id: string;
  materia_id: number;
  grado_id: number;
  seccion_id: number;
  tipo_sesion: string;
  tipo_general?: string;
  fecha: string;
  hora: string;
  estado: string;
  es_tutoria?: boolean; // Campo clave
  para_todos?: boolean;
  solicitud_tutoria_id?: number;
  zoom_meeting_id?: string;
  zoom_join_url?: string;
  zoom_start_url?: string;
  zoom_password?: string;
  grado?: { nombre: string };
  seccion?: { nombre: string };
  materia?: { nombre_materia: string };
}

const Sessions: React.FC = () => {
  const { profile } = useAuth();
  const [sesiones, setSesiones] = useState<Sesion[]>([]);
  const [showProgramarModal, setShowProgramarModal] = useState(false);
  
  const [searchTerm] = useState('');
  const [filterGrado] = useState<string>('');
  const [filterSeccion] = useState<string>('');
  
  const [editingSession, setEditingSession] = useState<Sesion | null>(null);

  useEffect(() => {
    if (profile?.id) {
      loadData();
    }
  }, [profile]);

  const loadData = async () => {
    try {
      const { data, error } = await supabase
        .from('sesiones')
        .select(`
          *,
          grado:grados(nombre),
          seccion:secciones(nombre),
          materia:materias(nombre_materia)
        `)
        .eq('docente_id', profile?.id);

      if (error) throw error;

      setSesiones(data || []);
    } catch (error: any) {
      console.error('Error loading data:', error);
      toast.error('Error al cargar los datos');
    }
  };

  const enviarNotificacionMasiva = async (session: Sesion, accion: 'inicio' | 'fin') => {
    try {
      let destinatariosIds: string[] = [];

      // 1. OBTENER ALUMNOS INSCRITOS EN LA MATERIA (Filtro obligatorio para todos)
      const { data: inscritosMateria } = await supabase
        .from('alumnos_materias')
        .select('alumno_id')
        .eq('materia_id', session.materia_id);

      if (!inscritosMateria || inscritosMateria.length === 0) {
        console.log("No hay alumnos inscritos en esta materia.");
        return;
      }

      const idsInscritos = new Set(inscritosMateria.map(i => i.alumno_id));
      let invitadosIds: string[] = [];
      
      // Si la sesión es una tutoría privada o solo para invitados, obtenemos los IDs específicos
      if (session.es_tutoria === true || session.para_todos === false) {
        const { data: invitados } = await supabase
          .from('sesiones_alumno')
          .select('alumno_id')
          .eq('sesion_id', session.id_sesion);
        
        if (invitados && invitados.length > 0) {
          invitadosIds = invitados.map(i => i.alumno_id);
        }
      }

      // 2. DETERMINAR DESTINATARIOS FINALES
      const esPrivada = session.para_todos === false || (session.es_tutoria && session.para_todos !== true);

      if (esPrivada) {
        // Tutoría privada: solo notificamos a los invitados (que además deben llevar el curso)
        destinatariosIds = invitadosIds.filter(id => idsInscritos.has(id));
      } else {
        // Clase general: notificamos a todos los del salón que llevan el curso
        const { data: alumnosSalon } = await supabase
          .from('alumnos')
          .select('usuario_id')
          .eq('grado_id', session.grado_id)
          .eq('seccion_id', session.seccion_id);
        
        if (alumnosSalon) {
            destinatariosIds = alumnosSalon
              .map(a => a.usuario_id)
              .filter(id => idsInscritos.has(id));
        }
      }

      if (destinatariosIds.length === 0) {
        console.log("No hay alumnos destinatarios para notificar.");
        return;
      }

      // 3. ENVIAR NOTIFICACIONES
      const nombreMateria = session.materia?.nombre_materia || 'Clase';
      const mensaje = accion === 'inicio'
        ? `¡La clase de ${nombreMateria} ha comenzado! Únete ahora.`
        : `La clase de ${nombreMateria} ha finalizado.`;

      const tipoNotificacion = accion === 'inicio' ? 'clase_iniciada' : 'clase_finalizada';

      const notificaciones = destinatariosIds.map((userId) => ({
        usuario_id: userId,
        mensaje: mensaje,
        leido: false,
        tipo: tipoNotificacion,
        creado_en: new Date().toISOString()
      }));

      const { error } = await supabase.from('notificaciones').insert(notificaciones);
      if (error) console.error("Error al insertar notificaciones:", error);

    } catch (error) {
      console.error("Error en lógica de notificaciones:", error);
    }
  };

  const handleCancelSession = async (sessionId: number) => {
    if (!confirm('¿Estás seguro de que deseas cancelar esta sesión?')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('sesiones')
        .delete()
        .eq('id_sesion', sessionId);

      if (error) throw error;

      toast.success('Sesión cancelada correctamente');
      loadData();
    } catch (error: any) {
      console.error('Error canceling session:', error);
      toast.error('Error al cancelar la sesión');
    }
  };

  const handleStartScheduledSession = async (session: Sesion) => {
    try {
      // 1. Actualizar estado a "en_curso"
      const { error } = await supabase
        .from('sesiones')
        .update({ estado: 'en_curso' })
        .eq('id_sesion', session.id_sesion);

      if (error) throw error;

      // Enviamos notificación con la nueva lógica filtrada
      enviarNotificacionMasiva(session, 'inicio');

      // 2. LÓGICA DE ASISTENCIA: SOLO SI NO ES TUTORÍA PRIVADA
      const esTutoriaPrivada = session.es_tutoria === true;

      if (!esTutoriaPrivada) {
          // Lógica anterior de registro de asistencia (Solo para clases generales)

          const { data: alumnos, error: alumnosError } = await supabase
            .from('alumnos')
            .select('usuario_id')
            .eq('grado_id', session.grado_id)
            .eq('seccion_id', session.seccion_id);

          if (alumnosError) {
            console.error('Error loading alumnos for asistencia:', alumnosError);
          } else if (alumnos && alumnos.length > 0) {
            
            // FILTRO DE INSCRITOS (Asegurar que solo marcamos falta a quienes llevan el curso)
            const { data: inscritosMateria } = await supabase
              .from('alumnos_materias')
              .select('alumno_id')
              .eq('materia_id', session.materia_id);
            
            const idsInscritos = new Set(inscritosMateria?.map(i => i.alumno_id));
            
            // Marcar falta a los alumnos del salón Y de la materia
            const alumnosParaAsistencia = alumnos
               .map(a => a.usuario_id)
               .filter(id => idsInscritos.has(id));

            const { data: existingAsistencias } = await supabase
              .from('asistencias')
              .select('alumno_id')
              .eq('id_sesion', session.id_sesion);

            const existingAlumnoIds = new Set(
              existingAsistencias?.map((a: any) => a.alumno_id) || []
            );

            const newAsistencias = alumnosParaAsistencia
              .filter((alumnoId: string) => !existingAlumnoIds.has(alumnoId))
              .map((alumnoId: string) => ({
                id_sesion: session.id_sesion,
                alumno_id: alumnoId,
                docente_id: session.docente_id,
                estado: 'Faltó',
              }));

            if (newAsistencias.length > 0) {
              const { error: asistenciaError } = await supabase
                .from('asistencias')
                .insert(newAsistencias);

              if (asistenciaError) {
                console.error('Error creating asistencia records:', asistenciaError);
              }
            }
          }
      } // Fin del bloque de asistencia automática

      // Redirigir a Zoom
      const zoomUrl = session.zoom_start_url || session.zoom_join_url;
      if (zoomUrl) {
        window.open(zoomUrl, '_blank');
        toast.success('Abriendo Zoom en nueva pestaña...');
      } else {
        toast.error('No se encontró un enlace de Zoom válido');
      }

      loadData();
    } catch (error: any) {
      console.error('Error starting session:', error);
      toast.error('Error al iniciar la sesión');
    }
  };

  const handleEndSession = async (sessionId: number) => {
    if (!confirm('¿Estás seguro de que deseas finalizar esta sesión?')) {
      return;
    }

    try {
      const { data: sesionFull, error: sesionError } = await supabase
        .from('sesiones')
        .select(`
            *,
            grado:grados(nombre),
            seccion:secciones(nombre),
            materia:materias(nombre_materia)
        `)
        .eq('id_sesion', sessionId)
        .single();

      if (sesionError) throw sesionError;

      const { error } = await supabase
        .from('sesiones')
        .update({ estado: 'finalizada' })
        .eq('id_sesion', sessionId);

      if (error) throw error;

      if (sesionFull) {
          enviarNotificacionMasiva(sesionFull, 'fin');
      }

      if (sesionFull?.es_tutoria && sesionFull?.solicitud_tutoria_id) {
        // Actualizar solicitud relacionada si existe
        await supabase
          .from('tutorias_solicitudes')
          .update({ estado: 'Finalizada' })
          .eq('id', sesionFull.solicitud_tutoria_id);
          
        // Historial
        await supabase.from('tutorias_historial').insert({
          solicitud_id: sesionFull.solicitud_tutoria_id,
          actor_role: 'Docente',
          actor_id: profile?.id,
          accion: 'Tutoría finalizada desde sesión',
          detalle: 'El docente finalizó la sesión de tutoría',
        });
      }

      toast.success('Sesión finalizada correctamente');
      loadData();
    } catch (error: any) {
      console.error('Error ending session:', error);
      toast.error('Error al finalizar la sesión');
    }
  };

  const filteredAndSortedSesiones = useMemo(() => {
    let result = [...sesiones];

    result.sort((a, b) => {
      const dateA = new Date(`${a.fecha} ${a.hora || '00:00'}`);
      const dateB = new Date(`${b.fecha} ${b.hora || '00:00'}`);
      return dateB.getTime() - dateA.getTime();
    });

    return result;
  }, [sesiones]);

  const getEstadoBadgeColor = (estado: string) => {
    switch (estado.toLowerCase()) {
      case 'en_curso': return 'bg-green-100 text-green-800';
      case 'programada': return 'bg-blue-100 text-blue-800';
      case 'finalizada': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getEstadoLabel = (estado: string) => {
    switch (estado.toLowerCase()) {
      case 'en_curso': return 'En curso';
      case 'programada': return 'Programada';
      case 'finalizada': return 'Finalizada';
      default: return estado;
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 lg:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div className="flex items-center">
            <VideoCameraIcon className="w-8 h-8 text-red-600 mr-3" />
            <div>
              <h2 className="text-xl lg:text-2xl font-bold text-gray-900">Gestión de Sesiones</h2>
              <p className="text-sm text-gray-600 mt-1">Programa o inicia sesiones virtuales con tus estudiantes</p>
            </div>
          </div>
        </div>

        <div className="mb-8">
          <button
            onClick={() => setShowProgramarModal(true)}
            className="flex items-center justify-center px-6 py-4 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors shadow-sm w-full sm:w-auto"
          >
            <PlusCircleIcon className="w-6 h-6 mr-2" />
            <span className="font-semibold">Programar Sesión</span>
          </button>
        </div>

        <div className="border-t pt-6">
          {/* TABLA DE SESIONES */}
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Materia</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Grado</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Sección</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Fecha</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Hora</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Estado</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">Acciones</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filteredAndSortedSesiones.map((sesion) => (
                    <tr key={sesion.id_sesion} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-4 whitespace-nowrap">{sesion.materia?.nombre_materia}</td>
                      <td className="px-4 py-4 whitespace-nowrap">{sesion.grado?.nombre}</td>
                      <td className="px-4 py-4 whitespace-nowrap">{sesion.seccion?.nombre}</td>
                      <td className="px-4 py-4 whitespace-nowrap">{formatDatePeru(sesion.fecha)}</td>
                      <td className="px-4 py-4 whitespace-nowrap">{sesion.hora}</td>
                      <td className="px-4 py-4 whitespace-nowrap">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getEstadoBadgeColor(sesion.estado)}`}>
                            {getEstadoLabel(sesion.estado)}
                          </span>
                          {sesion.es_tutoria && (
                             <span className="ml-2 inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-purple-100 text-purple-800">
                               Privada
                             </span>
                          )}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-center text-sm font-medium">
                        <div className="flex items-center justify-center space-x-2">
                          
                          {/* BOTÓN INICIAR */}
                          {sesion.estado === 'programada' && (
                             <button
                               onClick={() => handleStartScheduledSession(sesion)}
                               className="flex items-center px-3 py-1 bg-green-600 text-white text-xs font-medium rounded shadow-sm hover:bg-green-700 transition-colors"
                               title="Iniciar sesión (Abre Zoom)"
                             >
                               <VideoCameraIcon className="w-4 h-4 mr-1.5" />
                               Iniciar Sesión
                             </button>
                          )}

                          {/* BOTÓN FINALIZAR */}
                          {sesion.estado === 'en_curso' && (
                            <button
                              onClick={() => handleEndSession(sesion.id_sesion)}
                              className="flex items-center px-3 py-1 bg-red-600 text-white text-xs font-medium rounded shadow-sm hover:bg-red-700 transition-colors"
                              title="Finalizar sesión"
                            >
                              <CheckCircleIcon className="w-4 h-4 mr-1.5" />
                              Finalizar Sesión
                            </button>
                          )}
                          
                          {/* BOTONES EDICIÓN/ELIMINAR (Solo si Programada) */}
                          {sesion.estado === 'programada' && (
                            <>
                              <button
                                onClick={() => setEditingSession(sesion)}
                                className="text-blue-600 hover:text-blue-900 p-1"
                                title="Editar"
                              >
                                <PencilSquareIcon className="w-5 h-5" />
                              </button>
                              <button
                                onClick={() => handleCancelSession(sesion.id_sesion)}
                                className="text-red-600 hover:text-red-900 p-1"
                                title="Cancelar"
                              >
                                <XMarkIcon className="w-5 h-5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
            </table>
          </div>
        </div>
      </div>

      {showProgramarModal && (
        <ProgramarSesionModal
          onClose={() => setShowProgramarModal(false)}
          onSuccess={() => {
            setShowProgramarModal(false);
            loadData();
          }}
        />
      )}

      {editingSession && (
        <EditSessionModal
          onClose={() => setEditingSession(null)}
          onSuccess={() => {
            setEditingSession(null);
            loadData();
          }}
          session={editingSession}
        />
      )}
    </div>
  );
};

export default Sessions;