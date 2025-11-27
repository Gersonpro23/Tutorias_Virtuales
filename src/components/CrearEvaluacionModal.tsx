import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { uploadFile, validateFile } from '../lib/storage';
import toast from 'react-hot-toast';
import { XMarkIcon, CloudArrowUpIcon, CheckIcon } from '@heroicons/react/24/outline';

interface Alumno {
  usuario_id: string;
  estudiante: string;
  dni: string;
}

interface Grado {
  id: number;
  nombre: string;
}

interface Seccion {
  id: number;
  nombre: string;
}

interface CrearEvaluacionModalProps {
  isOpen: boolean;
  onClose: () => void;
  docenteId: string;
}

const CrearEvaluacionModal: React.FC<CrearEvaluacionModalProps> = ({
  isOpen,
  onClose,
  docenteId,
}) => {
  const [grados, setGrados] = useState<Grado[]>([]);
  const [secciones, setSecciones] = useState<Seccion[]>([]);
  const [gradoId, setGradoId] = useState<number | null>(null);
  const [seccionId, setSeccionId] = useState<number | null>(null);
  const [alumnos, setAlumnos] = useState<Alumno[]>([]);
  const [selectedAlumnos, setSelectedAlumnos] = useState<string[]>([]);
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [fechaLimite, setFechaLimite] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [loadingAlumnos, setLoadingAlumnos] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadGradosYSecciones();
      resetForm();
    }
  }, [isOpen]);

  useEffect(() => {
    if (gradoId && seccionId) {
      loadAlumnos();
    } else {
      setAlumnos([]);
      setSelectedAlumnos([]);
    }
  }, [gradoId, seccionId]);

  const resetForm = () => {
    setGradoId(null);
    setSeccionId(null);
    setTitulo('');
    setDescripcion('');
    setFechaLimite('');
    setFile(null);
    setSelectedAlumnos([]);
    setAlumnos([]);
  };

  const loadGradosYSecciones = async () => {
    try {
      const [gradosRes, seccionesRes] = await Promise.all([
        supabase.from('grados').select('*').order('nombre'),
        supabase.from('secciones').select('*').order('nombre'),
      ]);

      if (gradosRes.error) throw gradosRes.error;
      if (seccionesRes.error) throw seccionesRes.error;

      setGrados(gradosRes.data || []);
      setSecciones(seccionesRes.data || []);
    } catch (error: any) {
      console.error('Error loading grados/secciones:', error);
      toast.error('Error al cargar grados y secciones');
    }
  };

  const loadAlumnos = async () => {
    try {
      setLoadingAlumnos(true);
      const { data, error } = await supabase
        .from('alumnos_materias')
        .select(`
          alumno_id,
          alumnos:alumno_id(usuario_id, estudiante, dni, grado_id, seccion_id)
        `)
        .eq('docente_id', docenteId)
        .not('alumno_id', 'is', null);

      if (error) throw error;

      const alumnosFormateados = (data || [])
        .filter((item: any) => {
          const alumno = item.alumnos;
          return (
            alumno &&
            alumno.grado_id === gradoId &&
            alumno.seccion_id === seccionId
          );
        })
        .map((item: any) => ({
          usuario_id: item.alumnos.usuario_id,
          estudiante: item.alumnos.estudiante,
          dni: item.alumnos.dni,
        }))
        .sort((a: any, b: any) => a.estudiante.localeCompare(b.estudiante));

      setAlumnos(alumnosFormateados);

      if (alumnosFormateados.length > 0) {
        setSelectedAlumnos(alumnosFormateados.map((a: any) => a.usuario_id));
      }
    } catch (error: any) {
      console.error('Error loading alumnos:', error);
      toast.error('Error al cargar alumnos');
    } finally {
      setLoadingAlumnos(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      const validation = validateFile(selectedFile);
      if (!validation.valid) {
        toast.error(validation.error || 'Archivo no válido');
        return;
      }
      setFile(selectedFile);
    }
  };

  const handleToggleAlumno = (alumnoId: string) => {
    setSelectedAlumnos((prev) =>
      prev.includes(alumnoId)
        ? prev.filter((id) => id !== alumnoId)
        : [...prev, alumnoId]
    );
  };

  const handleSelectAll = () => {
    if (selectedAlumnos.length === alumnos.length) {
      setSelectedAlumnos([]);
    } else {
      setSelectedAlumnos(alumnos.map((a) => a.usuario_id));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!gradoId) {
      toast.error('Selecciona un grado');
      return;
    }
    if (!seccionId) {
      toast.error('Selecciona una sección');
      return;
    }
    if (!titulo.trim()) {
      toast.error('El título es obligatorio');
      return;
    }
    if (!fechaLimite) {
      toast.error('La fecha límite es obligatoria');
      return;
    }
    if (selectedAlumnos.length === 0) {
      toast.error('Debes seleccionar al menos un alumno');
      return;
    }

    try {
      setUploading(true);

      let archivoUrl = null;
      if (file) {
        // Le pasamos el tercer argumento que ahora es obligatorio
const uploadResult = await uploadFile(file, 'evaluaciones', docenteId);
        if (!uploadResult.success) {
          throw new Error(uploadResult.error);
        }
        archivoUrl = uploadResult.url;
      }

      const { data: evaluacion, error: evalError } = await supabase
        .from('evaluaciones')
        .insert({
          docente_id: docenteId,
          grado_id: gradoId,
          seccion_id: seccionId,
          titulo: titulo.trim(),
          descripcion: descripcion.trim() || null,
          fecha_limite: new Date(fechaLimite).toISOString(),
          archivo_url: archivoUrl,
        })
        .select()
        .single();

      if (evalError) throw evalError;

      const evaluacionesAlumnos = selectedAlumnos.map((alumnoId) => ({
        evaluacion_id: evaluacion.id,
        alumno_id: alumnoId,
        docente_id: docenteId,
        grado_id: gradoId,
        seccion_id: seccionId,
        estado: 'Pendiente',
      }));

      const { error: alumnosError } = await supabase
        .from('evaluaciones_alumnos')
        .insert(evaluacionesAlumnos);

      if (alumnosError) throw alumnosError;

      const notificaciones = selectedAlumnos.map((alumnoId) => ({
        usuario_id: alumnoId,
        tipo: 'evaluacion_nueva',
        mensaje: `Nueva evaluación: ${titulo}. Fecha límite: ${new Date(fechaLimite).toLocaleDateString('es-PE')}`,
        leido: false,
      }));

      await supabase.from('notificaciones').insert(notificaciones);

      toast.success('Evaluación creada exitosamente');
      onClose();
    } catch (error: any) {
      console.error('Error creating evaluacion:', error);
      toast.error('Error al crear la evaluación');
    } finally {
      setUploading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-5xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Crear Evaluación</h2>
            <p className="text-sm text-gray-500 mt-1">
              Completa todos los campos para crear una nueva evaluación
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6">
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Grado *
                </label>
                <select
                  value={gradoId || ''}
                  onChange={(e) => setGradoId(parseInt(e.target.value) || null)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                >
                  <option value="">Seleccione un grado</option>
                  {grados.map((grado) => (
                    <option key={grado.id} value={grado.id}>
                      {grado.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Sección *
                </label>
                <select
                  value={seccionId || ''}
                  onChange={(e) => setSeccionId(parseInt(e.target.value) || null)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                >
                  <option value="">Seleccione una sección</option>
                  {secciones.map((seccion) => (
                    <option key={seccion.id} value={seccion.id}>
                      {seccion.nombre}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {gradoId && seccionId && (
              <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-gray-900">
                      Alumnos Inscritos
                    </h3>
                    <p className="text-sm text-gray-600">
                      {selectedAlumnos.length} de {alumnos.length} seleccionados
                    </p>
                  </div>
                  {alumnos.length > 0 && (
                    <button
                      type="button"
                      onClick={handleSelectAll}
                      className="text-sm text-blue-600 hover:text-blue-700 font-medium"
                    >
                      {selectedAlumnos.length === alumnos.length
                        ? 'Deseleccionar todos'
                        : 'Seleccionar todos'}
                    </button>
                  )}
                </div>

                {loadingAlumnos ? (
                  <div className="text-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                    <p className="text-sm text-gray-500 mt-2">Cargando alumnos...</p>
                  </div>
                ) : alumnos.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    No hay alumnos inscritos en este grado y sección para tu materia
                  </div>
                ) : (
                  <div className="max-h-60 overflow-y-auto border border-gray-200 rounded-lg bg-white">
                    <div className="divide-y divide-gray-200">
                      {alumnos.map((alumno) => (
                        <label
                          key={alumno.usuario_id}
                          className="flex items-center p-3 hover:bg-blue-50 cursor-pointer transition-colors"
                        >
                          <input
                            type="checkbox"
                            checked={selectedAlumnos.includes(alumno.usuario_id)}
                            onChange={() => handleToggleAlumno(alumno.usuario_id)}
                            className="w-4 h-4 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                          />
                          <div className="ml-3 flex-1">
                            <p className="font-medium text-gray-900 text-sm">
                              {alumno.estudiante}
                            </p>
                            <p className="text-xs text-gray-500">DNI: {alumno.dni}</p>
                          </div>
                          {selectedAlumnos.includes(alumno.usuario_id) && (
                            <CheckIcon className="w-5 h-5 text-green-600" />
                          )}
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Título *
              </label>
              <input
                type="text"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Ej: Examen Parcial - Unidad 1"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Descripción
              </label>
              <textarea
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                rows={4}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Describe los temas a evaluar o instrucciones adicionales..."
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Fecha Límite *
              </label>
              <input
                type="datetime-local"
                value={fechaLimite}
                onChange={(e) => setFechaLimite(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Archivo Adjunto (Opcional)
              </label>
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                <CloudArrowUpIcon className="w-12 h-12 text-gray-400 mx-auto mb-2" />
                <label className="cursor-pointer">
                  <span className="text-blue-600 hover:text-blue-700 font-medium">
                    Seleccionar archivo
                  </span>
                  <input
                    type="file"
                    onChange={handleFileChange}
                    className="hidden"
                    accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png"
                  />
                </label>
                <p className="text-xs text-gray-500 mt-2">
                  PDF, Word, Excel o Imagen (máx. 10MB)
                </p>
                {file && (
                  <p className="text-sm text-green-600 mt-2 font-medium">
                    ✓ {file.name}
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end space-x-3 pt-4 border-t">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={uploading || selectedAlumnos.length === 0}
                className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                {uploading ? 'Creando...' : 'Crear Evaluación'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CrearEvaluacionModal;
