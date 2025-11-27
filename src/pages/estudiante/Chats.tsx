import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import toast from 'react-hot-toast';
import { ChatBubbleLeftRightIcon, AcademicCapIcon } from '@heroicons/react/24/outline';
import ChatWindow from '../../components/ChatWindow';

interface Docente {
  usuario_id: string;
  docente: string;
  materia_id: number;
  materia_nombre: string;
}

interface ActiveChat {
  chatId: number;
  recipientId: string;
  recipientName: string;
  recipientRole: string;
}

const ChatsEstudiante: React.FC = () => {
  const { profile } = useAuth();
  const [docentes, setDocentes] = useState<Docente[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeChat, setActiveChat] = useState<ActiveChat | null>(null);

  useEffect(() => {
    if (profile?.id) {
      loadDocentes();
    }
  }, [profile?.id]);

  const loadDocentes = async () => {
    try {
      setLoading(true);

      const { data, error } = await supabase
        .from('alumnos_materias')
        .select(`
          docente_id,
          materia_id,
          docentes:docente_id (
            usuario_id,
            docente
          ),
          materias:materia_id (
            nombre_materia
          )
        `)
        .eq('alumno_id', profile?.id);

      if (error) throw error;

      const docentesData = (data || [])
        .filter((item: any) => item.docentes && item.materias)
        .map((item: any) => ({
          usuario_id: item.docentes.usuario_id,
          docente: item.docentes.docente,
          materia_id: item.materia_id,
          materia_nombre: item.materias.nombre_materia,
        }));

      const uniqueDocentes = Array.from(
        new Map(docentesData.map((d: Docente) => [d.usuario_id, d])).values()
      );

      setDocentes(uniqueDocentes);
    } catch (error: any) {
      console.error('Error loading docentes:', error);
      toast.error('Error al cargar los docentes');
    } finally {
      setLoading(false);
    }
  };

  const openChat = async (docente: Docente) => {
    try {
      let chatId: number | null = null;

      const { data: existingChat } = await supabase
        .from('chats')
        .select('id')
        .eq('alumno_id', profile?.id)
        .eq('docente_id', docente.usuario_id)
        .maybeSingle();

      if (existingChat) {
        chatId = existingChat.id;
      } else {
        const { data: newChat, error } = await supabase
          .from('chats')
          .insert({
            alumno_id: profile?.id,
            docente_id: docente.usuario_id,
            materia_id: docente.materia_id,
          })
          .select('id')
          .single();

        if (error) throw error;
        chatId = newChat.id;
      }

      setActiveChat({
        chatId: chatId!,
        recipientId: docente.usuario_id,
        recipientName: docente.docente,
        recipientRole: `Docente de ${docente.materia_nombre}`,
      });
    } catch (error) {
      console.error('Error opening chat:', error);
      toast.error('Error al abrir el chat');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <div className="flex items-center space-x-3 mb-6">
          <ChatBubbleLeftRightIcon className="w-8 h-8 text-blue-600" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Mis Chats</h1>
            <p className="text-sm text-gray-600">
              Comunícate con tus docentes
            </p>
          </div>
        </div>

        {docentes.length === 0 ? (
          <div className="text-center py-12">
            <ChatBubbleLeftRightIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500">No tienes docentes asignados</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {docentes.map((docente) => (
              <div
                key={docente.usuario_id}
                className="bg-white border-2 border-gray-200 rounded-lg p-6 hover:border-blue-500 hover:shadow-md transition-all cursor-pointer"
                onClick={() => openChat(docente)}
              >
                <div className="flex items-start space-x-4">
                  <div className="bg-blue-100 p-3 rounded-full">
                    <AcademicCapIcon className="w-6 h-6 text-blue-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-gray-900 truncate">
                      {docente.docente}
                    </h3>
                    <p className="text-sm text-gray-600 mt-1">
                      {docente.materia_nombre}
                    </p>
                    <button className="mt-3 flex items-center text-blue-600 hover:text-blue-700 text-sm font-medium">
                      <ChatBubbleLeftRightIcon className="w-4 h-4 mr-1" />
                      Abrir chat
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {activeChat && (
        <ChatWindow
          chatId={activeChat.chatId}
          recipientId={activeChat.recipientId}
          recipientName={activeChat.recipientName}
          recipientRole={activeChat.recipientRole}
          onClose={() => setActiveChat(null)}
        />
      )}
    </div>
  );
};

export default ChatsEstudiante;
