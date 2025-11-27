import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  ClipboardDocumentListIcon,
  PlusIcon,
  CogIcon,
  ChartBarIcon,
} from '@heroicons/react/24/outline';
import CrearEvaluacionModal from '../components/CrearEvaluacionModal';
import GestionarEvaluacionesModal from '../components/GestionarEvaluacionesModal';
import ResultadosEvaluacionesModal from '../components/ResultadosEvaluacionesModal';

const Evaluaciones: React.FC = () => {
  const { profile } = useAuth();
  const [showCrearModal, setShowCrearModal] = useState(false);
  const [showGestionModal, setShowGestionModal] = useState(false);
  const [showResultadosModal, setShowResultadosModal] = useState(false);

  return (
    <div className="space-y-6">
      <div className="bg-white p-8 rounded-lg shadow-sm border border-gray-200">
        <div className="flex items-center space-x-3 mb-8">
          <ClipboardDocumentListIcon className="w-8 h-8 text-blue-600" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Evaluaciones</h1>
            <p className="text-sm text-gray-600">
              Gestiona las evaluaciones de tus alumnos
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <button
            onClick={() => setShowCrearModal(true)}
            className="group bg-gradient-to-br from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white p-8 rounded-xl shadow-md hover:shadow-xl transition-all duration-200 transform hover:-translate-y-1"
          >
            <div className="flex flex-col items-center space-y-4">
              <div className="bg-white bg-opacity-20 p-4 rounded-full group-hover:scale-110 transition-transform">
                <PlusIcon className="w-10 h-10" />
              </div>
              <div className="text-center">
                <h3 className="text-xl font-bold mb-2">Crear Evaluación</h3>
                <p className="text-sm text-blue-100">
                  Crea una nueva evaluación para tus alumnos
                </p>
              </div>
            </div>
          </button>

          <button
            onClick={() => setShowGestionModal(true)}
            className="group bg-gradient-to-br from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white p-8 rounded-xl shadow-md hover:shadow-xl transition-all duration-200 transform hover:-translate-y-1"
          >
            <div className="flex flex-col items-center space-y-4">
              <div className="bg-white bg-opacity-20 p-4 rounded-full group-hover:scale-110 transition-transform">
                <CogIcon className="w-10 h-10" />
              </div>
              <div className="text-center">
                <h3 className="text-xl font-bold mb-2">Gestionar Evaluaciones</h3>
                <p className="text-sm text-green-100">
                  Edita o elimina evaluaciones existentes
                </p>
              </div>
            </div>
          </button>

          <button
            onClick={() => setShowResultadosModal(true)}
            className="group bg-gradient-to-br from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white p-8 rounded-xl shadow-md hover:shadow-xl transition-all duration-200 transform hover:-translate-y-1"
          >
            <div className="flex flex-col items-center space-y-4">
              <div className="bg-white bg-opacity-20 p-4 rounded-full group-hover:scale-110 transition-transform">
                <ChartBarIcon className="w-10 h-10" />
              </div>
              <div className="text-center">
                <h3 className="text-xl font-bold mb-2">Ver Resultados</h3>
                <p className="text-sm text-purple-100">
                  Consulta y califica las entregas
                </p>
              </div>
            </div>
          </button>
        </div>
      </div>

      <CrearEvaluacionModal
        isOpen={showCrearModal}
        onClose={() => setShowCrearModal(false)}
        docenteId={profile?.id || ''}
      />

      <GestionarEvaluacionesModal
        isOpen={showGestionModal}
        onClose={() => setShowGestionModal(false)}
        docenteId={profile?.id || ''}
      />

      <ResultadosEvaluacionesModal
        isOpen={showResultadosModal}
        onClose={() => setShowResultadosModal(false)}
        docenteId={profile?.id || ''}
      />
    </div>
  );
};

export default Evaluaciones;
