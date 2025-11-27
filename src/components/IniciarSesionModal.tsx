import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';
import { formatDatePeru } from '../lib/dateUtils';
import { XMarkIcon, PlayIcon } from '@heroicons/react/24/outline';

interface Grado {
  id: number;
  nombre: string;
}

interface Seccion {
  id: number;
  nombre: string;
}

interface IniciarSesionModalProps {
  onClose: () => void;
  onSuccess: (sessionData: {
    id: number;
    materia: string;
    grado: string;
    seccion: string;
    zoom_meeting_id?: string | null;
    zoom_join_url?: string | null;
    zoom_start_url?: string | null;
    zoom_password?: string | null;
  }) => void;
}

const IniciarSesionModal: React.FC<IniciarSesionModalProps> = ({ onClose, onSuccess }) => {
  const { profile } = useAuth();
  const [grados, setGrados] = useState<Grado[]>([]);
  const [secciones, setSecciones] = useState<Seccion[]>([]);
  const [loading, setLoading] = useState(false);
  const [materiaId, setMateriaId] = useState<number | null>(null);

  const [formData, setFormData] = useState({
    grado_id: '',
    seccion_id: '',
  });

  useEffect(() => {
    loadData();
  }, []);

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
      setMateriaId(docenteRes.data?.materia_id || null);

      if (!docenteRes.data?.materia_id) {
        toast.error('No tienes una materia asignada. Contacta al administrador.');
      }
    } catch (error: any) {
      console.error('Error loading data:', error);
      toast.error('Error al cargar los datos');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!materiaId) {
      toast.error('No tienes una materia asignada');
      return;
    }

    if (!formData.grado_id || !formData.seccion_id) {
      toast.error('Por favor selecciona grado y sección');
      return;
    }

    setLoading(true);

    try {
      const now = new Date();
      const currentDate = now.toISOString().split('T')[0];
      const currentTime = now.toTimeString().split(' ')[0].substring(0, 5);

      const gradoObj = grados.find((g) => g.id === parseInt(formData.grado_id));
      const seccionObj = secciones.find((s) => s.id === parseInt(formData.seccion_id));

      const topicName = `Sesión en vivo - ${gradoObj?.nombre || ''} ${seccionObj?.nombre || ''}`;

      let zoomData = null;

      try {
        console.log('Creating Zoom meeting for instant session...');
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
              duration: 90,
              agenda: 'Clase virtual en vivo',
            }),
          }
        );

        if (zoomResponse.ok) {
          zoomData = await zoomResponse.json();
          console.log('Zoom meeting created:', zoomData);
        } else {
          const errorText = await zoomResponse.text();
          console.error('Zoom API error:', errorText);
          toast.error('No se pudo crear la reunión de Zoom. La sesión continuará sin Zoom.');
        }
      } catch (zoomError) {
        console.error('Error calling Zoom function:', zoomError);
        toast.error('Error al conectar con Zoom. La sesión continuará sin Zoom.');
      }

      const { data, error } = await supabase
        .from('sesiones')
        .insert({
          docente_id: profile?.id,
          materia_id: materiaId,
          grado_id: parseInt(formData.grado_id),
          seccion_id: parseInt(formData.seccion_id),
          tipo_sesion: 'En Vivo',
          fecha: currentDate,
          hora: currentTime,
          estado: 'En curso',
          zoom_meeting_id: zoomData?.id?.toString() || null,
          zoom_join_url: zoomData?.join_url || null,
          zoom_start_url: zoomData?.start_url || null,
          zoom_password: zoomData?.password || null,
        })
        .select(
          `
          id_sesion,
          zoom_meeting_id,
          zoom_join_url,
          zoom_start_url,
          zoom_password,
          materia:materias(nombre_materia),
          grado:grados(nombre),
          seccion:secciones(nombre)
        `
        )
        .single();

      if (error) throw error;

      toast.success(zoomData ? 'Sesión de Zoom creada correctamente' : 'Sesión iniciada correctamente');
      onSuccess({
        id: data.id_sesion,
        materia: (data.materia as any)?.nombre_materia || '',
        grado: gradoObj?.nombre || '',
        seccion: seccionObj?.nombre || '',
        zoom_meeting_id: data.zoom_meeting_id,
        zoom_join_url: data.zoom_join_url,
        zoom_start_url: data.zoom_start_url,
        zoom_password: data.zoom_password,
      });
    } catch (error: any) {
      console.error('Error starting session:', error);
      toast.error('Error al iniciar la sesión: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between">
          <div className="flex items-center">
            <PlayIcon className="w-6 h-6 text-green-600 mr-2" />
            <h3 className="text-lg font-semibold text-gray-900">Iniciar Sesión en Vivo</h3>
          </div>
          <button
            onClick={onClose}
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
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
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
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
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

          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <p className="text-sm text-green-800">
              <strong>Sesión en Vivo:</strong> Al confirmar, se creará una sesión con:
            </p>
            <ul className="text-sm text-green-800 mt-2 space-y-1 list-disc list-inside">
              <li>Tipo: En Vivo</li>
              <li>Fecha: Hoy ({formatDatePeru(new Date().toISOString())})</li>
              <li>Estado: En curso</li>
              <li>Hora: Actual</li>
            </ul>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors font-medium"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading || !materiaId}
              className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Iniciando...' : 'Iniciar Sesión'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default IniciarSesionModal;
