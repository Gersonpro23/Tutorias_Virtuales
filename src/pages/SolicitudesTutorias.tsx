import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';
import {
  AcademicCapIcon,
  ClockIcon,
  CheckCircleIcon,
  XCircleIcon,
  FlagIcon,
  CalendarIcon,
  ArrowPathIcon,
  UserIcon,
} from '@heroicons/react/24/outline';

interface Solicitud {
  id: number;
  alumno_id: string;
  materia_id: number;
  alumno_nombre: string;
  materia_nombre: string;
  tema: string;
  descripcion: string | null;
  estado: string;
  creada_en: string;
  fecha_programada?: string;
  modalidad?: string;
  grado_id?: number;
  seccion_id?: number;
}

interface Historial {
  id: number;
  accion: string;
  detalle: string | null;
  creada_en: string;
  actor_role: string;
}

const SolicitudesTutorias: React.FC = () => {
  const { profile } = useAuth();
  const [solicitudes, setSolicitudes] = useState<Solicitud[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'pendientes' | 'aceptadas' | 'programadas' | 'finalizadas'>(
    'pendientes'
  );
  const [showAceptarModal, setShowAceptarModal] = useState(false);
  const [showRechazarModal, setShowRechazarModal] = useState(false);
  const [showProgramarModal, setShowProgramarModal] = useState(false);
  const [showHistorialModal, setShowHistorialModal] = useState(false);
  const [selectedSolicitud, setSelectedSolicitud] = useState<Solicitud | null>(null);
  const [motivoRechazo, setMotivoRechazo] = useState('');
  const [historial, setHistorial] = useState<Historial[]>([]);
  const [fechaProgramada, setFechaProgramada] = useState('');
  const [horaInicio, setHoraInicio] = useState('');
  const [horaFin, setHoraFin] = useState('');
  const [modalidad, setModalidad] = useState<'Presencial' | 'Virtual'>('Virtual');

  useEffect(() => {
    if (profile?.id) {
      loadSolicitudes();
    }
  }, [profile]);

  const loadSolicitudes = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('tutorias_solicitudes')
        .select(`
          id,
          alumno_id,
          materia_id,
          tema,
          descripcion,
          estado,
          creada_en,
          materia:materias!materia_id (
            nombre_materia
          ),
          alumno:alumnos!alumno_id (
            estudiante,
            grado_id,
            seccion_id
          )
        `)
        .eq('docente_id', profile?.id)
        .order('creada_en', { ascending: false });

      if (error) throw error;

      const solicitudesFormateadas = (data || []).map((item: any) => ({
        id: item.id,
        alumno_id: item.alumno_id,
        materia_id: item.materia_id,
        alumno_nombre: item.alumno?.estudiante || 'Sin nombre',
        materia_nombre: item.materia?.nombre_materia || 'Sin materia',
        tema: item.tema,
        descripcion: item.descripcion,
        estado: item.estado,
        creada_en: item.creada_en,
        grado_id: item.alumno?.grado_id,
        seccion_id: item.alumno?.seccion_id,
      }));

      setSolicitudes(solicitudesFormateadas);
    } catch (error: any) {
      console.error('Error loading solicitudes:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAceptar = async () => {
    if (!selectedSolicitud) return;

    try {
      const { error: updateError } = await supabase
        .from('tutorias_solicitudes')
        .update({ estado: 'Aceptada' })
        .eq('id', selectedSolicitud.id);

      if (updateError) throw updateError;

      const { error: historialError } = await supabase
        .from('tutorias_historial')
        .insert({
          solicitud_id: selectedSolicitud.id,
          actor_role: 'Docente',
          actor_id: profile?.id,
          accion: 'Solicitud aceptada',
          detalle: 'El docente aceptó la solicitud de tutoría',
        });

      if (historialError) throw historialError;

      await supabase.from('notificaciones').insert({
        usuario_id: selectedSolicitud.alumno_id,
        tipo: 'tutoria_aceptada',
        mensaje: `Tu solicitud de tutoría sobre "${selectedSolicitud.tema}" ha sido aceptada`,
        leido: false,
      });

      toast.success('Solicitud aceptada exitosamente');
      setShowAceptarModal(false);
      setSelectedSolicitud(null);
      loadSolicitudes();
    } catch (error: any) {
      console.error('Error accepting solicitud:', error);
      toast.error('Error al aceptar la solicitud');
    }
  };

  const handleRechazar = async () => {
    if (!selectedSolicitud) return;

    try {
      const { error: updateError } = await supabase
        .from('tutorias_solicitudes')
        .update({ estado: 'Rechazada' })
        .eq('id', selectedSolicitud.id);

      if (updateError) throw updateError;

      const { error: historialError } = await supabase
        .from('tutorias_historial')
        .insert({
          solicitud_id: selectedSolicitud.id,
          actor_role: 'Docente',
          actor_id: profile?.id,
          accion: 'Solicitud rechazada',
          detalle: motivoRechazo || 'Sin motivo especificado',
        });

      if (historialError) throw historialError;

      await supabase.from('notificaciones').insert({
        usuario_id: selectedSolicitud.alumno_id,
        tipo: 'tutoria_rechazada',
        mensaje: `Tu solicitud de tutoría sobre "${selectedSolicitud.tema}" ha sido rechazada`,
        leido: false,
      });

      toast.success('Solicitud rechazada');
      setShowRechazarModal(false);
      setSelectedSolicitud(null);
      setMotivoRechazo('');
      loadSolicitudes();
    } catch (error: any) {
      console.error('Error rejecting solicitud:', error);
      toast.error('Error al rechazar la solicitud');
    }
  };

  const handleProgramar = async () => {
    if (!selectedSolicitud || !fechaProgramada || !horaInicio || !horaFin) {
      toast.error('Por favor completa todos los campos');
      return;
    }

    if (!selectedSolicitud.grado_id || !selectedSolicitud.seccion_id) {
      toast.error('No se pudo obtener la información del alumno');
      return;
    }

    try {
      const topicName = `Tutoría: ${selectedSolicitud.tema}`;
      const startDateTime = new Date(`${fechaProgramada}T${horaInicio}`).toISOString();
      const endDateTime = new Date(`${fechaProgramada}T${horaFin}`);
      const duration = Math.floor((endDateTime.getTime() - new Date(`${fechaProgramada}T${horaInicio}`).getTime()) / 60000);

      const zoomResponse = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-zoom-meeting`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            topic: topicName,
            start_time: startDateTime,
            duration: duration,
            agenda: 'Tutoría virtual programada',
          }),
        }
      );

      if (!zoomResponse.ok) {
        const errorText = await zoomResponse.text();
        console.error('Error creating Zoom meeting:', errorText);
        toast.error('Error al crear la reunión de Zoom. Por favor intenta nuevamente.');
        return;
      }

      const zoomData = await zoomResponse.json();

      const { data: sesion, error: sesionError } = await supabase
        .from('sesiones')
        .insert({
          docente_id: profile?.id,
          materia_id: selectedSolicitud.materia_id,
          grado_id: selectedSolicitud.grado_id,
          seccion_id: selectedSolicitud.seccion_id,
          tipo_sesion: 'Programada',
          modalidad: 'Virtual',
          tipo_general: 'Tutoría',
          fecha: fechaProgramada,
          hora: horaInicio,
          estado: 'programada',
          es_tutoria: true,
          solicitud_tutoria_id: selectedSolicitud.id,
          para_todos: false,
          zoom_meeting_id: zoomData?.id?.toString() || null,
          zoom_join_url: zoomData?.join_url || null,
          zoom_start_url: zoomData?.start_url || null,
          zoom_password: zoomData?.password || null,
        })
        .select()
        .single();

      if (sesionError) throw sesionError;

      const { error: sesionAlumnoError } = await supabase
        .from('sesiones_alumno')
        .insert({
          sesion_id: sesion.id_sesion,
          alumno_id: selectedSolicitud.alumno_id,
        });

      if (sesionAlumnoError) throw sesionAlumnoError;

      const { error: updateError } = await supabase
        .from('tutorias_solicitudes')
        .update({
          estado: 'Programada',
          sesion_id: sesion.id_sesion,
        })
        .eq('id', selectedSolicitud.id);

      if (updateError) throw updateError;

      const { error: historialError } = await supabase
        .from('tutorias_historial')
        .insert({
          solicitud_id: selectedSolicitud.id,
          actor_role: 'Docente',
          actor_id: profile?.id,
          accion: 'Tutoría programada',
          detalle: `Fecha: ${fechaProgramada}, Hora: ${horaInicio}, Modalidad: Virtual (con Zoom)`,
        });

      if (historialError) throw historialError;

      await supabase.from('notificaciones').insert({
        usuario_id: selectedSolicitud.alumno_id,
        tipo: 'tutoria_programada',
        mensaje: `Tu tutoría sobre "${selectedSolicitud.tema}" ha sido programada para el ${new Date(
          fechaProgramada
        ).toLocaleDateString('es-PE')} a las ${horaInicio} (Virtual)`,
        leido: false,
      });

      toast.success('Tutoría programada con Zoom correctamente');
      setShowProgramarModal(false);
      setSelectedSolicitud(null);
      setFechaProgramada('');
      setHoraInicio('');
      setHoraFin('');
      setModalidad('Virtual');
      loadSolicitudes();
    } catch (error: any) {
      console.error('Error programming tutoria:', error);
      toast.error('Error al programar la tutoría: ' + (error.message || 'Error desconocido'));
    }
  };

  const handleFinalizar = async (solicitud: Solicitud) => {
    if (!confirm('¿Estás seguro de que deseas finalizar esta tutoría?')) {
      return;
    }

    try {
      const { error: updateError } = await supabase
        .from('tutorias_solicitudes')
        .update({ estado: 'Finalizada' })
        .eq('id', solicitud.id);

      if (updateError) throw updateError;

      const { error: historialError } = await supabase
        .from('tutorias_historial')
        .insert({
          solicitud_id: solicitud.id,
          actor_role: 'Docente',
          actor_id: profile?.id,
          accion: 'Tutoría finalizada',
          detalle: 'El docente marcó la tutoría como finalizada',
        });

      if (historialError) throw historialError;

      await supabase.from('notificaciones').insert({
        usuario_id: solicitud.alumno_id,
        tipo: 'tutoria_finalizada',
        mensaje: `La tutoría sobre "${solicitud.tema}" ha sido finalizada`,
        leido: false,
      });

      toast.success('Tutoría finalizada exitosamente');
      loadSolicitudes();
    } catch (error: any) {
      console.error('Error finalizing tutoria:', error);
      toast.error('Error al finalizar la tutoría');
    }
  };

  const handleVerHistorial = async (solicitud: Solicitud) => {
    try {
      const { data, error } = await supabase
        .from('tutorias_historial')
        .select('*')
        .eq('solicitud_id', solicitud.id)
        .order('creada_en', { ascending: true });

      if (error) throw error;

      setHistorial(data || []);
      setSelectedSolicitud(solicitud);
      setShowHistorialModal(true);
    } catch (error: any) {
      console.error('Error loading historial:', error);
      toast.error('Error al cargar el historial');
    }
  };

  const getEstadoColor = (estado: string) => {
    switch (estado) {
      case 'Pendiente':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'Aceptada':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'Programada':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'Rechazada':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'Finalizada':
        return 'bg-gray-100 text-gray-800 border-gray-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getEstadoIcon = (estado: string) => {
    switch (estado) {
      case 'Pendiente':
        return <ClockIcon className="w-5 h-5" />;
      case 'Aceptada':
        return <CheckCircleIcon className="w-5 h-5" />;
      case 'Programada':
        // CAMBIO: Usamos un círculo azul para Programadas
        return <span className="w-5 h-5 flex items-center justify-center">🔵</span>;
      case 'Rechazada':
        return <XCircleIcon className="w-5 h-5" />;
      case 'Finalizada':
        return <FlagIcon className="w-5 h-5" />;
      default:
        return <ClockIcon className="w-5 h-5" />;
    }
  };

  const filteredSolicitudes = solicitudes.filter((s) => {
    if (activeTab === 'pendientes') return s.estado === 'Pendiente';
    if (activeTab === 'aceptadas') return s.estado === 'Aceptada';
    if (activeTab === 'programadas') return s.estado === 'Programada';
    if (activeTab === 'finalizadas') return s.estado === 'Finalizada';
    return false;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div className="flex items-center space-x-3">
            <div className="bg-blue-100 p-3 rounded-lg">
              <AcademicCapIcon className="w-8 h-8 text-blue-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Solicitudes de Tutorías</h1>
              <p className="text-sm text-gray-600">Gestiona las solicitudes de tus alumnos</p>
            </div>
          </div>
          <button
            onClick={loadSolicitudes}
            className="flex items-center justify-center gap-2 px-5 py-2.5 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium"
          >
            <ArrowPathIcon className="w-5 h-5" />
            Actualizar
          </button>
        </div>

        <div className="flex gap-2 mb-6 border-b">
          <button
            onClick={() => setActiveTab('pendientes')}
            className={`px-4 py-2 font-medium transition-colors border-b-2 ${
              activeTab === 'pendientes'
                ? 'border-yellow-500 text-yellow-700'
                : 'border-transparent text-gray-600 hover:text-gray-900'
            }`}
          >
            🟡 Pendientes ({solicitudes.filter((s) => s.estado === 'Pendiente').length})
          </button>
          <button
            onClick={() => setActiveTab('aceptadas')}
            className={`px-4 py-2 font-medium transition-colors border-b-2 ${
              activeTab === 'aceptadas'
                ? 'border-green-500 text-green-700'
                : 'border-transparent text-gray-600 hover:text-gray-900'
            }`}
          >
            🟢 Aceptadas ({solicitudes.filter((s) => s.estado === 'Aceptada').length})
          </button>
          <button
            onClick={() => setActiveTab('programadas')}
            className={`px-4 py-2 font-medium transition-colors border-b-2 ${
              activeTab === 'programadas'
                ? 'border-blue-500 text-blue-700'
                : 'border-transparent text-gray-600 hover:text-gray-900'
            }`}
          >
            🔵 Programadas ({solicitudes.filter((s) => s.estado === 'Programada').length})
          </button>
          <button
            onClick={() => setActiveTab('finalizadas')}
            className={`px-4 py-2 font-medium transition-colors border-b-2 ${
              activeTab === 'finalizadas'
                ? 'border-gray-500 text-gray-700'
                : 'border-transparent text-gray-600 hover:text-gray-900'
            }`}
          >
            ⚪ Finalizadas ({solicitudes.filter((s) => s.estado === 'Finalizada').length})
          </button>
        </div>

        {filteredSolicitudes.length === 0 ? (
          <div className="text-center py-16">
            <div className="bg-gray-50 w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-4">
              <AcademicCapIcon className="w-12 h-12 text-gray-400" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              No tienes solicitudes de tutoría en este momento
            </h3>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredSolicitudes.map((solicitud) => (
              <div
                key={solicitud.id}
                className="border border-gray-200 rounded-lg p-5 hover:shadow-md transition-shadow bg-white"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <h3 className="font-bold text-gray-900 text-lg mb-1">{solicitud.tema}</h3>
                    <p className="text-sm text-gray-600 flex items-center gap-1">
                      <UserIcon className="w-4 h-4" />
                      {solicitud.alumno_nombre}
                    </p>
                  </div>
                  <div
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border ${getEstadoColor(
                      solicitud.estado
                    )}`}
                  >
                    {getEstadoIcon(solicitud.estado)}
                    {solicitud.estado}
                  </div>
                </div>

                <div className="space-y-2 mb-4">
                  <p className="text-sm text-gray-600 flex items-center gap-1">
                    <AcademicCapIcon className="w-4 h-4" />
                    <span className="font-medium">Materia:</span>
                    {solicitud.materia_nombre}
                  </p>
                  <p className="text-xs text-gray-500 flex items-center gap-1">
                    <CalendarIcon className="w-4 h-4" />
                    {new Date(solicitud.creada_en).toLocaleDateString('es-PE', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </p>
                </div>

                {solicitud.descripcion && (
                  <div className="bg-gray-50 p-3 rounded-lg mb-4">
                    <p className="text-xs text-gray-700 line-clamp-2">{solicitud.descripcion}</p>
                  </div>
                )}

                <div className="flex gap-2 pt-3 border-t">
                  {solicitud.estado === 'Pendiente' && (
                    <>
                      <button
                        onClick={() => {
                          setSelectedSolicitud(solicitud);
                          setShowAceptarModal(true);
                        }}
                        className="flex-1 px-3 py-2 text-sm bg-green-50 text-green-700 rounded-lg hover:bg-green-100 transition-colors font-medium"
                      >
                        ✅ Aceptar
                      </button>
                      <button
                        onClick={() => {
                          setSelectedSolicitud(solicitud);
                          setShowRechazarModal(true);
                        }}
                        className="flex-1 px-3 py-2 text-sm bg-red-50 text-red-700 rounded-lg hover:bg-red-100 transition-colors font-medium"
                      >
                        ❌ Rechazar
                      </button>
                    </>
                  )}
                  {solicitud.estado === 'Aceptada' && (
                    <>
                      <button
                        onClick={() => {
                          setSelectedSolicitud(solicitud);
                          setShowProgramarModal(true);
                        }}
                        className="flex-1 px-3 py-2 text-sm bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors font-medium"
                      >
                        📅 Programar
                      </button>
                      <button
                        onClick={() => handleFinalizar(solicitud)}
                        className="flex-1 px-3 py-2 text-sm bg-gray-50 text-gray-700 rounded-lg hover:bg-gray-100 transition-colors font-medium"
                      >
                        🏁 Finalizar
                      </button>
                    </>
                  )}
                  {solicitud.estado === 'Finalizada' && (
                    <button
                      onClick={() => handleVerHistorial(solicitud)}
                      className="flex-1 px-3 py-2 text-sm bg-gray-50 text-gray-700 rounded-lg hover:bg-gray-100 transition-colors font-medium"
                    >
                      Ver Historial
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

      </div>

      {/* Modales (Aceptar, Rechazar, Programar, Historial) se mantienen igual que en tu código original */}
      {showAceptarModal && selectedSolicitud && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="bg-green-600 px-6 py-4 rounded-t-lg">
              <h2 className="text-xl font-bold text-white">Aceptar Solicitud</h2>
            </div>
            <div className="p-6">
              <p className="text-gray-700 mb-4">
                ¿Estás seguro de que deseas aceptar la solicitud de tutoría sobre "{selectedSolicitud.tema}" de {selectedSolicitud.alumno_nombre}?
              </p>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => {
                    setShowAceptarModal(false);
                    setSelectedSolicitud(null);
                  }}
                  className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleAceptar}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium"
                >
                  Aceptar Solicitud
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showRechazarModal && selectedSolicitud && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="bg-red-600 px-6 py-4 rounded-t-lg">
              <h2 className="text-xl font-bold text-white">Rechazar Solicitud</h2>
            </div>
            <div className="p-6">
              <p className="text-gray-700 mb-4">
                ¿Estás seguro de que deseas rechazar la solicitud de tutoría sobre "{selectedSolicitud.tema}" de {selectedSolicitud.alumno_nombre}?
              </p>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Motivo (opcional)
                </label>
                <textarea
                  value={motivoRechazo}
                  onChange={(e) => setMotivoRechazo(e.target.value)}
                  rows={3}
                  placeholder="Explica brevemente el motivo del rechazo..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => {
                    setShowRechazarModal(false);
                    setSelectedSolicitud(null);
                    setMotivoRechazo('');
                  }}
                  className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleRechazar}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium"
                >
                  Rechazar Solicitud
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showProgramarModal && selectedSolicitud && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="bg-blue-600 px-6 py-4 rounded-t-lg">
              <h2 className="text-xl font-bold text-white">Programar Tutoría</h2>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Fecha <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  value={fechaProgramada}
                  onChange={(e) => setFechaProgramada(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Hora Inicio <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="time"
                    value={horaInicio}
                    onChange={(e) => setHoraInicio(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Hora Fin <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="time"
                    value={horaFin}
                    onChange={(e) => setHoraFin(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">💻</span>
                  <div>
                    <p className="text-sm font-semibold text-blue-900">Modalidad: Virtual</p>
                    <p className="text-xs text-blue-700">Todas las tutorías son virtuales</p>
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t">
                <button
                  onClick={() => {
                    setShowProgramarModal(false);
                    setSelectedSolicitud(null);
                    setFechaProgramada('');
                    setHoraInicio('');
                    setHoraFin('');
                    setModalidad('Virtual');
                  }}
                  className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleProgramar}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
                >
                  Programar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showHistorialModal && selectedSolicitud && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[80vh] overflow-hidden flex flex-col">
            <div className="bg-gray-600 px-6 py-4 flex items-center justify-between text-white">
              <h2 className="text-xl font-bold">Historial de la Tutoría</h2>
              <button
                onClick={() => {
                  setShowHistorialModal(false);
                  setSelectedSolicitud(null);
                }}
                className="hover:bg-white hover:bg-opacity-20 p-2 rounded-full transition-colors"
              >
                <XCircleIcon className="w-6 h-6" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {historial.length === 0 ? (
                <p className="text-center text-gray-500 py-8">No hay historial disponible</p>
              ) : (
                <div className="space-y-4">
                  {historial.map((evento, index) => (
                    <div key={evento.id} className="flex gap-4">
                      <div className="flex flex-col items-center">
                        <div className="w-3 h-3 bg-blue-600 rounded-full"></div>
                        {index < historial.length - 1 && (
                          <div className="w-0.5 h-full bg-gray-300 mt-1"></div>
                        )}
                      </div>
                      <div className="flex-1 pb-6">
                        <p className="font-semibold text-gray-900">{evento.accion}</p>
                        {evento.detalle && (
                          <p className="text-sm text-gray-600 mt-1">{evento.detalle}</p>
                        )}
                        <p className="text-xs text-gray-500 mt-2">
                          {new Date(evento.creada_en).toLocaleString('es-PE')} -{' '}
                          {evento.actor_role === 'docente' ? 'Docente' : 'Alumno'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t p-4 bg-gray-50">
              <button
                onClick={() => {
                  setShowHistorialModal(false);
                  setSelectedSolicitud(null);
                }}
                className="w-full px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors font-medium"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SolicitudesTutorias;