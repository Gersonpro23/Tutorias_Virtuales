import React, { useState } from 'react';
// 1. Eliminamos useAuth porque 'profile' no se usaba aquí
import {
  DocumentChartBarIcon,
  FolderOpenIcon,
  PlusCircleIcon,
  // 2. Eliminamos CogIcon de aquí
} from '@heroicons/react/24/outline';
import GenerarReporte from '../components/GenerarReporte';
import GestionarReportes from '../components/GestionarReportes';

const Reportes: React.FC = () => {
  // 3. Eliminamos const { profile } = useAuth();
  const [view, setView] = useState<'main' | 'generar' | 'gestionar'>('main');

  if (view === 'generar') {
    return <GenerarReporte onBack={() => setView('main')} />;
  }

  if (view === 'gestionar') {
    return <GestionarReportes onBack={() => setView('main')} />;
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center mb-6">
          <DocumentChartBarIcon className="w-8 h-8 text-primary mr-3" />
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Reportes del Sistema</h2>
            <p className="text-sm text-gray-600 mt-1">
              Genera y gestiona reportes académicos y administrativos
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8">
          <button
            onClick={() => setView('generar')}
            className="group relative overflow-hidden rounded-xl border-2 border-gray-200 bg-gradient-to-br from-blue-50 to-blue-100 p-8 text-left transition-all hover:border-blue-400 hover:shadow-lg"
          >
            <div className="relative z-10">
              <div className="mb-4 inline-flex rounded-lg bg-blue-500 p-3">
                <PlusCircleIcon className="h-8 w-8 text-white" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">Generar Reporte</h3>
              <p className="text-sm text-gray-600">
                Crea nuevos reportes personalizados con diferentes filtros y formatos de exportación
              </p>
            </div>
            <div className="absolute bottom-0 right-0 h-32 w-32 translate-x-8 translate-y-8 rounded-full bg-blue-200 opacity-50 transition-transform group-hover:scale-150" />
          </button>

          <button
            onClick={() => setView('gestionar')}
            className="group relative overflow-hidden rounded-xl border-2 border-gray-200 bg-gradient-to-br from-green-50 to-green-100 p-8 text-left transition-all hover:border-green-400 hover:shadow-lg"
          >
            <div className="relative z-10">
              <div className="mb-4 inline-flex rounded-lg bg-green-500 p-3">
                <FolderOpenIcon className="h-8 w-8 text-white" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">Gestionar Reportes</h3>
              <p className="text-sm text-gray-600">
                Visualiza, descarga y administra todos los reportes generados anteriormente
              </p>
            </div>
            <div className="absolute bottom-0 right-0 h-32 w-32 translate-x-8 translate-y-8 rounded-full bg-green-200 opacity-50 transition-transform group-hover:scale-150" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default Reportes;