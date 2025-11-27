import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';
import { XMarkIcon, CalendarDaysIcon } from '@heroicons/react/24/outline';

interface Grado {
  id: number;
  nombre: string;
}

interface Seccion {
  id: number;
  nombre: string;
}

interface ProgramarSesionModalProps {
  onClose?: () => void;
  onSuccess?: () => void;
}

const ProgramarSesionModal: React.FC<ProgramarSesionModalProps> = ({ onClose, onSuccess }) => {
  const { profile } = useAuth();
  const [grados, setGrados] = useState<Grado[]>([]);
  const [secciones, setSecciones] = useState<Seccion[]>([]);
  const [loading, setLoading] = useState(false);
  const [materiaId, setMateriaId] = useState<number | null>(null);
  
  // Para la notificación: guardamos el nombre de la materia
  const [materiaNombre, setMateriaNombre] = useState<string>('');

  const [formData, setFormData] = useState({
    grado_id: '',
    seccion_id: '',
    fecha: '',
    hora: '',
  });

  useEffect(() => {
    if (profile) {
      loadData();
    }
  }, [profile]);

  const loadData = async () => {
    try {
      const [gradosRes, seccionesRes, docenteRes] = await Promise.all([
        supabase.from('grados').select('*').order('nombre'),
        supabase.from('secciones').select('*').order('nombre'),
        supabase.from('docentes').select('materia_id').eq('usuario_id', profile?.id).maybeSingle(),
      ]);

      if (gradosRes.error) throw gradosRes.error;
      if (seccionesRes.error) throw seccionesRes.error;
      if (docenteRes.error) throw docenteRes.error;

      setGrados(gradosRes.data || []);
      setSecciones(seccionesRes.data || []);

      if (docenteRes.data?.materia_id) {
        setMateriaId(docenteRes.data.materia_id);
        
        // Obtener nombre de la materia para la notificación
        const { data: materiaData } = await supabase
          .from('materias')
          .select('nombre_materia') 
          .eq('id', docenteRes.data.materia_id)
          .single();
          
        if (materiaData) {
            setMateriaNombre(materiaData.nombre_materia || (materiaData as any).nombre || '');
        }
      } else {
        toast.error('No tienes una materia asignada. Contacta al administrador.');
      }
    } catch (error: any) {
      console.error('Error loading data:', error);
      toast.error('Error al cargar los datos');
    }
  };

  // --- LÓGICA DE NOTIFICACIÓN MEJORADA ---
  const notificarAlumnos = async (gradoId: number, seccionId: number) => {
    try {
      // 1. Obtener posibles alumnos (todos los del salón)
      // CORRECCIÓN: Quitamos 'id' del select porque la tabla no lo tiene o se llama diferente.
      // Solo necesitamos 'usuario_id' para las notificaciones.
      const { data: estudiantes, error: errorAlumnos } = await supabase
        .from('alumnos')
        .select('usuario_id') 
        .eq('grado_id', gradoId)
        .eq('seccion_id', seccionId);

      if (errorAlumnos) throw errorAlumnos;
      if (!estudiantes || estudiantes.length === 0) return;

      let destinatarios = estudiantes;

      // 2. FILTRAR: Solo alumnos inscritos en ESTA materia
      if (materiaId) {
        const { data: inscripciones, error: errorInscritos } = await supabase
            .from('alumnos_materias')
            .select('alumno_id')
            .eq('materia_id', materiaId);

        if (!errorInscritos && inscripciones) {
            // Creamos una lista de IDs permitidos
            const idsPermitidos = new Set(inscripciones.map(i => i.alumno_id));

            // Filtramos la lista original
            // CORRECCIÓN: Usamos solo usuario_id ya que id no existe
            destinatarios = estudiantes.filter(estudiante => 
                idsPermitidos.has(estudiante.usuario_id)
            );
        }
      }

      if (destinatarios.length === 0) {
          console.log("No se encontraron alumnos inscritos en esta materia para notificar.");
          return;
      }

      // 3. Formatear mensaje
      const fechaObj = new Date(`${formData.fecha}T${formData.hora}`);
      const fechaStr = fechaObj.toLocaleDateString('es-PE', { day: 'numeric', month: 'long' });
      const horaStr = fechaObj.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });

      // 4. Crear notificaciones solo para los FILTRADOS
      const notificaciones = destinatarios.map((alumno) => ({
        usuario_id: alumno.usuario_id,
        mensaje: `Nueva sesión de ${materiaNombre || 'Clase'} programada para el ${fechaStr} a las ${horaStr}`,
        leido: false,
        tipo: 'sesion_programada',
        creado_en: new Date().toISOString()
      }));

      // 5. Insertar
      supabase.from('notificaciones').insert(notificaciones).then(({ error }) => {
         if (error) console.error("Error insertando notificaciones:", error);
      });

    } catch (error) {
      console.error('Error al notificar alumnos:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!materiaId) {
      toast.error('No tienes una materia asignada');
      return;
    }

    if (!formData.grado_id || !formData.seccion_id || !formData.fecha || !formData.hora) {
      toast.error('Por favor completa todos los campos');
      return;
    }

    setLoading(true);

    try {
      const gradoObj = grados.find((g) => g.id === parseInt(formData.grado_id));
      const seccionObj = secciones.find((s) => s.id === parseInt(formData.seccion_id));
      const topicName = `Sesión programada - ${gradoObj?.nombre || ''} ${seccionObj?.nombre || ''}`;

      const startDateTime = new Date(`${formData.fecha}T${formData.hora}`).toISOString();

      // Zoom Mock/Function
      let zoomData: any = {};
      try {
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
              duration: 90,
              agenda: 'Clase virtual programada',
            }),
          }
        );

        if (zoomResponse.ok) {
            zoomData = await zoomResponse.json();
        }
      } catch (zoomErr) {
          console.error("Error conectando con Zoom:", zoomErr);
      }

      // Insertar sesión
      const { error } = await supabase.from('sesiones').insert({
        docente_id: profile?.id,
        materia_id: materiaId,
        grado_id: parseInt(formData.grado_id),
        seccion_id: parseInt(formData.seccion_id),
        tipo_sesion: 'Programada',
        modalidad: 'Virtual',
        tipo_general: 'General',
        fecha: formData.fecha,
        hora: formData.hora,
        estado: 'programada',
        es_tutoria: false,
        zoom_meeting_id: zoomData?.id?.toString() || null,
        zoom_join_url: zoomData?.join_url || null,
        zoom_start_url: zoomData?.start_url || null,
        zoom_password: zoomData?.password || null,
      });

      if (error) throw error;

      // --- DISPARAR NOTIFICACIÓN (SOLO A LOS INSCRITOS) ---
      notificarAlumnos(parseInt(formData.grado_id), parseInt(formData.seccion_id));

      toast.success('Sesión programada correctamente');
      
      // Verificación de seguridad para evitar crash
      if (onSuccess) onSuccess();

    } catch (error: any) {
      console.error('Error creating session:', error);
      toast.error('Error al programar la sesión: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const getTodayDate = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between">
          <div className="flex items-center">
            <CalendarDaysIcon className="w-6 h-6 text-primary mr-2" />
            <h3 className="text-lg font-semibold text-gray-900">Programar Sesión</h3>
          </div>
          <button
            onClick={() => onClose && onClose()}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Grado <span className="text-red-500">*</span>
            </label>
            <select
              value={formData.grado_id}
              onChange={(e) => setFormData({ ...formData, grado_id: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
              required
            >
              <option value="">Seleccionar grado</option>
              {grados.map((grado) => (
                <option key={grado.id} value={grado.id}>
                  {grado.nombre}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Sección <span className="text-red-500">*</span>
            </label>
            <select
              value={formData.seccion_id}
              onChange={(e) => setFormData({ ...formData, seccion_id: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
              required
            >
              <option value="">Seleccionar sección</option>
              {secciones.map((seccion) => (
                <option key={seccion.id} value={seccion.id}>
                  {seccion.nombre}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Fecha <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              value={formData.fecha}
              onChange={(e) => setFormData({ ...formData, fecha: e.target.value })}
              min={getTodayDate()}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Hora <span className="text-red-500">*</span>
            </label>
            <input
              type="time"
              value={formData.hora}
              onChange={(e) => setFormData({ ...formData, hora: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
              required
            />
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-sm text-blue-800">
              <strong>Nota:</strong> La sesión se programará y podrás iniciarla cuando lo desees desde la lista de sesiones.
              La materia se asignará automáticamente según tu perfil.
            </p>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={() => onClose && onClose()}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors font-medium"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading || !materiaId}
              className="flex-1 px-4 py-2 bg-primary text-white rounded-lg bg-primary-hover transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Programando...' : 'Programar Sesión'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ProgramarSesionModal;
