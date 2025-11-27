import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';
import {
  ClipboardDocumentListIcon,
  ChartBarIcon,
  DocumentArrowDownIcon,
  AcademicCapIcon,
  CalendarIcon,
  UserIcon,
} from '@heroicons/react/24/outline';

interface EvaluationTemplate {
  id: number;
  nombre: string;
  descripcion: string;
  tipo: string;
  estructura: any;
  created_at: string;
}

interface Evaluation {
  id: number;
  nombre: string;
  descripcion: string;
  materia_id: number;
  grado_id: number;
  tipo: string;
  puntaje_maximo: number;
  materia?: string;
  grado?: string;
}

interface StudentProgress {
  alumno_id: string;
  estudiante: string;
  promedio: number;
  asistencias: number;
  total_evaluaciones: number;
}

interface Grade {
  id: number;
  nombre: string;
}

interface Section {
  id: number;
  nombre: string;
}

interface Subject {
  id: number;
  nombre_materia: string;
}

const EvaluationManagement: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'templates' | 'progress' | 'reports' | 'statistics'>('templates');
  const [templates, setTemplates] = useState<EvaluationTemplate[]>([]);
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);
  const [studentProgress, setStudentProgress] = useState<StudentProgress[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(false);

  const [templateForm, setTemplateForm] = useState({
    id: 0,
    nombre: '',
    descripcion: '',
    tipo: 'examen',
  });

  const [evaluationForm, setEvaluationForm] = useState({
    nombre: '',
    descripcion: '',
    materia_id: 0,
    grado_id: 0,
    tipo: 'examen',
    puntaje_maximo: 100,
  });

  const [filters, setFilters] = useState({
    grado_id: 0,
    seccion_id: 0,
    materia_id: 0,
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      await Promise.all([
        loadTemplates(),
        loadEvaluations(),
        loadGrades(),
        loadSections(),
        loadSubjects(),
        loadStudentProgress(),
      ]);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadTemplates = async () => {
    const { data, error } = await supabase
      .from('plantillas_evaluacion')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error && data) setTemplates(data);
  };

  const loadEvaluations = async () => {
    const { data, error } = await supabase
      .from('evaluaciones')
      .select(`
        *,
        materias(nombre_materia),
        grados(nombre)
      `)
      .order('fecha_creacion', { ascending: false });

    if (!error && data) {
      const formatted = data.map((item: any) => ({
        id: item.id,
        nombre: item.nombre,
        descripcion: item.descripcion,
        materia_id: item.materia_id,
        grado_id: item.grado_id,
        tipo: item.tipo,
        puntaje_maximo: item.puntaje_maximo,
        materia: item.materias?.nombre_materia,
        grado: item.grados?.nombre,
      }));
      setEvaluations(formatted);
    }
  };

  const loadGrades = async () => {
    const { data, error } = await supabase.from('grados').select('*').order('nombre');
    if (!error && data) setGrades(data);
  };

  const loadSections = async () => {
    const { data, error } = await supabase.from('secciones').select('*').order('nombre');
    if (!error && data) setSections(data);
  };

  const loadSubjects = async () => {
    const { data, error } = await supabase.from('materias').select('*').order('nombre_materia');
    if (!error && data) setSubjects(data);
  };

  const loadStudentProgress = async () => {
    const { data: alumnos, error } = await supabase
      .from('alumnos')
      .select('usuario_id, estudiante');

    if (error || !alumnos) return;

    const progressData: StudentProgress[] = [];

    for (const alumno of alumnos) {
      const { data: calificaciones } = await supabase
        .from('calificaciones')
        .select('puntaje, evaluaciones(puntaje_maximo)')
        .eq('alumno_id', alumno.usuario_id);

      const { count: asistencias } = await supabase
        .from('asistencias')
        .select('*', { count: 'exact', head: true })
        .eq('alumno_id', alumno.usuario_id)
        .eq('estado', 'presente');

      let promedio = 0;
      if (calificaciones && calificaciones.length > 0) {
        const total = calificaciones.reduce((sum, cal: any) => {
          const max = cal.evaluaciones?.puntaje_maximo || 100;
          return sum + (cal.puntaje / max) * 100;
        }, 0);
        promedio = total / calificaciones.length;
      }

      progressData.push({
        alumno_id: alumno.usuario_id,
        estudiante: alumno.estudiante,
        promedio: Math.round(promedio),
        asistencias: asistencias || 0,
        total_evaluaciones: calificaciones?.length || 0,
      });
    }

    setStudentProgress(progressData);
  };

  const handleSaveTemplate = async () => {
    if (!templateForm.nombre.trim()) {
      toast.error('El nombre de la plantilla es requerido');
      return;
    }

    try {
      if (templateForm.id) {
        const { error } = await supabase
          .from('plantillas_evaluacion')
          .update({
            nombre: templateForm.nombre,
            descripcion: templateForm.descripcion,
            tipo: templateForm.tipo,
          })
          .eq('id', templateForm.id);
        if (error) throw error;
        toast.success('Plantilla actualizada');
      } else {
        const { error } = await supabase
          .from('plantillas_evaluacion')
          .insert([{
            nombre: templateForm.nombre,
            descripcion: templateForm.descripcion,
            tipo: templateForm.tipo,
            estructura: {},
          }]);
        if (error) throw error;
        toast.success('Plantilla creada');
      }
      setTemplateForm({ id: 0, nombre: '', descripcion: '', tipo: 'examen' });
      loadTemplates();
    } catch (error: any) {
      toast.error('Error: ' + error.message);
    }
  };

  const handleDeleteTemplate = async (id: number) => {
    if (!confirm('¿Estás seguro de eliminar esta plantilla?')) return;

    try {
      const { error } = await supabase.from('plantillas_evaluacion').delete().eq('id', id);
      if (error) throw error;
      toast.success('Plantilla eliminada');
      loadTemplates();
    } catch (error: any) {
      toast.error('Error: ' + error.message);
    }
  };

  const handleCreateEvaluation = async () => {
    if (!evaluationForm.nombre.trim() || !evaluationForm.materia_id || !evaluationForm.grado_id) {
      toast.error('Completa todos los campos requeridos');
      return;
    }

    try {
      const { error } = await supabase
        .from('evaluaciones')
        .insert([evaluationForm]);
      if (error) throw error;
      toast.success('Evaluación creada');
      setEvaluationForm({
        nombre: '',
        descripcion: '',
        materia_id: 0,
        grado_id: 0,
        tipo: 'examen',
        puntaje_maximo: 100,
      });
      loadEvaluations();
    } catch (error: any) {
      toast.error('Error: ' + error.message);
    }
  };

  const downloadReport = (type: 'grado' | 'seccion' | 'alumno') => {
    let csvContent = '';
    let filename = '';

    if (type === 'alumno') {
      csvContent = 'Alumno,Promedio,Asistencias,Total Evaluaciones\n';
      studentProgress.forEach((student) => {
        csvContent += `${student.estudiante},${student.promedio}%,${student.asistencias},${student.total_evaluaciones}\n`;
      });
      filename = 'reporte_alumnos.csv';
    }

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast.success('Reporte descargado');
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Gestión de Evaluaciones y Progreso</h1>
          <p className="text-gray-600 mt-2">Administra plantillas, consulta progreso y genera reportes</p>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 mb-6">
          <div className="flex flex-wrap border-b">
            <button
              onClick={() => setActiveTab('templates')}
              className={`flex items-center px-6 py-4 font-medium transition-colors ${
                activeTab === 'templates'
                  ? 'text-red-600 border-b-2 border-red-600'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <ClipboardDocumentListIcon className="w-5 h-5 mr-2" />
              Plantillas
            </button>
            <button
              onClick={() => setActiveTab('progress')}
              className={`flex items-center px-6 py-4 font-medium transition-colors ${
                activeTab === 'progress'
                  ? 'text-red-600 border-b-2 border-red-600'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <AcademicCapIcon className="w-5 h-5 mr-2" />
              Progreso
            </button>
            <button
              onClick={() => setActiveTab('reports')}
              className={`flex items-center px-6 py-4 font-medium transition-colors ${
                activeTab === 'reports'
                  ? 'text-red-600 border-b-2 border-red-600'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <DocumentArrowDownIcon className="w-5 h-5 mr-2" />
              Reportes
            </button>
            <button
              onClick={() => setActiveTab('statistics')}
              className={`flex items-center px-6 py-4 font-medium transition-colors ${
                activeTab === 'statistics'
                  ? 'text-red-600 border-b-2 border-red-600'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <ChartBarIcon className="w-5 h-5 mr-2" />
              Estadísticas
            </button>
          </div>
        </div>

        {activeTab === 'templates' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-4">
                  {templateForm.id ? 'Editar Plantilla' : 'Nueva Plantilla'}
                </h2>
                <div className="space-y-4">
                  <input
                    type="text"
                    placeholder="Nombre de la plantilla"
                    value={templateForm.nombre}
                    onChange={(e) => setTemplateForm({ ...templateForm, nombre: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                  <textarea
                    placeholder="Descripción"
                    value={templateForm.descripcion}
                    onChange={(e) => setTemplateForm({ ...templateForm, descripcion: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                    rows={3}
                  />
                  <select
                    value={templateForm.tipo}
                    onChange={(e) => setTemplateForm({ ...templateForm, tipo: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  >
                    <option value="examen">Examen</option>
                    <option value="tarea">Tarea</option>
                    <option value="proyecto">Proyecto</option>
                    <option value="participacion">Participación</option>
                    <option value="otro">Otro</option>
                  </select>
                  <div className="flex gap-2">
                    <button
                      onClick={handleSaveTemplate}
                      className="flex-1 px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                    >
                      {templateForm.id ? 'Actualizar' : 'Crear'}
                    </button>
                    {templateForm.id > 0 && (
                      <button
                        onClick={() => setTemplateForm({ id: 0, nombre: '', descripcion: '', tipo: 'examen' })}
                        className="px-6 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                      >
                        Cancelar
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-4">Crear Evaluación</h2>
                <div className="space-y-4">
                  <input
                    type="text"
                    placeholder="Nombre de la evaluación"
                    value={evaluationForm.nombre}
                    onChange={(e) => setEvaluationForm({ ...evaluationForm, nombre: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                  <select
                    value={evaluationForm.materia_id}
                    onChange={(e) => setEvaluationForm({ ...evaluationForm, materia_id: parseInt(e.target.value) })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  >
                    <option value="0">Seleccionar materia</option>
                    {subjects.map((subject) => (
                      <option key={subject.id} value={subject.id}>{subject.nombre_materia}</option>
                    ))}
                  </select>
                  <select
                    value={evaluationForm.grado_id}
                    onChange={(e) => setEvaluationForm({ ...evaluationForm, grado_id: parseInt(e.target.value) })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  >
                    <option value="0">Seleccionar grado</option>
                    {grades.map((grade) => (
                      <option key={grade.id} value={grade.id}>{grade.nombre}</option>
                    ))}
                  </select>
                  <select
                    value={evaluationForm.tipo}
                    onChange={(e) => setEvaluationForm({ ...evaluationForm, tipo: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  >
                    <option value="examen">Examen</option>
                    <option value="tarea">Tarea</option>
                    <option value="proyecto">Proyecto</option>
                    <option value="participacion">Participación</option>
                    <option value="otro">Otro</option>
                  </select>
                  <input
                    type="number"
                    placeholder="Puntaje máximo"
                    value={evaluationForm.puntaje_maximo}
                    onChange={(e) => setEvaluationForm({ ...evaluationForm, puntaje_maximo: parseFloat(e.target.value) })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                  <button
                    onClick={handleCreateEvaluation}
                    className="w-full px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                  >
                    Crear Evaluación
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-gray-200">
              <div className="p-6 border-b">
                <h2 className="text-xl font-semibold text-gray-900">Plantillas de Evaluación</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Nombre</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Tipo</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Descripción</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {templates.map((template) => (
                      <tr key={template.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 text-sm text-gray-900">{template.nombre}</td>
                        <td className="px-6 py-4 text-sm text-gray-600 capitalize">{template.tipo}</td>
                        <td className="px-6 py-4 text-sm text-gray-600">{template.descripcion || 'Sin descripción'}</td>
                        <td className="px-6 py-4 text-sm text-right">
                          <button
                            onClick={() => setTemplateForm({
                              id: template.id,
                              nombre: template.nombre,
                              descripcion: template.descripcion || '',
                              tipo: template.tipo,
                            })}
                            className="text-blue-600 hover:text-blue-800 mr-3"
                          >
                            Editar
                          </button>
                          <button
                            onClick={() => handleDeleteTemplate(template.id)}
                            className="text-red-600 hover:text-red-800"
                          >
                            Eliminar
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

        {activeTab === 'progress' && (
          <div className="space-y-6">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200">
              <div className="p-6 border-b">
                <h2 className="text-xl font-semibold text-gray-900">Progreso de Alumnos</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        <UserIcon className="w-4 h-4 inline mr-1" />
                        Alumno
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        <ChartBarIcon className="w-4 h-4 inline mr-1" />
                        Promedio
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        <CalendarIcon className="w-4 h-4 inline mr-1" />
                        Asistencias
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        <ClipboardDocumentListIcon className="w-4 h-4 inline mr-1" />
                        Evaluaciones
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {studentProgress.map((student) => (
                      <tr key={student.alumno_id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 text-sm text-gray-900 font-medium">{student.estudiante}</td>
                        <td className="px-6 py-4 text-sm">
                          <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
                            student.promedio >= 70 ? 'bg-green-100 text-green-800' :
                            student.promedio >= 60 ? 'bg-yellow-100 text-yellow-800' :
                            'bg-red-100 text-red-800'
                          }`}>
                            {student.promedio}%
                          </span>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-600">{student.asistencias} días</td>
                        <td className="px-6 py-4 text-sm text-gray-600">{student.total_evaluaciones}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'reports' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <div className="flex items-center justify-center w-16 h-16 bg-blue-100 rounded-lg mb-4">
                <AcademicCapIcon className="w-8 h-8 text-blue-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Reporte por Grado</h3>
              <p className="text-gray-600 mb-4">Descarga el reporte de todos los alumnos de un grado específico</p>
              <button
                onClick={() => downloadReport('grado')}
                className="w-full px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
              >
                <DocumentArrowDownIcon className="w-5 h-5 inline mr-2" />
                Descargar
              </button>
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <div className="flex items-center justify-center w-16 h-16 bg-green-100 rounded-lg mb-4">
                <UsersIcon className="w-8 h-8 text-green-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Reporte por Sección</h3>
              <p className="text-gray-600 mb-4">Descarga el reporte de todos los alumnos de una sección</p>
              <button
                onClick={() => downloadReport('seccion')}
                className="w-full px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
              >
                <DocumentArrowDownIcon className="w-5 h-5 inline mr-2" />
                Descargar
              </button>
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <div className="flex items-center justify-center w-16 h-16 bg-orange-100 rounded-lg mb-4">
                <UserIcon className="w-8 h-8 text-orange-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Reporte Individual</h3>
              <p className="text-gray-600 mb-4">Descarga el reporte detallado de un alumno específico</p>
              <button
                onClick={() => downloadReport('alumno')}
                className="w-full px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
              >
                <DocumentArrowDownIcon className="w-5 h-5 inline mr-2" />
                Descargar
              </button>
            </div>
          </div>
        )}

        {activeTab === 'statistics' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">Evaluaciones Registradas</h2>
              <div className="space-y-4">
                {evaluations.map((evaluation) => (
                  <div key={evaluation.id} className="border-l-4 border-red-600 pl-4 py-2">
                    <h3 className="font-semibold text-gray-900">{evaluation.nombre}</h3>
                    <div className="text-sm text-gray-600 space-y-1">
                      <p>Materia: {evaluation.materia}</p>
                      <p>Grado: {evaluation.grado}</p>
                      <p>Tipo: <span className="capitalize">{evaluation.tipo}</span></p>
                      <p>Puntaje máximo: {evaluation.puntaje_maximo}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">Estadísticas Generales</h2>
              <div className="space-y-4">
                <div className="p-4 bg-blue-50 rounded-lg">
                  <div className="flex items-center justify-between">
                    <span className="text-gray-600">Total de Evaluaciones</span>
                    <span className="text-2xl font-bold text-blue-600">{evaluations.length}</span>
                  </div>
                </div>
                <div className="p-4 bg-green-50 rounded-lg">
                  <div className="flex items-center justify-between">
                    <span className="text-gray-600">Total de Alumnos</span>
                    <span className="text-2xl font-bold text-green-600">{studentProgress.length}</span>
                  </div>
                </div>
                <div className="p-4 bg-orange-50 rounded-lg">
                  <div className="flex items-center justify-between">
                    <span className="text-gray-600">Promedio General</span>
                    <span className="text-2xl font-bold text-orange-600">
                      {studentProgress.length > 0
                        ? Math.round(studentProgress.reduce((sum, s) => sum + s.promedio, 0) / studentProgress.length)
                        : 0}%
                    </span>
                  </div>
                </div>
                <div className="p-4 bg-red-50 rounded-lg">
                  <div className="flex items-center justify-between">
                    <span className="text-gray-600">Plantillas Creadas</span>
                    <span className="text-2xl font-bold text-red-600">{templates.length}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default EvaluationManagement;
