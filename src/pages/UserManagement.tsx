import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { formatDateTimePeru } from '../lib/dateUtils';
import UserRegistrationModal from '../components/UserRegistrationModal';
import EditUserModal from '../components/EditUserModal';
import DeleteUserModal from '../components/DeleteUserModal';
import {
  MagnifyingGlassIcon,
  UserPlusIcon,
  PencilIcon,
  TrashIcon,
  EllipsisVerticalIcon,
  ClockIcon,
  UserIcon,
} from '@heroicons/react/24/outline';
import { Menu, Transition } from '@headlessui/react';
import { Fragment } from 'react';
import toast from 'react-hot-toast';

interface User {
  id: string;
  nombre_usuario: string;
  rol: number;
  fecha_registro: string;
  rol_nombre?: string;
  full_name?: string;
  dni?: string;
  email?: string;
}

const UserManagement: React.FC = () => {
  const { profile } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [recentUsers, setRecentUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filteredUsers, setFilteredUsers] = useState<User[]>([]);
  const [showRegistrationModal, setShowRegistrationModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  useEffect(() => {
    if (profile?.rol === 'administrador') {
      loadUsers();
      loadRecentUsers();
    }
  }, [profile]);

  useEffect(() => {
    filterUsers();
  }, [searchTerm, users]);

  const loadUsers = async () => {
    try {
      // Cargar usuarios con información de roles
      const { data: usersData, error: usersError } = await supabase
        .from('usuarios')
        .select(`
          *,
          roles(nombre)
        `)
        .order('fecha_registro', { ascending: false });

      if (usersError) {
        console.error('Error loading users:', usersError);
        toast.error('Error al cargar usuarios');
        return;
      }

      // Enriquecer con información específica de cada rol
      const enrichedUsers = await Promise.all(
        (usersData || []).map(async (user) => {
          let additionalInfo = {};
          
          if (user.rol === 1) { // Administrador
            const { data: adminData } = await supabase
              .from('administradores')
              .select('nombres, apellidos')
              .eq('usuario_id', user.id)
              .limit(1);
            
            if (adminData && adminData.length > 0) {
              additionalInfo = {
                full_name: `${adminData[0].nombres} ${adminData[0].apellidos}`,
              };
            }
          } else if (user.rol === 2) { // Docente
            const { data: docenteData } = await supabase
              .from('docentes')
              .select('nombres, apellidos')
              .eq('usuario_id', user.id)
              .limit(1);
            
            if (docenteData && docenteData.length > 0) {
              additionalInfo = {
                full_name: `${docenteData[0].nombres} ${docenteData[0].apellidos}`,
              };
            }
          } else if (user.rol === 3) { // Estudiante
            const { data: estudianteData } = await supabase
              .from('alumnos')
              .select('estudiante, dni')
              .eq('usuario_id', user.id)
              .limit(1);
            
            if (estudianteData && estudianteData.length > 0) {
              additionalInfo = {
                full_name: estudianteData[0].estudiante,
                dni: estudianteData[0].dni,
              };
            }
          }

          return {
            ...user,
            rol_nombre: user.roles?.nombre || 'Sin rol',
            ...additionalInfo,
          };
        })
      );

      setUsers(enrichedUsers);
    } catch (error) {
      console.error('Error loading users:', error);
      toast.error('Error al cargar usuarios');
    } finally {
      setLoading(false);
    }
  };

  const loadRecentUsers = async () => {
    try {
      // Cargar usuarios registrados en los últimos 7 días
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const { data: recentData, error } = await supabase
        .from('usuarios')
        .select(`
          *,
          roles(nombre)
        `)
        .gte('fecha_registro', sevenDaysAgo.toISOString())
        .order('fecha_registro', { ascending: false })
        .limit(5);

      if (error) {
        console.error('Error loading recent users:', error);
        return;
      }

      // Enriquecer con información específica
      const enrichedRecentUsers = await Promise.all(
        (recentData || []).map(async (user) => {
          let additionalInfo = {};
          
          if (user.rol === 1) { // Administrador
            const { data: adminData } = await supabase
              .from('administradores')
              .select('nombres, apellidos')
              .eq('usuario_id', user.id)
              .limit(1);
            
            if (adminData && adminData.length > 0) {
              additionalInfo = {
                full_name: `${adminData[0].nombres} ${adminData[0].apellidos}`,
              };
            }
          } else if (user.rol === 2) { // Docente
            const { data: docenteData } = await supabase
              .from('docentes')
              .select('nombres, apellidos')
              .eq('usuario_id', user.id)
              .limit(1);
            
            if (docenteData && docenteData.length > 0) {
              additionalInfo = {
                full_name: `${docenteData[0].nombres} ${docenteData[0].apellidos}`,
              };
            }
          } else if (user.rol === 3) { // Estudiante
            const { data: estudianteData } = await supabase
              .from('alumnos')
              .select('estudiante, dni')
              .eq('usuario_id', user.id)
              .limit(1);
            
            if (estudianteData && estudianteData.length > 0) {
              additionalInfo = {
                full_name: estudianteData[0].estudiante,
                dni: estudianteData[0].dni,
              };
            }
          }

          return {
            ...user,
            rol_nombre: user.roles?.nombre || 'Sin rol',
            ...additionalInfo,
          };
        })
      );

      setRecentUsers(enrichedRecentUsers);
    } catch (error) {
      console.error('Error loading recent users:', error);
    }
  };

  const filterUsers = () => {
    if (!searchTerm.trim()) {
      setFilteredUsers(users);
      return;
    }

    const filtered = users.filter(user => 
      user.nombre_usuario.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (user.full_name && user.full_name.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (user.dni && user.dni.includes(searchTerm)) ||
      (user.rol_nombre && user.rol_nombre.toLowerCase().includes(searchTerm.toLowerCase()))
    );

    setFilteredUsers(filtered);
  };

  const handleModifyUser = (userId: string) => {
    toast.success(`Modificar usuario: ${userId}`);
    // Aquí implementarás la lógica de modificación
  };

  const handleDeleteUser = (userId: string) => {
    toast.success(`Eliminar usuario: ${userId}`);
    // Aquí implementarás la lógica de eliminación
  };

  const handleRegisterUser = () => {
    setShowRegistrationModal(true);
  };

  const handleEditUser = () => {
    setShowEditModal(true);
  };

  const handleDeleteUserModal = () => {
    setShowDeleteModal(true);
  };

  const handleUserRegistered = () => {
    setShowRegistrationModal(false);
    loadUsers(); // Refrescar la lista de usuarios
    loadRecentUsers(); // Refrescar usuarios recientes
  };

  const handleUserUpdated = () => {
    setShowEditModal(false);
    loadUsers(); // Refrescar la lista de usuarios
    loadRecentUsers(); // Refrescar usuarios recientes
  };

  const handleUserDeleted = () => {
    setShowDeleteModal(false);
    loadUsers(); // Refrescar la lista de usuarios
    loadRecentUsers(); // Refrescar usuarios recientes
  };

  const formatDate = (dateString: string) => {
    return formatDateTimePeru(dateString);
  };

  const getRoleColor = (rol: number) => {
    switch (rol) {
      case 1: return 'bg-purple-100 text-purple-800';
      case 2: return 'bg-blue-100 text-blue-800';
      case 3: return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  if (profile?.rol !== 'administrador') {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">
            Acceso Denegado
          </h2>
          <p className="text-gray-600">
            No tienes permisos para acceder a esta sección.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header con buscador y botón de administrar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <MagnifyingGlassIcon className="h-5 w-5 text-gray-400" />
          </div>
          <input
            type="text"
            placeholder="Buscar por DNI, nombre o usuario..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent"
          />
        </div>

        <Menu as="div" className="relative inline-block text-left">
          <div>
            <Menu.Button className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-lg text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500">
              <UserPlusIcon className="w-5 h-5 mr-2" />
              Administrar Usuarios
              <EllipsisVerticalIcon className="w-4 h-4 ml-2" />
            </Menu.Button>
          </div>

          <Transition
            as={Fragment}
            enter="transition ease-out duration-100"
            enterFrom="transform opacity-0 scale-95"
            enterTo="transform opacity-100 scale-100"
            leave="transition ease-in duration-75"
            leaveFrom="transform opacity-100 scale-100"
            leaveTo="transform opacity-0 scale-95"
          >
            <Menu.Items className="absolute right-0 z-10 mt-2 w-56 origin-top-right rounded-md bg-white shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none">
              <div className="py-1">
                <Menu.Item>
                  {({ active }) => (
                    <button
                      onClick={handleRegisterUser}
                      className={`${
                        active ? 'bg-gray-100 text-gray-900' : 'text-gray-700'
                      } group flex items-center w-full px-4 py-2 text-sm`}
                    >
                      <UserPlusIcon className="w-4 h-4 mr-3 text-gray-400 group-hover:text-gray-500" />
                      Registrar Usuario
                    </button>
                  )}
                </Menu.Item>
                <Menu.Item>
                  {({ active }) => (
                    <button
                      onClick={handleEditUser}
                      className={`${
                        active ? 'bg-gray-100 text-gray-900' : 'text-gray-700'
                      } group flex items-center w-full px-4 py-2 text-sm`}
                    >
                      <PencilIcon className="w-4 h-4 mr-3 text-gray-400 group-hover:text-gray-500" />
                      Editar Usuario
                    </button>
                  )}
                </Menu.Item>
                <Menu.Item>
                  {({ active }) => (
                    <button
                      onClick={handleDeleteUserModal}
                      className={`${
                        active ? 'bg-gray-100 text-gray-900' : 'text-gray-700'
                      } group flex items-center w-full px-4 py-2 text-sm`}
                    >
                      <TrashIcon className="w-4 h-4 mr-3 text-gray-400 group-hover:text-gray-500" />
                      Eliminar Usuario
                    </button>
                  )}
                </Menu.Item>
              </div>
            </Menu.Items>
          </Transition>
        </Menu>
      </div>

      {/* Usuarios recientes */}
      <div className="bg-white rounded-lg shadow-sm border">
        <div className="p-6 border-b">
          <div className="flex items-center">
            <ClockIcon className="w-5 h-5 text-gray-400 mr-2" />
            <h3 className="text-lg font-semibold text-gray-900">
              Usuarios Recientes (Últimos 7 días)
            </h3>
          </div>
        </div>
        <div className="p-6">
          {recentUsers.length === 0 ? (
            <p className="text-gray-500 text-center py-4">
              No hay usuarios registrados recientemente
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {recentUsers.map((user) => (
                <div key={user.id} className="bg-gray-50 rounded-lg p-4 border">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                      <UserIcon className="w-5 h-5 text-red-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {user.full_name || user.nombre_usuario}
                      </p>
                      <p className="text-xs text-gray-500">
                        @{user.nombre_usuario}
                      </p>
                      <div className="flex items-center mt-1">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${getRoleColor(user.rol)}`}>
                          {user.rol_nombre}
                        </span>
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-gray-400 mt-2">
                    Registrado: {formatDate(user.fecha_registro)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Lista de todos los usuarios */}
      <div className="bg-white rounded-lg shadow-sm border">
        <div className="p-6 border-b">
          <h3 className="text-lg font-semibold text-gray-900">
            Todos los Usuarios ({filteredUsers.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Usuario
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Rol
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredUsers.map((user) => (
                <tr key={user.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center">
                        <UserIcon className="w-4 h-4 text-gray-500" />
                      </div>
                      <div className="ml-3">
                        <div className="text-sm font-medium text-gray-900">
                          {user.full_name || user.nombre_usuario}
                        </div>
                        <div className="text-sm text-gray-500">
                          @{user.nombre_usuario}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getRoleColor(user.rol)}`}>
                      {user.rol_nombre}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          
          {filteredUsers.length === 0 && (
            <div className="text-center py-8">
              <UserIcon className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">
                {searchTerm ? 'No se encontraron usuarios con ese criterio de búsqueda' : 'No hay usuarios registrados'}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Modal de registro */}
      {showRegistrationModal && (
        <UserRegistrationModal
          isOpen={showRegistrationModal}
          onClose={() => setShowRegistrationModal(false)}
          onUserRegistered={handleUserRegistered}
        />
      )}

      {/* Modal de eliminación */}
      {showDeleteModal && (
        <DeleteUserModal
          isOpen={showDeleteModal}
          onClose={() => setShowDeleteModal(false)}
          onUserDeleted={handleUserDeleted}
        />
      )}
      {/* Modal de edición */}
      {showEditModal && (
        <EditUserModal
          isOpen={showEditModal}
          onClose={() => setShowEditModal(false)}
          onUserUpdated={handleUserUpdated}
        />
      )}
    </div>
  );
};

export default UserManagement;