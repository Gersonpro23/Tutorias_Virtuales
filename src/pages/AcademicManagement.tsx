import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';
import {
  BookOpenIcon,
  AcademicCapIcon,
  UsersIcon,
  PlusIcon,
  PencilIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
} from '@heroicons/react/24/outline';

interface Subject {
  id: number;
  nombre_materia: string;
}

interface Grade {
  id: number;
  nombre: string;
}

interface Section {
  id: number;
  nombre: string;
}

interface Student {
  usuario_id: string;
  estudiante: string;
  dni: string;
  grado_id: number;
  seccion_id: number;
}

interface Enrollment {
  id: number;
  alumno_id: string;
  materia_id: number;
  docente_id: string | null;
  estudiante?: string;
  materia?: string;
  docente?: string;
}

const AcademicManagement: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'subjects' | 'grades' | 'enrollment'>('subjects');
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(false);

  const [subjectForm, setSubjectForm] = useState({ id: 0, nombre_materia: '' });
  const [gradeForm, setGradeForm] = useState({ id: 0, nombre: '' });
  const [sectionForm, setSectionForm] = useState({ id: 0, nombre: '' });
  const [enrollmentForm, setEnrollmentForm] = useState({
    alumno_id: '',
    materia_id: 0,
    docente_id: '',
  });

  const [enrollmentFilters, setEnrollmentFilters] = useState({
    searchTerm: '',
    grado_id: 0,
    seccion_id: 0,
  });

  const [filteredStudents, setFilteredStudents] = useState<Student[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    filterStudents();
  }, [enrollmentFilters, students]);

  const filterStudents = () => {
    let filtered = [...students];

    if (enrollmentFilters.grado_id > 0) {
      filtered = filtered.filter(s => s.grado_id === enrollmentFilters.grado_id);
    }

    if (enrollmentFilters.seccion_id > 0) {
      filtered = filtered.filter(s => s.seccion_id === enrollmentFilters.seccion_id);
    }

    if (enrollmentFilters.searchTerm.trim()) {
      const searchLower = enrollmentFilters.searchTerm.toLowerCase();
      filtered = filtered.filter(s =>
        s.estudiante.toLowerCase().includes(searchLower) ||
        s.dni.toLowerCase().includes(searchLower)
      );
    }

    setFilteredStudents(filtered);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      await Promise.all([
        loadSubjects(),
        loadGrades(),
        loadSections(),
        loadStudents(),
        loadEnrollments(),
      ]);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadSubjects = async () => {
    const { data, error } = await supabase
      .from('materias')
      .select('*')
      .order('nombre_materia');
    if (!error && data) setSubjects(data);
  };

  const loadGrades = async () => {
    const { data, error } = await supabase
      .from('grados')
      .select('*')
      .order('nombre');
    if (!error && data) setGrades(data);
  };

  const loadSections = async () => {
    const { data, error } = await supabase
      .from('secciones')
      .select('*')
      .order('nombre');
    if (!error && data) setSections(data);
  };

  const loadStudents = async () => {
    const { data, error } = await supabase
      .from('alumnos')
      .select('usuario_id, estudiante, dni, grado_id, seccion_id')
      .order('estudiante');
    if (!error && data) setStudents(data);
  };

  const loadEnrollments = async () => {
    const { data, error } = await supabase
      .from('alumnos_materias')
      .select(`
        *,
        alumnos(estudiante),
        materias(nombre_materia),
        docentes(docente)
      `);

    if (!error && data) {
      const formatted = data.map((item: any) => ({
        id: item.id,
        alumno_id: item.alumno_id,
        materia_id: item.materia_id,
        docente_id: item.docente_id,
        estudiante: item.alumnos?.estudiante,
        materia: item.materias?.nombre_materia,
        docente: item.docentes?.docente,
      }));
      setEnrollments(formatted);
    }
  };

  const handleSaveSubject = async () => {
    if (!subjectForm.nombre_materia.trim()) {
      toast.error('El nombre de la materia es requerido');
      return;
    }

    try {
      if (subjectForm.id) {
        const { error } = await supabase
          .from('materias')
          .update({ nombre_materia: subjectForm.nombre_materia })
          .eq('id', subjectForm.id);
        if (error) throw error;
        toast.success('Materia actualizada');
      } else {
        const { error } = await supabase
          .from('materias')
          .insert([{ nombre_materia: subjectForm.nombre_materia }]);
        if (error) throw error;
        toast.success('Materia creada');
      }
      setSubjectForm({ id: 0, nombre_materia: '' });
      loadSubjects();
    } catch (error: any) {
      toast.error('Error: ' + error.message);
    }
  };

  const handleDeleteSubject = async (id: number) => {
    if (!confirm('¿Estás seguro de eliminar esta materia?')) return;

    try {
      const { error } = await supabase.from('materias').delete().eq('id', id);
      if (error) throw error;
      toast.success('Materia eliminada');
      loadSubjects();
    } catch (error: any) {
      toast.error('Error: ' + error.message);
    }
  };

  const handleSaveGrade = async () => {
    if (!gradeForm.nombre.trim()) {
      toast.error('El nombre del grado es requerido');
      return;
    }

    try {
      if (gradeForm.id) {
        const { error } = await supabase
          .from('grados')
          .update({ nombre: gradeForm.nombre })
          .eq('id', gradeForm.id);
        if (error) throw error;
        toast.success('Grado actualizado');
      } else {
        const { error } = await supabase
          .from('grados')
          .insert([{ nombre: gradeForm.nombre }]);
        if (error) throw error;
        toast.success('Grado creado');
      }
      setGradeForm({ id: 0, nombre: '' });
      loadGrades();
    } catch (error: any) {
      toast.error('Error: ' + error.message);
    }
  };

  const handleDeleteGrade = async (id: number) => {
    if (!confirm('¿Estás seguro de eliminar este grado?')) return;

    try {
      const { error } = await supabase.from('grados').delete().eq('id', id);
      if (error) throw error;
      toast.success('Grado eliminado');
      loadGrades();
    } catch (error: any) {
      toast.error('Error: ' + error.message);
    }
  };

  const handleSaveSection = async () => {
    if (!sectionForm.nombre.trim()) {
      toast.error('El nombre de la sección es requerido');
      return;
    }

    try {
      if (sectionForm.id) {
        const { error } = await supabase
          .from('secciones')
          .update({ nombre: sectionForm.nombre })
          .eq('id', sectionForm.id);
        if (error) throw error;
        toast.success('Sección actualizada');
      } else {
        const { error } = await supabase
          .from('secciones')
          .insert([{ nombre: sectionForm.nombre }]);
        if (error) throw error;
        toast.success('Sección creada');
      }
      setSectionForm({ id: 0, nombre: '' });
      loadSections();
    } catch (error: any) {
      toast.error('Error: ' + error.message);
    }
  };

  const handleDeleteSection = async (id: number) => {
    if (!confirm('¿Estás seguro de eliminar esta sección?')) return;

    try {
      const { error } = await supabase.from('secciones').delete().eq('id', id);
      if (error) throw error;
      toast.success('Sección eliminada');
      loadSections();
    } catch (error: any) {
      toast.error('Error: ' + error.message);
    }
  };

  const handleSaveEnrollment = async () => {
    if (!enrollmentForm.alumno_id || !enrollmentForm.materia_id) {
      toast.error('Selecciona un alumno y una materia');
      return;
    }

    try {
      const { error } = await supabase
        .from('alumnos_materias')
        .insert([{
          alumno_id: enrollmentForm.alumno_id,
          materia_id: enrollmentForm.materia_id,
          docente_id: enrollmentForm.docente_id || null,
        }]);
      if (error) throw error;
      toast.success('Alumno inscrito en la materia');
      setEnrollmentForm({ alumno_id: '', materia_id: 0, docente_id: '' });
      loadEnrollments();
    } catch (error: any) {
      toast.error('Error: ' + error.message);
    }
  };

  const handleDeleteEnrollment = async (id: number) => {
    if (!confirm('¿Estás seguro de eliminar esta inscripción?')) return;

    try {
      const { error } = await supabase.from('alumnos_materias').delete().eq('id', id);
      if (error) throw error;
      toast.success('Inscripción eliminada');
      loadEnrollments();
    } catch (error: any) {
      toast.error('Error: ' + error.message);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Gestión Académica</h1>
          <p className="text-gray-600 mt-2">Administra materias, grados, secciones e inscripciones</p>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 mb-6">
          <div className="flex border-b">
            <button
              onClick={() => setActiveTab('subjects')}
              className={`flex items-center px-6 py-4 font-medium transition-colors ${
                activeTab === 'subjects'
                  ? 'text-red-600 border-b-2 border-red-600'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <BookOpenIcon className="w-5 h-5 mr-2" />
              Materias
            </button>
            <button
              onClick={() => setActiveTab('grades')}
              className={`flex items-center px-6 py-4 font-medium transition-colors ${
                activeTab === 'grades'
                  ? 'text-red-600 border-b-2 border-red-600'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <AcademicCapIcon className="w-5 h-5 mr-2" />
              Grados y Secciones
            </button>
            <button
              onClick={() => setActiveTab('enrollment')}
              className={`flex items-center px-6 py-4 font-medium transition-colors ${
                activeTab === 'enrollment'
                  ? 'text-red-600 border-b-2 border-red-600'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <UsersIcon className="w-5 h-5 mr-2" />
              Inscripciones
            </button>
          </div>
        </div>

        {activeTab === 'subjects' && (
          <div className="space-y-6">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">
                {subjectForm.id ? 'Editar Materia' : 'Nueva Materia'}
              </h2>
              <div className="flex gap-4">
                <input
                  type="text"
                  placeholder="Nombre de la materia"
                  value={subjectForm.nombre_materia}
                  onChange={(e) => setSubjectForm({ ...subjectForm, nombre_materia: e.target.value })}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                />
                <button
                  onClick={handleSaveSubject}
                  className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                >
                  {subjectForm.id ? 'Actualizar' : 'Crear'}
                </button>
                {subjectForm.id > 0 && (
                  <button
                    onClick={() => setSubjectForm({ id: 0, nombre_materia: '' })}
                    className="px-6 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    Cancelar
                  </button>
                )}
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-gray-200">
              <div className="p-6 border-b">
                <h2 className="text-xl font-semibold text-gray-900">Materias Registradas</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">ID</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Nombre</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {subjects.map((subject) => (
                      <tr key={subject.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 text-sm text-gray-900">{subject.id}</td>
                        <td className="px-6 py-4 text-sm text-gray-900">{subject.nombre_materia}</td>
                        <td className="px-6 py-4 text-sm text-right">
                          <button
                            onClick={() => setSubjectForm(subject)}
                            className="text-blue-600 hover:text-blue-800 mr-3"
                          >
                            <PencilIcon className="w-5 h-5 inline" />
                          </button>
                          <button
                            onClick={() => handleDeleteSubject(subject.id)}
                            className="text-red-600 hover:text-red-800"
                          >
                            <TrashIcon className="w-5 h-5 inline" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'grades' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-6">
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-4">
                  {gradeForm.id ? 'Editar Grado' : 'Nuevo Grado'}
                </h2>
                <div className="flex gap-4">
                  <input
                    type="text"
                    placeholder="Nombre del grado"
                    value={gradeForm.nombre}
                    onChange={(e) => setGradeForm({ ...gradeForm, nombre: e.target.value })}
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                  <button
                    onClick={handleSaveGrade}
                    className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                  >
                    {gradeForm.id ? 'Actualizar' : 'Crear'}
                  </button>
                </div>
                {gradeForm.id > 0 && (
                  <button
                    onClick={() => setGradeForm({ id: 0, nombre: '' })}
                    className="mt-2 px-6 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    Cancelar
                  </button>
                )}
              </div>

              <div className="bg-white rounded-lg shadow-sm border border-gray-200">
                <div className="p-6 border-b">
                  <h2 className="text-xl font-semibold text-gray-900">Grados</h2>
                </div>
                <div className="divide-y divide-gray-200">
                  {grades.map((grade) => (
                    <div key={grade.id} className="px-6 py-4 flex items-center justify-between hover:bg-gray-50">
                      <span className="text-sm text-gray-900">{grade.nombre}</span>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setGradeForm(grade)}
                          className="text-blue-600 hover:text-blue-800"
                        >
                          <PencilIcon className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => handleDeleteGrade(grade.id)}
                          className="text-red-600 hover:text-red-800"
                        >
                          <TrashIcon className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-4">
                  {sectionForm.id ? 'Editar Sección' : 'Nueva Sección'}
                </h2>
                <div className="flex gap-4">
                  <input
                    type="text"
                    placeholder="Nombre de la sección"
                    value={sectionForm.nombre}
                    onChange={(e) => setSectionForm({ ...sectionForm, nombre: e.target.value })}
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                  <button
                    onClick={handleSaveSection}
                    className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                  >
                    {sectionForm.id ? 'Actualizar' : 'Crear'}
                  </button>
                </div>
                {sectionForm.id > 0 && (
                  <button
                    onClick={() => setSectionForm({ id: 0, nombre: '' })}
                    className="mt-2 px-6 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    Cancelar
                  </button>
                )}
              </div>

              <div className="bg-white rounded-lg shadow-sm border border-gray-200">
                <div className="p-6 border-b">
                  <h2 className="text-xl font-semibold text-gray-900">Secciones</h2>
                </div>
                <div className="divide-y divide-gray-200">
                  {sections.map((section) => (
                    <div key={section.id} className="px-6 py-4 flex items-center justify-between hover:bg-gray-50">
                      <span className="text-sm text-gray-900">{section.nombre}</span>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setSectionForm(section)}
                          className="text-blue-600 hover:text-blue-800"
                        >
                          <PencilIcon className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => handleDeleteSection(section.id)}
                          className="text-red-600 hover:text-red-800"
                        >
                          <TrashIcon className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'enrollment' && (
          <div className="space-y-6">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">
                <FunnelIcon className="w-6 h-6 inline mr-2" />
                Buscar y Filtrar Alumnos
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                <div className="relative">
                  <MagnifyingGlassIcon className="w-5 h-5 text-gray-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    placeholder="Buscar por nombre o DNI..."
                    value={enrollmentFilters.searchTerm}
                    onChange={(e) => setEnrollmentFilters({ ...enrollmentFilters, searchTerm: e.target.value })}
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                </div>

                <select
                  value={enrollmentFilters.grado_id}
                  onChange={(e) => setEnrollmentFilters({ ...enrollmentFilters, grado_id: parseInt(e.target.value) })}
                  className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                >
                  <option value="0">Todos los grados</option>
                  {grades.map((grade) => (
                    <option key={grade.id} value={grade.id}>
                      {grade.nombre}
                    </option>
                  ))}
                </select>

                <select
                  value={enrollmentFilters.seccion_id}
                  onChange={(e) => setEnrollmentFilters({ ...enrollmentFilters, seccion_id: parseInt(e.target.value) })}
                  className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                >
                  <option value="0">Todas las secciones</option>
                  {sections.map((section) => (
                    <option key={section.id} value={section.id}>
                      {section.nombre}
                    </option>
                  ))}
                </select>

                <button
                  onClick={() => setEnrollmentFilters({ searchTerm: '', grado_id: 0, seccion_id: 0 })}
                  className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  Limpiar Filtros
                </button>
              </div>

              {filteredStudents.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-sm font-medium text-gray-700 mb-3">
                    Alumnos encontrados: {filteredStudents.length}
                  </h3>
                  <div className="max-h-64 overflow-y-auto border border-gray-200 rounded-lg">
                    <table className="w-full">
                      <thead className="bg-gray-50 sticky top-0">
                        <tr>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Nombre</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">DNI</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Grado</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Sección</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {filteredStudents.map((student) => (
                          <tr
                            key={student.usuario_id}
                            className={`hover:bg-gray-50 cursor-pointer ${
                              enrollmentForm.alumno_id === student.usuario_id ? 'bg-red-50' : ''
                            }`}
                            onClick={() => setEnrollmentForm({ ...enrollmentForm, alumno_id: student.usuario_id })}
                          >
                            <td className="px-4 py-3 text-sm text-gray-900">{student.estudiante}</td>
                            <td className="px-4 py-3 text-sm text-gray-600">{student.dni}</td>
                            <td className="px-4 py-3 text-sm text-gray-600">
                              {grades.find(g => g.id === student.grado_id)?.nombre}
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-600">
                              {sections.find(s => s.id === student.seccion_id)?.nombre}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="border-t pt-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Inscribir Alumno a Materia</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Alumno Seleccionado
                    </label>
                    <input
                      type="text"
                      value={
                        enrollmentForm.alumno_id
                          ? students.find(s => s.usuario_id === enrollmentForm.alumno_id)?.estudiante || 'Seleccionar alumno'
                          : 'Seleccionar alumno de la lista'
                      }
                      readOnly
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-gray-50 text-gray-900"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Materia
                    </label>
                    <select
                      value={enrollmentForm.materia_id}
                      onChange={(e) => setEnrollmentForm({ ...enrollmentForm, materia_id: parseInt(e.target.value) })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                    >
                      <option value="0">Seleccionar materia</option>
                      {subjects.map((subject) => (
                        <option key={subject.id} value={subject.id}>
                          {subject.nombre_materia}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-end">
                    <button
                      onClick={handleSaveEnrollment}
                      disabled={!enrollmentForm.alumno_id || !enrollmentForm.materia_id}
                      className="w-full px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
                    >
                      <PlusIcon className="w-5 h-5 inline mr-2" />
                      Inscribir
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-gray-200">
              <div className="p-6 border-b">
                <h2 className="text-xl font-semibold text-gray-900">Inscripciones Registradas</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Alumno</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Materia</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Docente</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {enrollments.map((enrollment) => (
                      <tr key={enrollment.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 text-sm text-gray-900">{enrollment.estudiante || 'N/A'}</td>
                        <td className="px-6 py-4 text-sm text-gray-900">{enrollment.materia || 'N/A'}</td>
                        <td className="px-6 py-4 text-sm text-gray-900">{enrollment.docente || 'Sin asignar'}</td>
                        <td className="px-6 py-4 text-sm text-right">
                          <button
                            onClick={() => handleDeleteEnrollment(enrollment.id)}
                            className="text-red-600 hover:text-red-800"
                          >
                            <TrashIcon className="w-5 h-5 inline" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AcademicManagement;
