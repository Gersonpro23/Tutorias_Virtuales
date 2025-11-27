import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import toast from 'react-hot-toast';
import {
  ClipboardDocumentListIcon,
  ClockIcon,
  CheckCircleIcon,
  AcademicCapIcon,
} from '@heroicons/react/24/outline';
import ResolverEvaluacionModal from '../../components/ResolverEvaluacionModal';

// Asegúrate de que esta interfaz coincida con lo que espera tu modal
interface Evaluacion {
  id: number;
  evaluacion_id: number;
  titulo: string;
  descripcion: string | null;
  fecha_limite: string;
  archivo_url: string | null;
  estado: string;
  respuesta_texto: string | null;
  archivo_respuesta_url: string | null;
  nota: number | null;
  fecha_entrega: string | null;
  materia_nombre: string;
  docente_nombre: string;
  docente_id: string;
}

type TabFilter = 'Pendiente' | 'Entregado' | 'Calificado';

const MisEvaluaciones: React.FC = () => {
  const { profile } = useAuth();
  const [evaluaciones, setEvaluaciones] = useState<Evaluacion[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabFilter>('Pendiente');
  
  // Estados para el Modal
  const [selectedEvaluacion, setSelectedEvaluacion] = useState<Evaluacion | null>(null);
  const [showResolverModal, setShowResolverModal] = useState(false);
  const [isReadOnly, setIsReadOnly] = useState(false); // <--- ESTADO CLAVE PARA CONTROLAR EL MODO

  useEffect(() => {
    if (profile?.id) {
      loadEvaluaciones();
    }
  }, [profile]);

  const loadEvaluaciones = async () => {
    try {
      setLoading(true);
      // Ajusta esta consulta según tu estructura real de base de datos
      const { data, error } = await supabase
        .from('evaluaciones_alumnos')
        .select(`
          id,
          evaluacion_id,
          estado,
          respuesta_texto,
          archivo_url,
          nota,
          fecha_entrega,
          docente_id,
          evaluaciones:evaluacion_id (
            titulo,
            descripcion,
            fecha_limite,
            archivo_url
          ),
          docente:docentes!docente_id (
            docente,
            materia:materias!docentes_materia_id_fkey (
              nombre_materia
            )
          )
        `)
        .eq('alumno_id', profile?.id);

      if (error) throw error;

      const evaluacionesFormateadas = (data || [])
        .filter((item: any) => item.evaluaciones)
        .map((item: any) => ({
          id: item.id,
          evaluacion_id: item.evaluacion_id,
          titulo: item.evaluaciones.titulo,
          descripcion: item.evaluaciones.descripcion,
          fecha_limite: item.evaluaciones.fecha_limite,
          archivo_url: item.evaluaciones.archivo_url,
          estado: item.estado,
          respuesta_texto: item.respuesta_texto,
          archivo_respuesta_url: item.archivo_url, // Nota: verifica si este campo viene de 'archivo_url' de la tabla alumnos
          nota: item.nota,
          fecha_entrega: item.fecha_entrega,
          materia_nombre: item.docente?.materia?.nombre_materia || 'Sin materia',
          docente_nombre: item.docente?.docente || 'Sin docente',
          docente_id: item.docente_id,
        }))
        .sort((a: any, b: any) => {
          if (a.estado === 'Pendiente' && b.estado !== 'Pendiente') return -1;
          if (a.estado !== 'Pendiente' && b.estado === 'Pendiente') return 1;
          return new Date(a.fecha_limite).getTime() - new Date(b.fecha_limite).getTime();
        });

      setEvaluaciones(evaluacionesFormateadas);
    } catch (error: any) {
      console.error('Error loading evaluaciones:', error);
      toast.error('Error al cargar las evaluaciones');
    } finally {
      setLoading(false);
    }
  };

  // --- LÓGICA DE BOTONES ---

  // 1. Botón "Resolver" o "Editar Envío" (MODO EDICIÓN)
  const handleEditarEnvio = (evaluacion: Evaluacion) => {
    setSelectedEvaluacion(evaluacion);
    setIsReadOnly(false); // <--- IMPORTANTE: Desactiva modo lectura
    setShowResolverModal(true);
  };

  // 2. Botón "Ver Detalle" o "Ver Resultado" (MODO LECTURA)
  const handleVerDetalle = (evaluacion: Evaluacion) => {
    setSelectedEvaluacion(evaluacion);
    setIsReadOnly(true); // <--- IMPORTANTE: Activa modo lectura
    setShowResolverModal(true);
  };

  const handleCloseResolverModal = () => {
    setShowResolverModal(false);
    setSelectedEvaluacion(null);
    setIsReadOnly(false); // Reseteamos al cerrar
  };

  const handleSuccessResolver = () => {
    loadEvaluaciones();
  };

  const evaluacionesFiltradas = evaluaciones.filter((e) => e.estado === activeTab);

  // Lógica para permitir editar si no ha vencido
  const puedeEditar = (evaluacion: Evaluacion) => {
    const ahora = new Date();
    const limite = new Date(evaluacion.fecha_limite);
    return evaluacion.estado === 'Entregado' && ahora <= limite;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const pendientesCount = evaluaciones.filter((e) => e.estado === 'Pendiente').length;
  const entregadasCount = evaluaciones.filter((e) => e.estado === 'Entregado').length;
  const calificadasCount = evaluaciones.filter((e) => e.estado === 'Calificado').length;

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        
        {/* Encabezado */}
        <div className="flex items-center space-x-3 mb-6">
          <ClipboardDocumentListIcon className="w-8 h-8 text-blue-600" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Mis Evaluaciones</h1>
            <p className="text-sm text-gray-600">
              Gestiona tus evaluaciones pendientes, enviadas y calificadas
            </p>
          </div>
        </div>

        {/* Pestañas (Tabs) */}
        <div className="flex space-x-1 mb-6 border-b border-gray-200">
          <button onClick={() => setActiveTab('Pendiente')} className={`px-6 py-3 font-medium text-sm transition-colors relative ${activeTab === 'Pendiente' ? 'text-yellow-700 border-b-2 border-yellow-600' : 'text-gray-600 hover:text-gray-900'}`}>
             <div className="flex items-center gap-2"><ClockIcon className="w-5 h-5" /> Pendientes {pendientesCount > 0 && <span className="ml-1 px-2 py-0.5 bg-yellow-100 text-yellow-800 text-xs font-semibold rounded-full">{pendientesCount}</span>}</div>
          </button>
          <button onClick={() => setActiveTab('Entregado')} className={`px-6 py-3 font-medium text-sm transition-colors relative ${activeTab === 'Entregado' ? 'text-blue-700 border-b-2 border-blue-600' : 'text-gray-600 hover:text-gray-900'}`}>
             <div className="flex items-center gap-2"><CheckCircleIcon className="w-5 h-5" /> Enviadas {entregadasCount > 0 && <span className="ml-1 px-2 py-0.5 bg-blue-100 text-blue-800 text-xs font-semibold rounded-full">{entregadasCount}</span>}</div>
          </button>
          <button onClick={() => setActiveTab('Calificado')} className={`px-6 py-3 font-medium text-sm transition-colors relative ${activeTab === 'Calificado' ? 'text-green-700 border-b-2 border-green-600' : 'text-gray-600 hover:text-gray-900'}`}>
             <div className="flex items-center gap-2"><AcademicCapIcon className="w-5 h-5" /> Calificadas {calificadasCount > 0 && <span className="ml-1 px-2 py-0.5 bg-green-100 text-green-800 text-xs font-semibold rounded-full">{calificadasCount}</span>}</div>
          </button>
        </div>

        {/* Lista de Evaluaciones */}
        {evaluacionesFiltradas.length === 0 ? (
          <div className="text-center py-12">
            <ClipboardDocumentListIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500">
              No tienes evaluaciones {activeTab === 'Pendiente' ? 'pendientes' : activeTab === 'Entregado' ? 'enviadas' : 'calificadas'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {evaluacionesFiltradas.map((evaluacion) => (
              <div
                key={evaluacion.id}
                className={`border rounded-lg p-5 hover:shadow-md transition-shadow ${
                  activeTab === 'Pendiente' ? 'border-yellow-200 bg-yellow-50' : activeTab === 'Entregado' ? 'border-blue-200 bg-blue-50' : 'border-green-200 bg-green-50'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="font-bold text-gray-900 text-lg">{evaluacion.titulo}</h3>
                      <span className={`px-3 py-1 rounded-full text-xs font-semibold ${evaluacion.estado === 'Calificado' ? 'bg-green-100 text-green-800' : evaluacion.estado === 'Entregado' ? 'bg-blue-100 text-blue-800' : 'bg-yellow-100 text-yellow-800'}`}>{evaluacion.estado}</span>
                    </div>
                    <div className="space-y-1 text-sm text-gray-700 mb-3">
                        <p className="flex items-center gap-2"><AcademicCapIcon className="w-4 h-4 text-gray-500" /> <span className="font-medium">{evaluacion.materia_nombre}</span> <span className="text-gray-500">• {evaluacion.docente_nombre}</span></p>
                        <p className="flex items-center gap-2 text-gray-600"><ClockIcon className="w-4 h-4 text-gray-500" /> Fecha límite: {new Date(evaluacion.fecha_limite).toLocaleDateString('es-PE', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
                        {evaluacion.fecha_entrega && <p className="flex items-center gap-2 text-gray-600"><CheckCircleIcon className="w-4 h-4 text-gray-500" /> Entregado: {new Date(evaluacion.fecha_entrega).toLocaleDateString('es-PE', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>}
                        {evaluacion.nota !== null && <p className="flex items-center gap-2"><span className="font-semibold text-green-700 text-lg">Nota: {evaluacion.nota}</span></p>}
                    </div>
                  </div>
                  
                  {/* BOTONES DE ACCIÓN */}
                  <div className="flex flex-col gap-2">
                    {/* TAB: PENDIENTES */}
                    {activeTab === 'Pendiente' && (
                      <button
                        onClick={() => handleEditarEnvio(evaluacion)}
                        className="px-5 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm font-medium whitespace-nowrap"
                      >
                        Resolver
                      </button>
                    )}

                    {/* TAB: ENTREGADOS */}
                    {activeTab === 'Entregado' && (
                      <>
                        {/* Botón VER DETALLE (Activa modo lectura) */}
                        <button
                          onClick={() => handleVerDetalle(evaluacion)}
                          className="px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium whitespace-nowrap"
                        >
                          Ver Detalle
                        </button>

                        {/* Botón EDITAR (Activa modo edición, solo si no venció) */}
                        {puedeEditar(evaluacion) && (
                          <button
                            onClick={() => handleEditarEnvio(evaluacion)}
                            className="px-5 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition-colors text-sm font-medium whitespace-nowrap"
                          >
                            Editar Envío
                          </button>
                        )}
                      </>
                    )}

                    {/* TAB: CALIFICADOS */}
                    {activeTab === 'Calificado' && (
                      <button
                        onClick={() => handleVerDetalle(evaluacion)}
                        className="px-5 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors text-sm font-medium whitespace-nowrap"
                      >
                        Ver Resultado
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* --- AQUÍ ESTABA EL PROBLEMA PRINCIPAL --- */}
      {/* Nos aseguramos de pasar la propiedad readOnly={isReadOnly} */}
      <ResolverEvaluacionModal
        isOpen={showResolverModal}
        onClose={handleCloseResolverModal}
        evaluacion={selectedEvaluacion}
        alumnoId={profile?.id || ''}
        onSuccess={handleSuccessResolver}
        readOnly={isReadOnly} // <--- ¡ESTA ES LA LÍNEA MÁGICA QUE FALTABA O FALLABA!
      />
    </div>
  );
};

export default MisEvaluaciones;