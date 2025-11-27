import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { XMarkIcon, MagnifyingGlassIcon, UserIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';

interface DeleteUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUserDeleted: () => void;
}

interface SearchResult {
  id: string;
  usuario_id: string;
  full_name: string;
  username: string;
  // CAMBIO: 'alumno'
  rol: 'alumno' | 'docente' | 'administrador';
  dni?: string;
}

const DeleteUserModal: React.FC<DeleteUserModalProps> = ({
  isOpen,
  onClose,
  onUserDeleted,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [selectedUser, setSelectedUser] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);

  const resetModal = () => {
    setSearchTerm('');
    setSearchResults([]);
    setSelectedUser(null);
    setShowConfirmation(false);
  };

  const handleSearch = async () => {
    if (!searchTerm.trim()) {
      toast.error('Por favor ingresa un término de búsqueda');
      return;
    }

    setLoading(true);
    try {
      const results: SearchResult[] = [];

      // Buscar en alumnos
      const { data: alumnos, error: alumnosError } = await supabase
        .from('alumnos')
        .select(`
          *,
          usuarios!inner(id, nombre_usuario)
        `)
        .or(`estudiante.ilike.%${searchTerm}%,dni.ilike.%${searchTerm}%`);

      if (!alumnosError && alumnos) {
        alumnos.forEach((alumno: any) => {
          results.push({
            id: alumno.usuario_id,
            usuario_id: alumno.usuario_id,
            full_name: alumno.estudiante,
            username: alumno.usuarios.nombre_usuario,
            // CAMBIO: 'alumno'
            rol: 'alumno',
            dni: alumno.dni,
          });
        });
      }

      // Buscar en docentes
      const { data: docentes, error: docentesError } = await supabase
        .from('docentes')
        .select(`
          *,
          usuarios!inner(id, nombre_usuario)
        `)
        .ilike('docente', `%${searchTerm}%`);

      if (!docentesError && docentes) {
        docentes.forEach((docente: any) => {
          results.push({
            id: docente.usuario_id,
            usuario_id: docente.usuario_id,
            full_name: docente.docente,
            username: docente.usuarios.nombre_usuario,
            rol: 'docente',
          });
        });
      }

      // Buscar en administradores
      const { data: administradores, error: adminError } = await supabase
        .from('administradores')
        .select(`
          *,
          usuarios!inner(id, nombre_usuario)
        `)
        .or(`nombres.ilike.%${searchTerm}%,apellidos.ilike.%${searchTerm}%`);

      if (!adminError && administradores) {
        administradores.forEach((admin: any) => {
          results.push({
            id: admin.usuario_id,
            usuario_id: admin.usuario_id,
            full_name: `${admin.nombres} ${admin.apellidos}`,
            username: admin.usuarios.nombre_usuario,
            rol: 'administrador',
          });
        });
      }

      // También buscar directamente en usuarios por nombre de usuario
      const { data: usuarios, error: usuariosError } = await supabase
        .from('usuarios')
        .select('*')
        .ilike('nombre_usuario', `%${searchTerm}%`);

      if (!usuariosError && usuarios) {
        for (const usuario of usuarios) {
          const exists = results.some(r => r.usuario_id === usuario.id);
          if (!exists) {
            // CAMBIO: Mapeo de roles
            let rol: 'administrador' | 'docente' | 'alumno' = 'alumno';
            if (usuario.rol_id === 1) rol = 'administrador';
            else if (usuario.rol_id === 2) rol = 'docente';
            
            results.push({
              id: usuario.id,
              usuario_id: usuario.id,
              full_name: usuario.nombre_usuario,
              username: usuario.nombre_usuario,
              rol: rol,
            });
          }
        }
      }

      setSearchResults(results);
      
      if (results.length === 0) {
        toast('Usuario no encontrado', { icon: 'ℹ️' });
      }
    } catch (error) {
      console.error('Error searching users:', error);
      toast('Usuario no encontrado', { icon: 'ℹ️' });
    } finally {
      setLoading(false);
    }
  };

  const handleSelectUser = (user: SearchResult) => {
    setSelectedUser(user);
    setShowConfirmation(true);
  };

  const handleConfirmDelete = async () => {
    if (!selectedUser) return;

    setDeleting(true);
    try {
      const { error } = await supabase
        .from('usuarios')
        .delete()
        .eq('id', selectedUser.usuario_id);

      if (error) {
        throw error;
      }

      toast.success('Usuario eliminado correctamente');
      onUserDeleted();
      onClose();
      resetModal();
    } catch (error: any) {
      console.error('Error deleting user:', error);
      toast.error('Error al eliminar usuario: ' + error.message);
    } finally {
      setDeleting(false);
    }
  };

  const handleClose = () => {
    onClose();
    resetModal();
  };

  const getRoleColor = (rol: string) => {
    switch (rol) {
      case 'administrador': return 'bg-purple-100 text-purple-800';
      case 'docente': return 'bg-blue-100 text-blue-800';
      case 'alumno': return 'bg-green-100 text-green-800'; // CAMBIO: 'alumno'
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getRoleLabel = (rol: string) => {
    switch (rol) {
      case 'administrador': return 'Administrador';
      case 'docente': return 'Docente';
      case 'alumno': return 'Alumno'; // CAMBIO: 'alumno' -> Alumno
      default: return 'Usuario';
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b">
          <h3 className="text-lg font-semibold text-gray-900">Eliminar Usuario</h3>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-gray-500"
          >
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6">
          {!showConfirmation ? (
            // Búsqueda de usuario
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Buscar Usuario para Eliminar
                </label>
                <div className="flex space-x-2">
                  <div className="flex-1 relative">
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Buscar por nombre completo, DNI o usuario..."
                      className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                      onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                    />
                    <MagnifyingGlassIcon className="w-5 h-5 text-gray-400 absolute left-3 top-2.5" />
                  </div>
                  <button
                    onClick={handleSearch}
                    disabled={loading}
                    className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 disabled:opacity-50"
                  >
                    {loading ? 'Buscando...' : 'Buscar'}
                  </button>
                </div>
              </div>

              {/* Resultados de búsqueda */}
              {searchResults.length > 0 && (
                <div className="border rounded-lg">
                  <div className="p-3 bg-gray-50 border-b">
                    <h4 className="font-medium text-gray-900">
                      Usuarios encontrados ({searchResults.length})
                    </h4>
                    <p className="text-sm text-gray-600 mt-1">
                      Selecciona el usuario que deseas eliminar
                    </p>
                  </div>
                  <div className="max-h-60 overflow-y-auto">
                    {searchResults.map((user) => (
                      <div
                        key={user.id}
                        onClick={() => handleSelectUser(user)}
                        className="p-4 border-b last:border-b-0 hover:bg-red-50 cursor-pointer transition-colors"
                      >
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                            <UserIcon className="w-5 h-5 text-red-600" />
                          </div>
                          <div className="flex-1">
                            <p className="font-medium text-gray-900">{user.full_name}</p>
                            <p className="text-sm text-gray-500">@{user.username}</p>
                            {user.dni && (
                              <p className="text-xs text-gray-400">DNI: {user.dni}</p>
                            )}
                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium mt-1 ${getRoleColor(user.rol)}`}>
                              {getRoleLabel(user.rol)}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            // Modal de confirmación
            <div className="text-center space-y-6">
              <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100">
                <ExclamationTriangleIcon className="h-6 w-6 text-red-600" />
              </div>
              
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  ¿Estás seguro de eliminar este usuario?
                </h3>
                <div className="bg-gray-50 rounded-lg p-4 mb-4">
                  <p className="font-medium text-gray-900">{selectedUser?.full_name}</p>
                  <p className="text-sm text-gray-500">@{selectedUser?.username}</p>
                  <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium mt-2 ${getRoleColor(selectedUser?.rol || '')}`}>
                    {getRoleLabel(selectedUser?.rol || '')}
                  </span>
                </div>
                <p className="text-sm text-gray-500">
                  Esta acción no se puede deshacer. Se eliminarán todos los datos asociados a este usuario.
                </p>
              </div>

              <div className="flex justify-center space-x-3">
                <button
                  onClick={() => setShowConfirmation(false)}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-gray-500"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleConfirmDelete}
                  disabled={deleting}
                  className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {deleting ? 'Eliminando...' : 'Eliminar Usuario'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DeleteUserModal;