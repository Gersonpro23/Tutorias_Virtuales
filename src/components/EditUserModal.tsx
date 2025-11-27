import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { XMarkIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';

interface EditUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUserUpdated: () => void;
}

interface SearchResult {
  id: string;
  usuario_id: string;
  full_name: string;
  username: string;
  // CAMBIO: 'alumno'
  rol: 'alumno' | 'docente';
  dni?: string;
  // Campos específicos de alumno
  estudiante?: string;
  sexo?: string;
  fecha_nacimiento?: string;
  edad?: number;
  grado_id?: number;
  seccion_id?: number;
  // Campos específicos de docente
  docente?: string;
  materia_id?: number;
}

const EditUserModal: React.FC<EditUserModalProps> = ({
  isOpen,
  onClose,
  onUserUpdated,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [selectedUser, setSelectedUser] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editForm, setEditForm] = useState({
    full_name: '',
    username: '',
    dni: '',
    sexo: 'M',
    fecha_nacimiento: '',
    edad: 0,
    grado_id: '',
    seccion_id: '',
    materia_id: '',
  });

  const resetModal = () => {
    setSearchTerm('');
    setSearchResults([]);
    setSelectedUser(null);
    setEditForm({
      full_name: '',
      username: '',
      dni: '',
      sexo: 'M',
      fecha_nacimiento: '',
      edad: 0,
      grado_id: '',
      seccion_id: '',
      materia_id: '',
    });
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
            estudiante: alumno.estudiante,
            sexo: alumno.sexo,
            fecha_nacimiento: alumno.fecha_nacimiento,
            edad: alumno.edad,
            grado_id: alumno.grado_id,
            seccion_id: alumno.seccion_id,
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
            docente: docente.docente,
            materia_id: docente.materia_id,
          });
        });
      }

      setSearchResults(results);

      if (results.length === 0) {
        toast.error('Usuario no encontrado');
      }
    } catch (error) {
      console.error('Error searching users:', error);
      toast.error('Usuario no encontrado');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectUser = (user: SearchResult) => {
    setSelectedUser(user);
    setEditForm({
      full_name: user.full_name,
      username: user.username,
      dni: user.dni || '',
      sexo: user.sexo || 'M',
      fecha_nacimiento: user.fecha_nacimiento || '',
      edad: user.edad || 0,
      grado_id: user.grado_id?.toString() || '',
      seccion_id: user.seccion_id?.toString() || '',
      materia_id: user.materia_id?.toString() || '',
    });
  };

  const handleSave = async () => {
    if (!selectedUser) return;

    setSaving(true);
    try {
      // Actualizar tabla usuarios
      const { error: userError } = await supabase
        .from('usuarios')
        .update({ nombre_usuario: editForm.username })
        .eq('id', selectedUser.usuario_id);

      if (userError) {
        throw userError;
      }

      // Actualizar tabla específica según el rol
      // CAMBIO: 'alumno'
      if (selectedUser.rol === 'alumno') {
        const { error: studentError } = await supabase
          .from('alumnos')
          .update({
            estudiante: editForm.full_name,
            dni: editForm.dni,
            sexo: editForm.sexo,
            fecha_nacimiento: editForm.fecha_nacimiento,
            edad: parseInt(editForm.edad.toString()) || 0,
            grado_id: editForm.grado_id ? parseInt(editForm.grado_id) : null,
            seccion_id: editForm.seccion_id ? parseInt(editForm.seccion_id) : null,
          })
          .eq('usuario_id', selectedUser.usuario_id);

        if (studentError) {
          throw studentError;
        }
      } else if (selectedUser.rol === 'docente') {
        const { error: teacherError } = await supabase
          .from('docentes')
          .update({
            docente: editForm.full_name,
            materia_id: editForm.materia_id ? parseInt(editForm.materia_id) : null,
          })
          .eq('usuario_id', selectedUser.usuario_id);

        if (teacherError) {
          throw teacherError;
        }
      }

      toast.success('Usuario actualizado correctamente');
      onUserUpdated();
      onClose();
      resetModal();
    } catch (error: any) {
      console.error('Error updating user:', error);
      toast.error('Error al actualizar usuario: ' + error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleClose = () => {
    onClose();
    resetModal();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b">
          <h3 className="text-lg font-semibold text-gray-900">Editar Usuario</h3>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-gray-500"
          >
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6">
          {!selectedUser ? (
            // Búsqueda de usuario
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Buscar Usuario
                </label>
                <div className="flex space-x-2">
                  <div className="flex-1 relative">
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Buscar por nombre completo o DNI..."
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
                      Resultados de búsqueda ({searchResults.length})
                    </h4>
                  </div>
                  <div className="max-h-60 overflow-y-auto">
                    {searchResults.map((user) => (
                      <div
                        key={user.id}
                        onClick={() => handleSelectUser(user)}
                        className="p-4 border-b last:border-b-0 hover:bg-gray-50 cursor-pointer"
                      >
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                             <span className="text-red-600 font-bold">{user.full_name.charAt(0)}</span>
                          </div>
                          <div className="flex-1">
                            <p className="font-medium text-gray-900">{user.full_name}</p>
                            <p className="text-sm text-gray-500">@{user.username}</p>
                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                              // CAMBIO: 'alumno'
                              user.rol === 'alumno' ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800'
                            }`}>
                              {user.rol === 'alumno' ? 'Alumno' : 'Docente'}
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
            // Formulario de edición
            <div className="space-y-4">
              <div className="bg-gray-50 p-4 rounded-lg">
                <h4 className="font-medium text-gray-900 mb-2">Editando Usuario:</h4>
                <p className="text-sm text-gray-600">
                  {/* CAMBIO: 'alumno' */}
                  {selectedUser.full_name} (@{selectedUser.username}) - {selectedUser.rol === 'alumno' ? 'Alumno' : 'Docente'}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Nombre Completo *
                  </label>
                  <input
                    type="text"
                    value={editForm.full_name}
                    onChange={(e) => setEditForm(prev => ({ ...prev, full_name: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Usuario *
                  </label>
                  <input
                    type="text"
                    value={editForm.username}
                    onChange={(e) => setEditForm(prev => ({ ...prev, username: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                    required
                  />
                </div>

                {/* CAMBIO: 'alumno' */}
                {selectedUser.rol === 'alumno' && (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        DNI
                      </label>
                      <input
                        type="text"
                        value={editForm.dni}
                        onChange={(e) => setEditForm(prev => ({ ...prev, dni: e.target.value }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Sexo
                      </label>
                      <select
                        value={editForm.sexo}
                        onChange={(e) => setEditForm(prev => ({ ...prev, sexo: e.target.value }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                      >
                        <option value="M">Masculino</option>
                        <option value="F">Femenino</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Fecha de Nacimiento
                      </label>
                      <input
                        type="date"
                        value={editForm.fecha_nacimiento}
                        onChange={(e) => setEditForm(prev => ({ ...prev, fecha_nacimiento: e.target.value }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Edad
                      </label>
                      <input
                        type="number"
                        value={editForm.edad}
                        onChange={(e) => setEditForm(prev => ({ ...prev, edad: parseInt(e.target.value) || 0 }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="flex justify-between pt-4">
                <button
                  onClick={() => setSelectedUser(null)}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-gray-500"
                >
                  ← Volver a Búsqueda
                </button>
                <div className="space-x-3">
                  <button
                    onClick={handleClose}
                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-gray-500"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={handleSave}
                    disabled={saving || !editForm.full_name || !editForm.username}
                    className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {saving ? 'Guardando...' : 'Guardar Cambios'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default EditUserModal;