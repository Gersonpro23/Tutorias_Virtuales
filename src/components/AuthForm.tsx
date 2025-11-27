import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
// 1. Eliminamos BookOpenIcon de aquí
import toast from 'react-hot-toast';

interface AuthFormProps {
  isLogin?: boolean;
  onToggle?: () => void;
}

// 2. Quitamos isLogin y onToggle de aquí porque no se usaban en el render
const AuthForm: React.FC<AuthFormProps> = () => {
  const { signInWithUsernameAndPassword } = useAuth();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    username: '',
    password: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // 3. Quitamos 'data' de aquí
      const { error } = await signInWithUsernameAndPassword(formData.username, formData.password);
      
      if (error) {
        toast.error('Error: ' + error.message);
      } else {
        toast.success('¡Bienvenido!');
      }
    } catch (error: any) {
      toast.error('Error: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-red-50 to-red-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div>
          <div className="flex justify-center">
            <img 
              src="/images.png" 
              alt="Logo Institución" 
              className="w-16 h-16 object-contain"
            />
          </div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
            Iniciar Sesión
          </h2>
          <p className="mt-2 text-center text-sm text-gray-600">
            Sistema de Tutorías Virtuales
          </p>
        </div>

        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <h3 className="text-sm font-medium text-red-800 mb-2">ℹ️ Información:</h3>
          <div className="text-xs text-red-800 space-y-1">
            <p>• Ingresa tu nombre de usuario y contraseña</p>
            <p>• Contacta al administrador si tienes problemas de acceso</p>
          </div>
        </div>

        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label htmlFor="username" className="block text-sm font-medium text-gray-700">
                Nombre de Usuario
              </label>
              <input
                id="username"
                name="username"
                type="text"
                required
                value={formData.username}
                onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-red-500 focus:border-red-500"
                placeholder="Ingresa tu nombre de usuario"
              />
              <p className="mt-1 text-xs text-gray-500">Puede contener letras y números</p>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                Contraseña
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-red-500 focus:border-red-500"
                placeholder="Ingresa tu contraseña"
              />
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={loading || !formData.username || !formData.password}
              className="group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-lg text-white bg-primary bg-primary-hover focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? 'Verificando...' : 'Ingresar'}
            </button>
          </div>

          <div className="text-center">
            <div className="text-sm text-gray-600">
              <p className="mb-2">¿Problemas para acceder?</p>
              <p>Contacta al administrador: <a href="mailto:admin@ejemplo.com" className="text-primary hover:opacity-80 font-medium">admin@ejemplo.com</a></p>
              <p className="mt-1">o acércate a dirección para más información</p>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AuthForm;