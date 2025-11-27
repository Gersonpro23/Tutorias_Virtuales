import React, { useState, useEffect } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';
import { formatDatePeru } from '../lib/dateUtils';
import {
  ArrowLeftIcon,
  FunnelIcon,
  DocumentArrowDownIcon,
  EyeIcon,
  XMarkIcon,
  TableCellsIcon,
} from '@heroicons/react/24/outline';

interface ReportType {
  id: number;
  nombre: string;
  descripcion: string;
}

interface Filters {
  grado_id?: number;
  seccion_id?: number;
  materia_id?: number;
  docente_id?: number;
}

interface PreviewData {
  headers: string[];
  rows: any[][];
}

interface GenerarReporteProps {
  onBack: () => void;
}

const exportToPDF = async (
    reportName: string,
    data: PreviewData,
    solicitudId: number
  ) => {
    const timestamp = new Date().toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '_');
    
    // 1. Definir nombre del archivo (usamos la misma lógica simple)
    let fileName = '';
    switch (reportName) {
      case 'Alumnos inscritos a mi materia':
        fileName = `mis_alumnos_inscritos_${timestamp}.pdf`;
        break;
      case 'Docentes por Materia':
        fileName = `docentes_materia_${timestamp}.pdf`;
        break;
      default:
        fileName = `reporte_${timestamp}.pdf`;
    }

    // 2. Generar el documento PDF
    const doc = new jsPDF();
    
    // Título del reporte
    doc.setFontSize(16);
    doc.text(reportName, 14, 20);
    
    // Fecha de generación
    doc.setFontSize(10);
    doc.text(`Generado el: ${new Date().toLocaleString()}`, 14, 28);

    // Tabla de datos
    autoTable(doc, {
      startY: 35,
      head: [data.headers],
      body: data.rows,
      theme: 'grid',
      headStyles: { fillColor: [41, 128, 185], textColor: 255 }, // Azul bonito
    });

    // 3. Crear el Blob del PDF
    const blob = doc.output('blob');

    // 4. Subir a Supabase (Igual que el Excel)
    const filePath = `admin/reportes/${fileName}`;
    const { error: uploadError } = await supabase.storage
      .from('reportes')
      .upload(filePath, blob, {
        contentType: 'application/pdf',
        upsert: true,
      });

    if (uploadError) {
      console.error('Error uploading PDF:', uploadError);
      await supabase.from('reportes_solicitudes').update({ estado: 'error' }).eq('id', solicitudId);
      throw uploadError;
    }

    // 5. Actualizar estado en BD
    const { data: publicUrlData } = supabase.storage.from('reportes').getPublicUrl(filePath);
    await supabase.from('reportes_solicitudes').update({ estado: 'listo' }).eq('id', solicitudId);
    await supabase.from('reportes_resultados').insert({
      solicitud_id: solicitudId,
      archivo_url: publicUrlData.publicUrl,
      total_registros: data.rows.length,
    });

    // 6. Descargar automáticamente (Sin abrir pestaña)
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  };

const GenerarReporte: React.FC<GenerarReporteProps> = ({ onBack }) => {
  const { profile } = useAuth();

  // --- TRADUCTOR DE TEXTO A TEXTO ---
  const roleMap: { [key: string]: string } = {
    'administrador': 'Administrador',
    'docente': 'Docente',
    'alumno': 'Alumno'
  };

  const rawRole = profile?.rol || '';
  const userRole = roleMap[rawRole] || '';

  const [loading, setLoading] = useState(true);
  const [reportTypes, setReportTypes] = useState<ReportType[]>([]);
  const [selectedType, setSelectedType] = useState<number | null>(null);
  const [filters, setFilters] = useState<Filters>({});
  const [previewData, setPreviewData] = useState<PreviewData | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);

  const [grados, setGrados] = useState<any[]>([]);
  const [secciones, setSecciones] = useState<any[]>([]);
  const [materias, setMaterias] = useState<any[]>([]);
  const [docentes, setDocentes] = useState<any[]>([]);

  useEffect(() => {
    if (userRole) {
      loadInitialData();
    } else if (profile && !userRole) {
        toast.error("Error: Rol no reconocido en el sistema.");
        setLoading(false);
    }
  }, [userRole, profile]);

  const loadInitialData = async () => {
    try {
      setLoading(true);

      const rolesPermitidos = [userRole, 'Ambos'];

      const [typesRes, gradosRes, seccionesRes, materiasRes, docentesRes] = await Promise.all([
        supabase
          .from('reportes_tipos')
          .select('*')
          .in('Rol_acceso', rolesPermitidos)
          .order('nombre'),

        supabase.from('grados').select('*').order('nombre'),
        supabase.from('secciones').select('*').order('nombre'),
        supabase.from('materias').select('*').order('nombre_materia'),
        
        supabase
          .from('docentes')
          .select('usuario_id, docente, materia_id, materias!docentes_materia_id_fkey(nombre_materia)')
          .order('docente')
      ]);

      if (typesRes.error) throw typesRes.error;
      if (gradosRes.error) throw gradosRes.error;
      if (seccionesRes.error) throw seccionesRes.error;
      if (materiasRes.error) throw materiasRes.error;
      if (docentesRes.error) throw docentesRes.error;

      setReportTypes(typesRes.data || []);
      setGrados(gradosRes.data || []);
      setSecciones(seccionesRes.data || []);
      setMaterias(materiasRes.data || []);
      setDocentes(docentesRes.data || []);
    } catch (error: any) {
      console.error('Error loading data:', error);
      toast.error('Error al cargar los datos');
    } finally {
      setLoading(false);
    }
  };

  const getSelectedReportType = () => {
    return reportTypes.find((rt) => rt.id === selectedType);
  };

  const handleTypeChange = (typeId: number) => {
    setSelectedType(typeId);
    setFilters({});
    setPreviewData(null);
  };

  const handlePreview = async () => {
    if (!selectedType) return;

    const reportType = getSelectedReportType();
    if (!reportType) return;

    setIsLoadingPreview(true);
    try {
      const data = await generateReportData(reportType.nombre);
      setPreviewData(data);
    } catch (error: any) {
      console.error('Error generating preview:', error);
      toast.error('Error al generar la vista previa');
    } finally {
      setIsLoadingPreview(false);
    }
  };

  const generateReportData = async (reportName: string): Promise<PreviewData> => {
    switch (reportName) {
      case 'Alumnos por Grado y Sección':
        return await generateAlumnosPorGradoSeccion();
      case 'Docentes por Materia':
        return await generateDocentesPorMateria();
      case 'Alumnos inscritos por Materia':
        return await generateInscritosPorMateria();
      case 'Todos los docentes':
        return await generateDocentesGeneral();
      case 'Alumnos inscritos a mi materia':
        return await generateAlumnosMateriaDocente();
      default:
        throw new Error('Tipo de reporte no soportado');
    }
  };

  const generateAlumnosPorGradoSeccion = async (): Promise<PreviewData> => {
    if (!filters.grado_id || !filters.seccion_id) {
      throw new Error('Debes seleccionar grado y sección');
    }

    const { data, error } = await supabase
      .from('alumnos')
      .select(
        `
        estudiante,
        dni,
        grados(nombre),
        secciones(nombre)
      `
      )
      .eq('grado_id', filters.grado_id)
      .eq('seccion_id', filters.seccion_id)
      .order('estudiante');

    if (error) throw error;

    return {
      headers: ['Apellidos y Nombres', 'DNI', 'Grado', 'Sección'],
      rows: (data || []).map((alumno: any) => [
        alumno.estudiante,
        alumno.dni,
        alumno.grados?.nombre || '',
        alumno.secciones?.nombre || '',
      ]),
    };
  };

  const generateDocentesPorMateria = async (): Promise<PreviewData> => {
    if (!filters.materia_id) {
      throw new Error('Debes seleccionar una materia');
    }

   const { data, error } = await supabase
      .from('docentes')
      .select(
        `
        docente,
        materias!docentes_materia_id_fkey(nombre_materia) 
      `
      )
      .eq('materia_id', filters.materia_id)
      .order('docente');

    if (error) throw error;

    return {
      headers: ['Docente', 'Materia'],
      rows: (data || []).map((docente: any) => [
        docente.docente,
        docente.materias?.nombre_materia || '',
      ]),
    };
  };

  const generateInscritosPorMateria = async (): Promise<PreviewData> => {
    if (!filters.materia_id) {
      throw new Error('Debes seleccionar una materia');
    }

    let query = supabase
      .from('alumnos_materias')
      .select(
        `
        alumno:alumnos(estudiante, dni, grados(nombre), secciones(nombre)),
        materia:materias(nombre_materia),
        docente:docentes(docente),
        fecha_inscripcion
      `
      )
      .eq('materia_id', filters.materia_id);

    if (filters.docente_id) {
      query = query.eq('docente_id', filters.docente_id);
    }

    if (filters.grado_id) {
      query = query.eq('alumno.grado_id', filters.grado_id);
    }

    if (filters.seccion_id) {
      query = query.eq('alumno.seccion_id', filters.seccion_id);
    }

    const { data, error } = await query.order('alumno(estudiante)');

    if (error) throw error;

    return {
      headers: [
        'Alumno',
        'DNI',
        'Materia',
        'Docente',
        'Grado',
        'Sección',
        'Fecha de Inscripción',
      ],
      rows: (data || []).map((inscripcion: any) => [
        inscripcion.alumno?.estudiante || '',
        inscripcion.alumno?.dni || '',
        inscripcion.materia?.nombre_materia || '',
        inscripcion.docente?.docente || '',
        inscripcion.alumno?.grados?.nombre || '',
        inscripcion.alumno?.secciones?.nombre || '',
        inscripcion.fecha_inscripcion
          ? formatDatePeru(inscripcion.fecha_inscripcion)
          : '',
      ]),
    };
  };

  const generateDocentesGeneral = async (): Promise<PreviewData> => {
    let query = supabase
      .from('docentes')
      .select(
        `
        docente,
        materias!docentes_materia_id_fkey(nombre_materia) 
      `
      )
      .order('docente');

    if (filters.materia_id) {
      query = query.eq('materia_id', filters.materia_id);
    }

    const { data, error } = await query;

    if (error) throw error;

    return {
      headers: ['Docente', 'Materia'],
      rows: (data || []).map((docente: any) => [
        docente.docente,
        // @ts-ignore (Para evitar errores de tipo en la compilación rápida)
        docente.materias?.nombre_materia || '',
      ]),
    };
  };

  const generateAlumnosMateriaDocente = async (): Promise<PreviewData> => {
    if (!filters.grado_id || !filters.seccion_id) {
      throw new Error('Debes seleccionar grado y sección');
    }

    const { data: docenteData, error: docenteError } = await supabase
      .from('docentes')
      .select('materia_id, materias!docentes_materia_id_fkey(nombre_materia)') 
      .eq('usuario_id', profile?.id)
      .single();

    if (docenteError || !docenteData) {
      console.error('Error buscando materia:', docenteError);
      throw new Error('No se encontró materia asignada.');
    }

    const { data, error } = await supabase
      .from('alumnos_materias')
      .select(`
        alumno:alumnos!inner(estudiante, dni, grado_id, seccion_id),
        fecha_inscripcion
      `)
      .eq('materia_id', docenteData.materia_id)
      .eq('alumno.grado_id', filters.grado_id)
      .eq('alumno.seccion_id', filters.seccion_id);

    if (error) throw error;

    return {
      headers: ['Alumno', 'DNI', 'Materia', 'Fecha Inscripción'],
      rows: (data || []).map((inscripcion: any) => [
        inscripcion.alumno?.estudiante || '',
        inscripcion.alumno?.dni || '',
        // @ts-ignore
        docenteData.materias?.nombre_materia || '',
        inscripcion.fecha_inscripcion ? formatDatePeru(inscripcion.fecha_inscripcion) : '',
      ]),
    };
  };

  const handleExport = async (formato: 'xlsx' | 'pdf') => {
    if (!selectedType || !previewData || previewData.rows.length === 0) {
      toast.error('No hay datos para exportar');
      return;
    }

    const reportType = getSelectedReportType();
    if (!reportType) return;

    const loadingToast = toast.loading(`Generando reporte en ${formato.toUpperCase()}...`);

    try {
      const { data: solicitud, error: solicitudError } = await supabase
        .from('reportes_solicitudes')
        .insert({
          tipo_id: selectedType,
          solicitante_id: profile?.id,
          formato: formato,
          filtros: filters,
          estado: 'procesando',
        })
        .select()
        .single();

      if (solicitudError) throw solicitudError;

     if (formato === 'xlsx') {
        await exportToExcel(reportType.nombre, previewData, solicitud.id);
      } else {
        await exportToPDF(reportType.nombre, previewData, solicitud.id);
      }

      toast.dismiss(loadingToast);
      toast.success('Reporte generado exitosamente');
    } catch (error: any) {
      toast.dismiss(loadingToast);
      console.error('Error exporting:', error);
      toast.error('Error al exportar el reporte');
    }
  };

  const exportToExcel = async (
    reportName: string,
    data: PreviewData,
    solicitudId: number
  ) => {
    const timestamp = new Date().toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '_');
    let fileName = '';

    switch (reportName) {
      case 'Alumnos por Grado y Sección': {
        const grado = grados.find((g) => g.id === filters.grado_id);
        const seccion = secciones.find((s) => s.id === filters.seccion_id);
        fileName = `alumnos_grado_${grado?.nombre}_seccion_${seccion?.nombre}_${timestamp}.csv`;
        break;
      }
      case 'Docentes por Materia': {
        const materia = materias.find((m) => m.id === filters.materia_id);
        
        const cleanName = materia?.nombre_materia
          ? materia.nombre_materia
              .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
              .replace(/\s+/g, '_')
          : 'materia';

        fileName = `docentes_materia_${cleanName}_${timestamp}.csv`;
        break;
      }
      case 'Alumnos inscritos por Materia': {
       const materia = materias.find((m) => m.id === filters.materia_id);
        const cleanName = materia?.nombre_materia
          .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
          .replace(/\s+/g, '_');

        fileName = `inscritos_materia_${cleanName}_${timestamp}.csv`;
        break;
      }
      case 'Todos los docentes': {
        fileName = `docentes_general_${timestamp}.csv`;
        break;
      }
        case 'Alumnos inscritos a mi materia':{
        fileName = `mis_alumnos_inscritos_${timestamp}.csv`;
        break;
      }

      default:
        fileName = `reporte_${timestamp}.csv`;
    }

   let csvContent = '';
    csvContent += data.headers.join(';') + '\n';
    
    data.rows.forEach((row) => {
      csvContent += row.map((cell) => `"${cell}"`).join(';') + '\n';
    });

    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const filePath = `admin/reportes/${fileName}`;

   // CORRECCIÓN: Eliminamos 'data: uploadData' porque no se usa
   const { error: uploadError } = await supabase.storage
      .from('reportes')
      .upload(filePath, blob, {
        contentType: 'text/csv', 
        upsert: true,
      });

    if (uploadError) {
      console.error('Error uploading file:', uploadError);
      await supabase.from('reportes_solicitudes').update({ estado: 'error' }).eq('id', solicitudId);
      throw uploadError;
    }

    const { data: publicUrlData } = supabase.storage.from('reportes').getPublicUrl(filePath);

    await supabase.from('reportes_solicitudes').update({ estado: 'listo' }).eq('id', solicitudId);

    await supabase.from('reportes_resultados').insert({
      solicitud_id: solicitudId,
      archivo_url: publicUrlData.publicUrl,
      total_registros: data.rows.length,
    });

    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  };


  const clearFilters = () => {
    setFilters({});
    setPreviewData(null);
  };

  const renderFilters = () => {
    const reportType = getSelectedReportType();
    if (!reportType) return null;

    switch (reportType.nombre) {
      case 'Alumnos por Grado y Sección':
        return (
          <>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Grado <span className="text-red-500">*</span>
              </label>
              <select
                value={filters.grado_id || ''}
                onChange={(e) => setFilters({ ...filters, grado_id: parseInt(e.target.value) })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">-- Seleccionar grado --</option>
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
                value={filters.seccion_id || ''}
                onChange={(e) => setFilters({ ...filters, seccion_id: parseInt(e.target.value) })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">-- Seleccionar sección --</option>
                {secciones.map((seccion) => (
                  <option key={seccion.id} value={seccion.id}>
                    {seccion.nombre}
                  </option>
                ))}
              </select>
            </div>
          </>
        );

      case 'Docentes por Materia':
        return (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Materia <span className="text-red-500">*</span>
            </label>
            <select
              value={filters.materia_id || ''}
              onChange={(e) => setFilters({ materia_id: parseInt(e.target.value) })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">-- Seleccionar materia --</option>
              {materias.map((materia) => (
                <option key={materia.id} value={materia.id}>
                  {materia.nombre_materia}
                </option>
              ))}
            </select>
          </div>
        );

      case 'Alumnos inscritos por Materia':
        return (
          <>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Materia <span className="text-red-500">*</span>
              </label>
              <select
                value={filters.materia_id || ''}
                onChange={(e) => setFilters({ ...filters, materia_id: parseInt(e.target.value) })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">-- Seleccionar materia --</option>
                {materias.map((materia) => (
                  <option key={materia.id} value={materia.id}>
                    {materia.nombre_materia}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Docente (opcional)
              </label>
              <select
                value={filters.docente_id || ''}
                onChange={(e) =>
                  setFilters({ ...filters, docente_id: e.target.value ? parseInt(e.target.value) : undefined, })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">-- Todos los docentes --</option>
                {docentes.map((docente) => (
                  <option key={docente.usuario_id} value={docente.usuario_id}>
                    {docente.docente}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Grado (opcional)
              </label>
              <select
                value={filters.grado_id || ''}
                onChange={(e) =>
                  setFilters({
                    ...filters,
                    grado_id: e.target.value ? parseInt(e.target.value) : undefined,
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">-- Todos los grados --</option>
                {grados.map((grado) => (
                  <option key={grado.id} value={grado.id}>
                    {grado.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Sección (opcional)
              </label>
              <select
                value={filters.seccion_id || ''}
                onChange={(e) =>
                  setFilters({
                    ...filters,
                    seccion_id: e.target.value ? parseInt(e.target.value) : undefined,
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">-- Todas las secciones --</option>
                {secciones.map((seccion) => (
                  <option key={seccion.id} value={seccion.id}>
                    {seccion.nombre}
                  </option>
                ))}
              </select>
            </div>
          </>
        );

        case 'Alumnos inscritos a mi materia':
        return (
          <>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Grado <span className="text-red-500">*</span>
              </label>
              <select
                value={filters.grado_id || ''}
                onChange={(e) => setFilters({ ...filters, grado_id: parseInt(e.target.value) })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">-- Seleccionar grado --</option>
                {grados.map((grado) => (
                  <option key={grado.id} value={grado.id}>{grado.nombre}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Sección <span className="text-red-500">*</span>
              </label>
              <select
                value={filters.seccion_id || ''}
                onChange={(e) => setFilters({ ...filters, seccion_id: parseInt(e.target.value) })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">-- Seleccionar sección --</option>
                {secciones.map((seccion) => (
                  <option key={seccion.id} value={seccion.id}>{seccion.nombre}</option>
                ))}
              </select>
            </div>
          </>
        );

        case 'Todos los docentes':
  return null;

      default:
        return null;
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center">
            <button
              onClick={onBack}
              className="mr-4 p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ArrowLeftIcon className="w-5 h-5 text-gray-600" />
            </button>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Generar Reporte</h2>
              <p className="text-sm text-gray-600 mt-1">
                Selecciona el tipo de reporte y configura los filtros
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Tipo de Reporte <span className="text-red-500">*</span>
            </label>
            <select
              value={selectedType || ''}
              onChange={(e) => handleTypeChange(parseInt(e.target.value))}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-base"
            >
              <option value="">-- Seleccionar tipo de reporte --</option>
              {reportTypes.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.nombre}
                </option>
              ))}
            </select>
          </div>

          {selectedType && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <FunnelIcon className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <h3 className="text-sm font-semibold text-blue-900 mb-3">Filtros</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{renderFilters()}</div>
                  <div className="flex gap-3 mt-4">
                    <button
                      onClick={handlePreview}
                      disabled={isLoadingPreview}
                      className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <EyeIcon className="w-4 h-4" />
                      {isLoadingPreview ? 'Cargando...' : 'Previsualizar'}
                    </button>
                    {Object.keys(filters).length > 0 && (
                      <button
                        onClick={clearFilters}
                        className="flex items-center gap-2 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                      >
                        <XMarkIcon className="w-4 h-4" />
                        Limpiar filtros
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {previewData && (
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              <div className="bg-gray-50 px-4 py-3 border-b border-gray-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TableCellsIcon className="w-5 h-5 text-gray-600" />
                  <h3 className="text-sm font-semibold text-gray-900">
                    Vista Previa ({previewData.rows.length} registros)
                  </h3>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleExport('xlsx')}
                    className="flex items-center gap-2 px-3 py-1.5 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 transition-colors"
                  >
                    <DocumentArrowDownIcon className="w-4 h-4" />
                    Descargar Excel
                  </button>
                  <button
                    onClick={() => handleExport('pdf')}
                    className="flex items-center gap-2 px-3 py-1.5 bg-red-600 text-white text-sm rounded-lg hover:bg-red-700 transition-colors"
                  >
                    <DocumentArrowDownIcon className="w-4 h-4" />
                    Descargar PDF
                  </button>
                </div>
              </div>

              {previewData.rows.length === 0 ? (
                <div className="p-8 text-center">
                  <TableCellsIcon className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-500 font-medium">No hay datos disponibles</p>
                  <p className="text-sm text-gray-400 mt-1">
                    Ajusta los filtros para obtener resultados
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto max-h-96">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50 sticky top-0">
                      <tr>
                        {previewData.headers.map((header, index) => (
                          <th
                            key={index}
                            className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                          >
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {previewData.rows.map((row, rowIndex) => (
                        <tr key={rowIndex} className="hover:bg-gray-50 transition-colors">
                          {row.map((cell, cellIndex) => (
                            <td key={cellIndex} className="px-4 py-3 text-sm text-gray-900">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default GenerarReporte;