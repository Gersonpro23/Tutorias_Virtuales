import { supabase } from './supabase';

const BUCKET_NAME = 'evaluaciones';
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

// Interfaz para la respuesta de validación
interface ValidationResult {
  valid: boolean;
  error?: string;
}

export const uploadFile = async (
  file: File,
  // Cambiamos esto para que acepte string y sea más flexible con tus carpetas
  folder: string, 
  userId: string | undefined
): Promise<{ success: boolean; url?: string; error?: string }> => {
  try {
    if (!userId) throw new Error('Usuario no identificado');

    if (file.size > MAX_FILE_SIZE) {
      throw new Error('El archivo no debe superar los 10 MB');
    }

    // Limpiamos el nombre del archivo para evitar problemas con tildes en la URL
    const cleanFileName = file.name.replace(/[^a-zA-Z0-9.]/g, '_');
    const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}_${cleanFileName}`;
    const filePath = `${folder}/${userId}/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(filePath, file, {
        upsert: false
      });

    if (uploadError) {
      throw uploadError;
    }

    const { data } = supabase.storage
      .from(BUCKET_NAME)
      .getPublicUrl(filePath);

    return { success: true, url: data.publicUrl };

  } catch (error: any) {
    console.error('Error uploading file:', error);
    return { success: false, error: error.message };
  }
};

export const deleteFile = async (fileUrl: string): Promise<void> => {
  try {
    const urlParts = fileUrl.split(`${BUCKET_NAME}/`);
    if (urlParts.length < 2) return;

    const filePath = urlParts[1];

    const { error } = await supabase.storage
      .from(BUCKET_NAME)
      .remove([filePath]);

    if (error) {
      console.error('Error deleting file:', error);
    }
  } catch (error) {
    console.error('Error in deleteFile:', error);
  }
};

export const validateFile = (file: File): ValidationResult => {
  const allowedTypes = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
    'image/jpeg',
    'image/png',
    'image/jpg',
    'text/plain'
  ];

  // Validar tipo
  if (!allowedTypes.includes(file.type)) {
    return { 
      valid: false, 
      error: `Tipo de archivo no permitido (${file.type})` 
    };
  }

  // Validar tamaño
  if (file.size > MAX_FILE_SIZE) {
    return { 
      valid: false, 
      error: 'El archivo supera el límite de 10MB' 
    };
  }

  return { valid: true };
};

export const getFileIcon = (fileName: string): string => {
  const ext = fileName.split('.').pop()?.toLowerCase();

  switch (ext) {
    case 'pdf':
      return '📄';
    case 'doc':
    case 'docx':
      return '📝';
    case 'xls':
    case 'xlsx':
      return '📊';
    case 'jpg':
    case 'jpeg':
    case 'png':
      return '🖼️';
    case 'txt':
      return '📃';
    default:
      return '📎';
  }
};

export const downloadFileFromUrl = async (url: string, fileName: string): Promise<boolean> => {
  try {
    // 1. Intentamos analizar la URL para ver si es de Supabase
    const urlObj = new URL(url);
    const pathSegments = urlObj.pathname.split('/');
    
    // Buscamos dónde empieza la ruta del archivo después del nombre del bucket
    const bucketIndex = pathSegments.indexOf(BUCKET_NAME);

    let blob: Blob;

    if (bucketIndex !== -1) {
      // --- ESTRATEGIA A: Es un archivo de Supabase ---
      // Extraemos la ruta interna: "usuario_id/nombre_archivo.pdf"
      const filePath = decodeURIComponent(pathSegments.slice(bucketIndex + 1).join('/'));
      
      const { data, error } = await supabase.storage
        .from(BUCKET_NAME)
        .download(filePath);

      if (error) throw error;
      blob = data;
    } else {
      // --- ESTRATEGIA B: Es una URL externa (por si acaso) ---
      const response = await fetch(url);
      if (!response.ok) throw new Error('Error de red al descargar');
      blob = await response.blob();
    }

    // 2. Crear el enlace de descarga invisible
    const blobUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = fileName;
    
    // 3. Forzar la descarga
    document.body.appendChild(link);
    link.click();
    
    // 4. Limpieza
    document.body.removeChild(link);
    window.URL.revokeObjectURL(blobUrl);
    
    return true;

  } catch (error) {
    console.error('Error en downloadFileFromUrl:', error);
    return false;
  }
};