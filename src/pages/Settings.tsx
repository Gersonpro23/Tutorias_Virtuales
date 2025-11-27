import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';
import {
  SwatchIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline';

interface ThemeColor {
  id: string;
  name: string;
  primary: string;
  primaryHover: string;
  primaryLight: string;
  primaryDark: string;
  preview: string;
}

const themeColors: ThemeColor[] = [
  {
    id: 'red',
    name: 'Rojo',
    primary: 'bg-red-600',
    primaryHover: 'hover:bg-red-700',
    primaryLight: 'bg-red-100',
    primaryDark: 'bg-red-700',
    preview: '#DC2626',
  },
  {
    id: 'blue',
    name: 'Azul',
    primary: 'bg-blue-600',
    primaryHover: 'hover:bg-blue-700',
    primaryLight: 'bg-blue-100',
    primaryDark: 'bg-blue-700',
    preview: '#2563EB',
  },
  {
    id: 'green',
    name: 'Verde',
    primary: 'bg-green-600',
    primaryHover: 'hover:bg-green-700',
    primaryLight: 'bg-green-100',
    primaryDark: 'bg-green-700',
    preview: '#16A34A',
  },
  {
    id: 'purple',
    name: 'Morado',
    primary: 'bg-purple-600',
    primaryHover: 'hover:bg-purple-700',
    primaryLight: 'bg-purple-100',
    primaryDark: 'bg-purple-700',
    preview: '#9333EA',
  },
  {
    id: 'orange',
    name: 'Naranja',
    primary: 'bg-orange-600',
    primaryHover: 'hover:bg-orange-700',
    primaryLight: 'bg-orange-100',
    primaryDark: 'bg-orange-700',
    preview: '#EA580C',
  },
  {
    id: 'pink',
    name: 'Rosa',
    primary: 'bg-pink-600',
    primaryHover: 'hover:bg-pink-700',
    primaryLight: 'bg-pink-100',
    primaryDark: 'bg-pink-700',
    preview: '#DB2777',
  },
  {
    id: 'teal',
    name: 'Verde Azulado',
    primary: 'bg-teal-600',
    primaryHover: 'hover:bg-teal-700',
    primaryLight: 'bg-teal-100',
    primaryDark: 'bg-teal-700',
    preview: '#0D9488',
  },
  {
    id: 'indigo',
    name: 'Índigo',
    primary: 'bg-indigo-600',
    primaryHover: 'hover:bg-indigo-700',
    primaryLight: 'bg-indigo-100',
    primaryDark: 'bg-indigo-700',
    preview: '#4F46E5',
  },
  {
    id: 'yellow',
    name: 'Amarillo',
    primary: 'bg-yellow-600',
    primaryHover: 'hover:bg-yellow-700',
    primaryLight: 'bg-yellow-100',
    primaryDark: 'bg-yellow-700',
    preview: '#CA8A04',
  },
  {
    id: 'gray',
    name: 'Gris',
    primary: 'bg-gray-600',
    primaryHover: 'hover:bg-gray-700',
    primaryLight: 'bg-gray-100',
    primaryDark: 'bg-gray-700',
    preview: '#4B5563',
  },
];

const Settings: React.FC = () => {
  const { profile } = useAuth();
  const [selectedTheme, setSelectedTheme] = useState('red');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadUserTheme();
  }, [profile]);

  const loadUserTheme = async () => {
    if (!profile?.id) return;

    try {
      const { data, error } = await supabase
        .from('usuarios')
        .select('theme_color')
        .eq('id', profile.id)
        .maybeSingle();

      if (!error && data?.theme_color) {
        setSelectedTheme(data.theme_color);
        applyTheme(data.theme_color);
      }
    } catch (error) {
      console.error('Error loading theme:', error);
    }
  };

  const applyTheme = (themeId: string) => {
    document.documentElement.setAttribute('data-theme', themeId);
    localStorage.setItem('theme', themeId);
  };

  const handleThemeChange = async (themeId: string) => {
    if (!profile?.id) {
      toast.error('Error: Usuario no identificado');
      return;
    }

    setSelectedTheme(themeId);
    setLoading(true);

    try {
      const { error } = await supabase
        .from('usuarios')
        .update({ theme_color: themeId })
        .eq('id', profile.id);

      if (error) throw error;

      applyTheme(themeId);
      toast.success('Tema actualizado correctamente');

      setTimeout(() => {
        window.location.reload();
      }, 500);
    } catch (error: any) {
      toast.error('Error al actualizar el tema: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center mb-6">
          <SwatchIcon className="w-8 h-8 text-red-600 mr-3" />
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Configuración de Apariencia</h2>
            <p className="text-gray-600 mt-1">Personaliza el color de la plataforma a tu gusto</p>
          </div>
        </div>

        <div className="border-t pt-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Selecciona tu color favorito</h3>
          <p className="text-sm text-gray-600 mb-6">
            El color seleccionado se aplicará en toda la plataforma (botones, enlaces, encabezados, etc.)
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {themeColors.map((theme) => (
              <button
                key={theme.id}
                onClick={() => handleThemeChange(theme.id)}
                disabled={loading}
                className={`relative p-6 rounded-lg border-2 transition-all ${
                  selectedTheme === theme.id
                    ? 'border-gray-900 shadow-lg scale-105'
                    : 'border-gray-200 hover:border-gray-400 hover:shadow-md'
                } ${loading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <div
                  className="w-full h-24 rounded-lg mb-3"
                  style={{ backgroundColor: theme.preview }}
                />
                <p className="text-sm font-medium text-gray-900 text-center mb-1">
                  {theme.name}
                </p>
                {selectedTheme === theme.id && (
                  <div className="absolute top-2 right-2 bg-white rounded-full p-1 shadow-lg">
                    <CheckCircleIcon className="w-6 h-6 text-green-600" />
                  </div>
                )}
              </button>
            ))}
          </div>


          <div className="mt-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
            <p className="text-sm text-yellow-800">
              <strong>Nota:</strong> Los cambios se aplicarán inmediatamente en toda la plataforma después de seleccionar un color.
            </p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Información de Usuario</h3>
        <div className="space-y-3">
          <div className="flex justify-between py-2 border-b">
            <span className="text-gray-600">Nombre:</span>
            <span className="font-medium text-gray-900">{profile?.full_name}</span>
          </div>
          <div className="flex justify-between py-2 border-b">
            <span className="text-gray-600">Usuario:</span>
            <span className="font-medium text-gray-900">{profile?.nombre_usuario}</span>
          </div>
          <div className="flex justify-between py-2 border-b">
            <span className="text-gray-600">Rol:</span>
            <span className="font-medium text-gray-900 capitalize">{profile?.rol}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
