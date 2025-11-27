import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { XMarkIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';

interface UserRegistrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUserRegistered: () => void;
}

interface Grado {
  id: number;
  nombre: string;
}

interface Seccion {
  id: number;
  nombre: string;
}

interface Materia {
  id: number;
  nombre_materia: string;
}

const UserRegistrationModal: React.FC<UserRegistrationModalProps> = ({
  isOpen,
  onClose,
  onUserRegistered,
}) => {
  const [selectedRole, setSelectedRole] = useState<'estudiante' | 'docente' | 'administrador'>('estudiante');
  const [loading, setLoading] = useState(false);
  const [grados, setGrados] = useState<Grado[]>([]);
  const [secciones, setSecciones] = useState<Seccion[]>([]);
  const [materias, setMaterias] = useState<Materia[]>([]);

  // Formulario para Estudiante
  const [studentForm, setStudentForm] = useState({
    dni: '',
    apellidosNombres: '',
    sexo: 'M',
    fechaNacimiento: '',
    edad: 0,
    gradoId: '',
    seccionId: '',
  });

  // Formulario para Docente
  const [teacherForm, setTeacherForm] = useState({
    apellidosNombres: '',
    materiaId: '',
  });

  // Formulario para Administrador
  const [adminForm, setAdminForm] = useState({
    nombres: '',
    apellidos: '',
    cargo: 'Administrador',
  });

  useEffect(() => {
    if (isOpen) {
      loadGrados();
      loadSecciones();
      loadMaterias();
    }
  }, [isOpen]);

  useEffect(() => {
    if (studentForm.fechaNacimiento) {
      const birthDate = new Date(studentForm.fechaNacimiento);
      const today = new Date();
      const age = today.getFullYear() - birthDate.getFullYear();
      const monthDiff = today.getMonth() - birthDate.getMonth();
      
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        setStudentForm(prev => ({ ...prev, edad: age - 1 }));
      } else {
        setStudentForm(prev => ({ ...prev, edad: age }));
      }
    }
  }, [studentForm.fechaNacimiento]);

  const loadGrados = async () => {
    try {
      const { data, error } = await supabase
        .from('grados')
        .select('id, nombre')
        .order('nombre');

      if (error) {
        console.error('Error loading grados:', error);
        return;
      }

      setGrados(data || []);
    } catch (error) {
      console.error('Error loading grados:', error);
    }
  };

  const loadSecciones = async () => {
    try {
      const { data, error } = await supabase
        .from('secciones')
        .select('id, nombre')
        .order('nombre');

      if (error) {
        console.error('Error loading secciones:', error);
        return;
      }

      setSecciones(data || []);
    } catch (error) {
      console.error('Error loading secciones:', error);
    }
  };

  const loadMaterias = async () => {
    try {
      const { data, error } = await supabase
        .from('materias')
        .select('id, nombre_materia')
        .order('nombre_materia');

      if (error) {
        console.error('Error loading materias:', error);
        return;
      }

      setMaterias(data || []);
    } catch (error) {
      console.error('Error loading materias:', error);
    }
  };

  const extractApellidos = (fullName: string): string => {
    const tokens = fullName.trim().split(' ');
    return tokens.slice(0, 2).join(' ');
  };

  const extractPrimerNombre = (fullName: string): string => {
    const tokens = fullName.trim().split(' ');
    // Los primeros dos tokens son apellidos, el tercero es el primer nombre
    return tokens.length > 2 ? tokens[2] : tokens[0];
  };

  const getRoleId = (role: string): number => {
    switch (role) {
      case 'administrador': return 1;
      case 'docente': return 2;
      case 'estudiante': return 3;
      default: return 3;
    }
  };

  const resetForms = () => {
    setStudentForm({
      dni: '',
      apellidosNombres: '',
      sexo: 'M',
      fechaNacimiento: '',
      edad: 0,
      gradoId: '',
      seccionId: '',
    });
    setTeacherForm({
      apellidosNombres: '',
      materiaId: '',
    });
    setAdminForm({
      nombres: '',
      apellidos: '',
      cargo: 'Administrador',
    });
    setSelectedRole('estudiante');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      let userData: any = {};
      let specificData: any = {};
      let tableName = '';

      if (selectedRole === 'estudiante') {
        if (!studentForm.dni || !studentForm.apellidosNombres || !studentForm.fechaNacimiento || !studentForm.gradoId || !studentForm.seccionId) {
          toast.error('Por favor completa todos los campos requeridos');
          setLoading(false);
          return;
        }

        userData = {
          nombre_usuario: extractApellidos(studentForm.apellidosNombres),
          contraseña: studentForm.dni,
          rol_id: getRoleId('estudiante'),
        };

        specificData = {
          dni: studentForm.dni,
          estudiante: studentForm.apellidosNombres,
          sexo: studentForm.sexo,
          fecha_nacimiento: studentForm.fechaNacimiento,
          edad: studentForm.edad,
          grado_id: parseInt(studentForm.gradoId),
          seccion_id: parseInt(studentForm.seccionId),
        };

        tableName = 'alumnos';
      } else if (selectedRole === 'docente') {
        if (!teacherForm.apellidosNombres || !teacherForm.materiaId) {
          toast.error('Por favor completa todos los campos requeridos');
          setLoading(false);
          return;
        }

        userData = {
          nombre_usuario: extractApellidos(teacherForm.apellidosNombres),
          contraseña: extractPrimerNombre(teacherForm.apellidosNombres),
          rol_id: getRoleId('docente'),
        };

        specificData = {
          docente: teacherForm.apellidosNombres,
          materia_id: parseInt(teacherForm.materiaId),
        };

        tableName = 'docentes';
      } else if (selectedRole === 'administrador') {
        if (!adminForm.nombres || !adminForm.apellidos) {
          toast.error('Por favor completa todos los campos requeridos');
          setLoading(false);
          return;
        }

        userData = {
          nombre_usuario: (adminForm.apellidos.split(' ').slice(0, 2).join(' ')),
          contraseña: 'admin123', // Contraseña por defecto para administradores
          rol_id: getRoleId('administrador'),
        };

        specificData = {
          nombres: adminForm.nombres,
          apellidos: adminForm.apellidos,
          cargo: adminForm.cargo,
        };

        tableName = 'administradores';
      }

      // Crear usuario en tabla usuarios
      const { data: newUser, error: userError } = await supabase
        .from('usuarios')
        .insert(userData)
        .select()
        .single();

      if (userError) {
        console.error('Error creating user:', userError);
        toast.error('Error al crear el usuario: ' + userError.message);
        setLoading(false);
        return;
      }

      // Insertar datos específicos en la tabla correspondiente
      specificData.usuario_id = newUser.id;

      const { error: specificError } = await supabase
        .from(tableName)
        .insert(specificData);

      if (specificError) {
        console.error('Error creating specific data:', specificError);
        // Si falla la inserción específica, eliminar el usuario creado
        await supabase.from('usuarios').delete().eq('id', newUser.id);
        toast.error('Error al crear los datos específicos: ' + specificError.message);
        setLoading(false);
        return;
      }

      toast.success('Usuario registrado correctamente');
      resetForms();
      onUserRegistered();
    } catch (error) {
      console.error('Error in registration:', error);
      toast.error('Error interno del sistema');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b">
          <h3 className="text-lg font-semibold text-gray-900">Registrar Usuario</h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-500"
          >
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Selector de Rol */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Tipo de Usuario
            </label>
            <select
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value as 'estudiante' | 'docente' | 'administrador')}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
            >
              <option value="estudiante">Alumno</option>
              <option value="docente">Docente</option>
              <option value="administrador">Administrador</option>
            </select>
          </div>

          {/* Campos para Estudiante */}
          {selectedRole === 'estudiante' && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  DNI *
                </label>
                <input
                  type="text"
                  value={studentForm.dni}
                  onChange={(e) => setStudentForm(prev => ({ ...prev, dni: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Apellidos y Nombres *
                </label>
                <input
                  type="text"
                  value={studentForm.apellidosNombres}
                  onChange={(e) => setStudentForm(prev => ({ ...prev, apellidosNombres: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  placeholder="Apellido Paterno Apellido Materno Nombres"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Sexo *
                </label>
                <select
                  value={studentForm.sexo}
                  onChange={(e) => setStudentForm(prev => ({ ...prev, sexo: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  required
                >
                  <option value="M">Masculino</option>
                  <option value="F">Femenino</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Fecha de Nacimiento *
                </label>
                <input
                  type="date"
                  value={studentForm.fechaNacimiento}
                  onChange={(e) => setStudentForm(prev => ({ ...prev, fechaNacimiento: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Edad
                </label>
                <input
                  type="number"
                  value={studentForm.edad}
                  readOnly
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Grado *
                </label>
                <select
                  value={studentForm.gradoId}
                  onChange={(e) => setStudentForm(prev => ({ ...prev, gradoId: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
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
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Sección *
                </label>
                <select
                  value={studentForm.seccionId}
                  onChange={(e) => setStudentForm(prev => ({ ...prev, seccionId: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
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
            </>
          )}

          {/* Campos para Docente */}
          {selectedRole === 'docente' && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Apellidos y Nombres *
                </label>
                <input
                  type="text"
                  value={teacherForm.apellidosNombres}
                  onChange={(e) => setTeacherForm(prev => ({ ...prev, apellidosNombres: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  placeholder="Nombres Apellidos"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Materia Encargada *
                </label>
                <select
                  value={teacherForm.materiaId}
                  onChange={(e) => setTeacherForm(prev => ({ ...prev, materiaId: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  required
                >
                  <option value="">Seleccionar materia</option>
                  {materias.map((materia) => (
                    <option key={materia.id} value={materia.id}>
                      {materia.nombre_materia}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {/* Campos para Administrador */}
          {selectedRole === 'administrador' && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nombres *
                </label>
                <input
                  type="text"
                  value={adminForm.nombres}
                  onChange={(e) => setAdminForm(prev => ({ ...prev, nombres: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Apellidos *
                </label>
                <input
                  type="text"
                  value={adminForm.apellidos}
                  onChange={(e) => setAdminForm(prev => ({ ...prev, apellidos: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Cargo
                </label>
                <input
                  type="text"
                  value={adminForm.cargo}
                  onChange={(e) => setAdminForm(prev => ({ ...prev, cargo: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>
            </>
          )}

          {/* Botones */}
          <div className="flex justify-end space-x-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-gray-500"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Registrando...' : 'Registrar Usuario'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default UserRegistrationModal;