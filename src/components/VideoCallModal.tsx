import React, { useState, useEffect } from 'react';
import {
  PhoneXMarkIcon,
  MinusIcon,
  ArrowsPointingOutIcon,
} from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';

interface VideoCallModalProps {
  sessionInfo: {
    id: number;
    materia: string;
    grado: string;
    seccion: string;
    zoom_meeting_id?: string;
    zoom_join_url?: string;
    zoom_start_url?: string;
    zoom_password?: string;
  };
  onClose: () => void;
  onMinimize: () => void;
  isMinimized: boolean;
}

const VideoCallModal: React.FC<VideoCallModalProps> = ({
  sessionInfo,
  onClose,
  onMinimize,
  isMinimized,
}) => {
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    console.log('VideoCallModal mounted with sessionInfo:', sessionInfo);
    const interval = setInterval(() => {
      setDuration((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!isMinimized && sessionInfo.zoom_start_url) {
      console.log('Auto-opening Zoom with URL:', sessionInfo.zoom_start_url);
      window.open(sessionInfo.zoom_start_url, '_blank');
    } else {
      console.log('Not auto-opening Zoom. isMinimized:', isMinimized, 'zoom_start_url:', sessionInfo.zoom_start_url);
    }
  }, []);

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  const handleEndCall = () => {
    if (confirm('¿Estás seguro de que deseas finalizar la sesión?')) {
      toast.success('Sesión finalizada');
      onClose();
    }
  };

  const handleOpenInZoom = () => {
    console.log('Session info:', sessionInfo);
    console.log('zoom_start_url:', sessionInfo.zoom_start_url);
    console.log('zoom_join_url:', sessionInfo.zoom_join_url);

    if (sessionInfo.zoom_start_url) {
      window.open(sessionInfo.zoom_start_url, '_blank');
    } else if (sessionInfo.zoom_join_url) {
      window.open(sessionInfo.zoom_join_url, '_blank');
    } else {
      console.error('No Zoom URLs available in sessionInfo');
      toast.error('No hay enlace de Zoom disponible');
    }
  };

  if (isMinimized) {
    return (
      <div className="fixed bottom-4 right-4 z-50 bg-gray-900 rounded-lg shadow-2xl border border-gray-700 w-80 overflow-hidden">
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="flex flex-col items-center justify-center bg-white rounded-lg w-10 h-10 flex-shrink-0">
              <svg className="w-6 h-6" viewBox="0 0 24 24" fill="#2D8CFF">
                <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 14.974c-.115.133-.295.21-.48.21-.096 0-.195-.023-.287-.073L13.5 13.146v1.44c0 .415-.336.75-.75.75h-7.5c-.414 0-.75-.335-.75-.75v-4.5c0-.414.336-.75.75-.75h7.5c.414 0 .75.336.75.75v1.44l3.627-1.965c.09-.05.19-.073.287-.073.185 0 .365.077.48.21.153.178.193.425.105.645l-1.605 4.5c-.088.22-.328.381-.5.381z"/>
              </svg>
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-sm text-white truncate">{sessionInfo.materia}</div>
              <div className="text-xs text-blue-100 flex items-center gap-1">
                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                Sesión activa • {formatDuration(duration)}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={onMinimize}
              className="hover:bg-white/20 p-1.5 rounded transition-colors"
              title="Expandir"
            >
              <ArrowsPointingOutIcon className="w-4 h-4 text-white" />
            </button>
            <button
              onClick={handleEndCall}
              className="hover:bg-red-600 p-1.5 rounded transition-colors"
              title="Finalizar"
            >
              <PhoneXMarkIcon className="w-4 h-4 text-white" />
            </button>
          </div>
        </div>
        <div className="bg-gradient-to-br from-blue-600 to-blue-700 p-4">
          <button
            onClick={handleOpenInZoom}
            className="w-full bg-white hover:bg-gray-100 text-blue-600 font-semibold py-2 px-4 rounded-lg transition-colors text-sm"
          >
            Abrir Zoom
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-gradient-to-br from-blue-600 via-blue-700 to-blue-800 z-50 flex items-center justify-center p-4">
      <div className="absolute top-4 right-4 flex items-center gap-2">
        <button
          onClick={onMinimize}
          className="bg-white/20 backdrop-blur-sm hover:bg-white/30 p-2 rounded-full transition-all"
          title="Minimizar"
        >
          <MinusIcon className="w-5 h-5 text-white" />
        </button>
        <button
          onClick={handleEndCall}
          className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-full transition-all flex items-center gap-2"
          title="Finalizar"
        >
          <PhoneXMarkIcon className="w-5 h-5 text-white" />
          <span className="text-white font-semibold text-sm">Finalizar</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full p-8 md:p-12">
        <div className="text-center">
          <div className="mb-8">
            <div className="inline-flex items-center justify-center bg-blue-100 rounded-full w-24 h-24 mb-6">
              <svg className="w-16 h-16" viewBox="0 0 24 24" fill="#2D8CFF">
                <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 14.974c-.115.133-.295.21-.48.21-.096 0-.195-.023-.287-.073L13.5 13.146v1.44c0 .415-.336.75-.75.75h-7.5c-.414 0-.75-.335-.75-.75v-4.5c0-.414.336-.75.75-.75h7.5c.414 0 .75.336.75.75v1.44l3.627-1.965c.09-.05.19-.073.287-.073.185 0 .365.077.48.21.153.178.193.425.105.645l-1.605 4.5c-.088.22-.328.381-.5.381z"/>
              </svg>
            </div>

            <div className="flex items-center justify-center gap-2 mb-2">
              <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
              <span className="text-green-600 font-semibold text-lg">Sesión de Zoom Activa</span>
            </div>

            <h2 className="text-3xl font-bold text-gray-900 mb-3">{sessionInfo.materia}</h2>
            <p className="text-gray-600 text-lg mb-2">
              {sessionInfo.grado} - {sessionInfo.seccion}
            </p>
            <p className="text-gray-500">Duración: {formatDuration(duration)}</p>
          </div>

          <div className="space-y-4 mb-8">
            <button
              onClick={handleOpenInZoom}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 px-6 rounded-xl transition-all shadow-lg hover:shadow-xl transform hover:scale-105 flex items-center justify-center gap-3"
            >
              <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 14.974c-.115.133-.295.21-.48.21-.096 0-.195-.023-.287-.073L13.5 13.146v1.44c0 .415-.336.75-.75.75h-7.5c-.414 0-.75-.335-.75-.75v-4.5c0-.414.336-.75.75-.75h7.5c.414 0 .75.336.75.75v1.44l3.627-1.965c.09-.05.19-.073.287-.073.185 0 .365.077.48.21.153.178.193.425.105.645l-1.605 4.5c-.088.22-.328.381-.5.381z"/>
              </svg>
              <span className="text-lg">Abrir Zoom</span>
            </button>

            {sessionInfo.zoom_join_url && (
              <button
                onClick={() => {
                  navigator.clipboard.writeText(sessionInfo.zoom_join_url!);
                  toast.success('Enlace copiado al portapapeles');
                }}
                className="w-full bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold py-3 px-6 rounded-xl transition-all"
              >
                Copiar enlace de reunión
              </button>
            )}
          </div>

          <div className="bg-blue-50 rounded-xl p-6 text-left">
            <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Información de la sesión
            </h3>
            <div className="space-y-2 text-sm text-gray-600">
              {sessionInfo.zoom_meeting_id && (
                <p>
                  <span className="font-medium">ID de reunión:</span> {sessionInfo.zoom_meeting_id}
                </p>
              )}
              {sessionInfo.zoom_password && (
                <p>
                  <span className="font-medium">Contraseña:</span> {sessionInfo.zoom_password}
                </p>
              )}
              <p className="text-xs text-gray-500 mt-3">
                La sesión de Zoom se abrirá en una nueva ventana. Asegúrate de tener la aplicación de Zoom instalada para una mejor experiencia.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VideoCallModal;
