import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';
import { formatDatePeru } from '../lib/dateUtils';
import {
  ArrowLeftIcon,
  FunnelIcon,
  DocumentArrowDownIcon,
  ArrowPathIcon,
  TrashIcon,
  CalendarIcon,
  FolderIcon,
} from '@heroicons/react/24/outline';

interface ReportType {
  id: number;
  nombre: string;
  descripcion: string;
}

interface ReportSolicitud {
  id: number;
  tipo_id: number;
  formato: string;
  filtros: any;
  estado: string;
  creado_en: string;
  reportes_tipos?: ReportType;
  reportes_resultados?: {
    archivo_url: string;
    total_registros: number;
  }[];
}

interface GestionarReportesProps {
  onBack: () => void;
}

const GestionarReportes: React.FC<GestionarReportesProps> = ({ onBack }) => {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [reportTypes, setReportTypes] = useState<ReportType[]>([]);
  const [solicitudes, setSolicitudes] = useState<ReportSolicitud[]>([]);

  const [filters, setFilters] = useState({
    tipo_id: '',
    estado: '',
    fecha_desde: '',
    fecha_hasta: '',
  });

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    loadSolicitudes();
  }, [filters]);

  const loadData = async () => {
    try {
      setLoading(true);
      const { data: types, error: typesError } = await supabase
        .from('reportes_tipos')
        .select('*')
        .order('nombre');

      if (typesError) throw typesError;
      
      // --- FILTRADO POR ROL ---
      // Filtramos los tipos de reporte según el rol del usuario
      let filteredTypes = types || [];
      
      if (profile?.rol === 'docente') {
        // Si es docente, solo mostramos los reportes permitidos
        // Ajusta este filtro según el nombre exacto en tu base de datos
        filteredTypes = filteredTypes.filter(t => 
          t.nombre === 'Alumnos inscritos a mi materia'
        );
      }
      // Si es administrador, ve todos (no filtramos)

      setReportTypes(filteredTypes);

      await loadSolicitudes();
    } catch (error: any) {
      console.error('Error loading data:', error);
      toast.error('Error al cargar los datos');
    } finally {
      setLoading(false);
    }
  };

  const loadSolicitudes = async () => {
    try {
      let query = supabase
        .from('reportes_solicitudes')
        .select(
          `
          *,
          reportes_tipos(*),
          reportes_resultados(*)
        `
        )
        .eq('solicitante_id', profile?.id)
        .order('creado_en', { ascending: false });

      if (filters.tipo_id) {
        query = query.eq('tipo_id', parseInt(filters.tipo_id));
      }

      if (filters.estado) {
        query = query.eq('estado', filters.estado);
      }

      if (filters.fecha_desde) {
        query = query.gte('creado_en', filters.fecha_desde);
      }

      if (filters.fecha_hasta) {
        const fechaHasta = new Date(filters.fecha_hasta);
        fechaHasta.setDate(fechaHasta.getDate() + 1);
        query = query.lt('creado_en', fechaHasta.toISOString());
      }

      const { data, error } = await query;

      if (error) throw error;
      setSolicitudes(data || []);
    } catch (error: any) {
      console.error('Error loading solicitudes:', error);
      toast.error('Error al cargar las solicitudes');
    }
  };

  const handleDownload = async (report: any) => {
    const toastId = toast.loading('Descargando archivo...');

    try {
      // 1. Obtener la URL completa
      const fullUrl = report.reportes_resultados?.[0]?.archivo_url;
      if (!fullUrl) throw new Error('URL no encontrada');

      // 2. Extraer la ruta correcta (bucket + carpetas + archivo)
      const urlObj = new URL(fullUrl);
      const pathSegments = urlObj.pathname.split('/');
      
      const bucketIndex = pathSegments.indexOf('reportes');
      
      if (bucketIndex === -1) throw new Error('Formato de URL inválido');

      const filePath = decodeURIComponent(pathSegments.slice(bucketIndex + 1).join('/'));

      // 3. Pedir el archivo a Supabase
      const { data, error } = await supabase.storage
        .from('reportes')
        .download(filePath);

      if (error) throw error;

      // 4. Descargar el Blob
      const url = window.URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      const fileName = filePath.split('/').pop() || `reporte_${report.id}`;
      link.download = fileName;
      
      document.body.appendChild(link);
      link.click();
      
      // 5. Limpieza
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      toast.success('Descarga completada', { id: toastId });

    } catch (error: any) {
      console.error('Error al descargar:', error);
      toast.error('No se pudo descargar el archivo: ' + error.message, { id: toastId });
    }
  };

  const handleRetry = async (solicitudId: number) => {
    try {
      const { error } = await supabase
        .from('reportes_solicitudes')
        .update({ estado: 'procesando' })
        .eq('id', solicitudId);

      if (error) throw error;

      toast.success('Reintentando generación del reporte');
      loadSolicitudes();
    } catch (error: any) {
      console.error('Error retrying:', error);
      toast.error('Error al reintentar');
    }
  };

  const handleDelete = async (solicitudId: number) => {
    if (!confirm('¿Estás seguro de que deseas eliminar esta solicitud?')) {
      return;
    }

    try {
      const { error: resultadosError } = await supabase
        .from('reportes_resultados')
        .delete()
        .eq('solicitud_id', solicitudId);

      if (resultadosError) throw resultadosError;

      const { error: solicitudError } = await supabase
        .from('reportes_solicitudes')
        .delete()
        .eq('id', solicitudId);

      if (solicitudError) throw solicitudError;

      toast.success('Solicitud eliminada');
      loadSolicitudes();
    } catch (error: any) {
      console.error('Error deleting:', error);
      toast.error('Error al eliminar la solicitud');
    }
  };

  const clearFilters = () => {
    setFilters({
      tipo_id: '',
      estado: '',
      fecha_desde: '',
      fecha_hasta: '',
    });
  };

  const getEstadoBadge = (estado: string) => {
    const badges: Record<string, { bg: string; text: string; label: string }> = {
      pendiente: { bg: 'bg-yellow-100', text: 'text-yellow-800', label: 'Pendiente' },
      procesando: { bg: 'bg-blue-100', text: 'text-blue-800', label: 'Procesando' },
      listo: { bg: 'bg-green-100', text: 'text-green-800', label: 'Listo' },
      error: { bg: 'bg-red-100', text: 'text-red-800', label: 'Error' },
    };

    const badge = badges[estado] || badges.pendiente;

    return (
      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${badge.bg} ${badge.text}`}>
        {badge.label}
      </span>
    );
  };

  const renderFiltros = (filtros: any) => {
    if (!filtros || Object.keys(filtros).length === 0) {
      return <span className="text-gray-400 text-xs italic">Sin filtros</span>;
    }

    const chips = [];
    if (filtros.grado_id) chips.push(`Grado: ${filtros.grado_id}`);
    if (filtros.seccion_id) chips.push(`Sección: ${filtros.seccion_id}`);
    if (filtros.materia_id) chips.push(`Materia: ${filtros.materia_id}`);
    if (filtros.docente_id) chips.push(`Docente: ${filtros.docente_id}`);

    return (
      <div className="flex flex-wrap gap-1">
        {chips.map((chip, index) => (
          <span
            key={index}
            className="inline-flex px-2 py-0.5 text-xs bg-gray-100 text-gray-700 rounded"
          >
            {chip}
          </span>
        ))}
      </div>
    );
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
              <h2 className="text-2xl font-bold text-gray-900">Gestionar Reportes</h2>
              <p className="text-sm text-gray-600 mt-1">
                Visualiza y administra tus reportes generados
              </p>
            </div>
          </div>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
          <div className="flex items-start gap-3">
            <FunnelIcon className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <h3 className="text-sm font-semibold text-blue-900 mb-3">Filtros</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-blue-900 mb-1">
                    Tipo de Reporte
                  </label>
                  <select
                    value={filters.tipo_id}
                    onChange={(e) => setFilters({ ...filters, tipo_id: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-blue-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                  >
                    <option value="">-- Todos --</option>
                    {reportTypes.map((type) => (
                      <option key={type.id} value={type.id}>
                        {type.descripcion || type.nombre}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-blue-900 mb-1">Estado</label>
                  <select
                    value={filters.estado}
                    onChange={(e) => setFilters({ ...filters, estado: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-blue-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                  >
                    <option value="">-- Todos --</option>
                    <option value="pendiente">Pendiente</option>
                    <option value="procesando">Procesando</option>
                    <option value="listo">Listo</option>
                    <option value="error">Error</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-blue-900 mb-1">
                    Fecha Desde
                  </label>
                  <input
                    type="date"
                    value={filters.fecha_desde}
                    onChange={(e) => setFilters({ ...filters, fecha_desde: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-blue-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-blue-900 mb-1">
                    Fecha Hasta
                  </label>
                  <input
                    type="date"
                    value={filters.fecha_hasta}
                    onChange={(e) => setFilters({ ...filters, fecha_hasta: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-blue-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                  />
                </div>
              </div>

              {(filters.tipo_id || filters.estado || filters.fecha_desde || filters.fecha_hasta) && (
                <div className="flex justify-end mt-3">
                  <button
                    onClick={clearFilters}
                    className="text-xs text-blue-700 hover:text-blue-900 font-medium hover:underline"
                  >
                    Limpiar filtros
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {solicitudes.length === 0 ? (
          <div className="text-center py-12 bg-gray-50 rounded-lg">
            <FolderIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500 font-medium">No se encontraron reportes</p>
            <p className="text-sm text-gray-400 mt-1">
              Aún no has generado ningún reporte o ajusta los filtros
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border rounded-lg">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    ID
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Tipo
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Formato
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Estado
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Creado
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Filtros
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {solicitudes.map((solicitud) => (
                  <tr key={solicitud.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      #{solicitud.id}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900">
                      {solicitud.reportes_tipos?.descripcion || solicitud.reportes_tipos?.nombre}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900 uppercase">
                      {solicitud.formato}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      {getEstadoBadge(solicitud.estado)}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900">
                      <div className="flex items-center gap-1">
                        <CalendarIcon className="w-4 h-4 text-gray-400" />
                        {formatDatePeru(solicitud.creado_en)}
                      </div>
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-900">
                      {renderFiltros(solicitud.filtros)}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm">
                      <div className="flex items-center gap-2">
                        {solicitud.estado === 'listo' && (
                          <button
                            onClick={() => handleDownload(solicitud)}
                            className="p-1.5 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                            title="Descargar"
                          >
                            <DocumentArrowDownIcon className="w-4 h-4" />
                          </button>
                        )}
                        {solicitud.estado === 'error' && (
                          <button
                            onClick={() => handleRetry(solicitud.id)}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Reintentar"
                          >
                            <ArrowPathIcon className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(solicitud.id)}
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Eliminar"
                        >
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default GestionarReportes;