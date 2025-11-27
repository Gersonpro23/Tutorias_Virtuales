import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';
import { XMarkIcon, PencilSquareIcon } from '@heroicons/react/24/outline';

interface EditSessionModalProps {
  session: {
    id_sesion: number;
    grado_id: number;
    seccion_id: number;
    fecha: string;
    hora: string;
    materia?: { nombre_materia: string };
    grado?: { nombre: string };
    seccion?: { nombre: string };
  };
  onClose: () => void;
  onSuccess: () => void;
}

interface Grado {
  id: number;
  nombre: string;
}

interface Seccion {
  id: number;
  nombre: string;
}

const EditSessionModal: React.FC<EditSessionModalProps> = ({ session, onClose, onSuccess }) => {
  const [grados, setGrados] = useState<Grado[]>([]);
  const [secciones, setSecciones] = useState<Seccion[]>([]);
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    grado_id: session.grado_id.toString(),
    seccion_id: session.seccion_id.toString(),
    fecha: session.fecha,
    hora: session.hora || '',
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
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
      console.error('Error loading data:', error);
      toast.error('Error al cargar los datos');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.grado_id || !formData.seccion_id || !formData.fecha || !formData.hora) {
      toast.error('Por favor completa todos los campos');
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase
        .from('sesiones')
        .update({
          grado_id: parseInt(formData.grado_id),
          seccion_id: parseInt(formData.seccion_id),
          fecha: formData.fecha,
          hora: formData.hora,
        })
        .eq('id_sesion', session.id_sesion);

      if (error) throw error;

      toast.success('Sesión actualizada correctamente');
      onSuccess();
    } catch (error: any) {
      console.error('Error updating session:', error);
      toast.error('Error al actualizar la sesión: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const getTomorrowDate = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between">
          <div className="flex items-center">
            <PencilSquareIcon className="w-6 h-6 text-primary mr-2" />
            <h3 className="text-lg font-semibold text-gray-900">Editar Sesión</h3>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
            <p className="text-sm text-blue-800 font-medium">
              {session.materia?.nombre_materia}
            </p>
          </div>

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
              min={getTomorrowDate()}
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
              disabled={loading}
              className="flex-1 px-4 py-2 bg-primary text-white rounded-lg bg-primary-hover transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Guardando...' : 'Guardar Cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditSessionModal;
