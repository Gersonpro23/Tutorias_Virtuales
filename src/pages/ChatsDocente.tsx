import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';
import { ChatBubbleLeftRightIcon, UserCircleIcon } from '@heroicons/react/24/outline';
import ChatWindow from '../components/ChatWindow';

interface ChatInfo {
  id: number;
  alumno_id: string;
  alumno_nombre: string;
  ultimo_mensaje?: string;
  ultimo_mensaje_fecha?: string;
  mensajes_no_leidos: number;
}

interface ActiveChat {
  chatId: number;
  recipientId: string;
  recipientName: string;
  recipientRole: string;
}

const ChatsDocente: React.FC = () => {
  const { profile } = useAuth();
  const [chats, setChats] = useState<ChatInfo[]>([]);
  // CAMBIO: Usamos un estado separado para la carga inicial
  const [initialLoading, setInitialLoading] = useState(true);
  const [activeChat, setActiveChat] = useState<ActiveChat | null>(null);

  useEffect(() => {
    if (profile?.id) {
      // Carga inicial (con spinner)
      loadChats(true);

      const channel = supabase
        .channel('docente-chats-changes')
        .on(
          'postgres_changes',
          {
            event: '*', // Escuchamos cualquier cambio en mensajes
            schema: 'public',
            table: 'mensajes',
          },
          () => {
            // CAMBIO: Carga silenciosa (SIN spinner) cuando llega un mensaje nuevo
            loadChats(false);
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [profile?.id]);

  // CAMBIO: Aceptamos un parámetro para saber si mostramos el spinner o no
  const loadChats = async (showSpinner = false) => {
    try {
      if (showSpinner) setInitialLoading(true);

      const { data: chatsData, error: chatsError } = await supabase
        .from('chats')
        .select(`
          id,
          alumno_id,
          alumnos:alumno_id (
            estudiante
          )
        `)
        .eq('docente_id', profile?.id)
        .order('creado_en', { ascending: false });

      if (chatsError) throw chatsError;

      const chatsWithMessages = await Promise.all(
        (chatsData || []).map(async (chat: any) => {
          const { data: lastMessage } = await supabase
            .from('mensajes')
            .select('contenido, enviado_en')
            .eq('chat_id', chat.id)
            .order('enviado_en', { ascending: false })
            .limit(1)
            .maybeSingle();

          const { count: unreadCount } = await supabase
            .from('mensajes')
            .select('*', { count: 'exact', head: true })
            .eq('chat_id', chat.id)
            .neq('remitente_id', profile?.id)
            .eq('leido', false);

          return {
            id: chat.id,
            alumno_id: chat.alumno_id,
            alumno_nombre: chat.alumnos?.estudiante || 'Alumno desconocido',
            ultimo_mensaje: lastMessage?.contenido,
            ultimo_mensaje_fecha: lastMessage?.enviado_en,
            mensajes_no_leidos: unreadCount || 0,
          };
        })
      );

      chatsWithMessages.sort((a, b) => {
        if (!a.ultimo_mensaje_fecha) return 1;
        if (!b.ultimo_mensaje_fecha) return -1;
        return new Date(b.ultimo_mensaje_fecha).getTime() - new Date(a.ultimo_mensaje_fecha).getTime();
      });

      setChats(chatsWithMessages);
    } catch (error: any) {
      console.error('Error loading chats:', error);
      // Solo mostramos error si es carga inicial para no molestar
      if (showSpinner) toast.error('Error al cargar los chats');
    } finally {
      if (showSpinner) setInitialLoading(false);
    }
  };

  const openChat = (chat: ChatInfo) => {
    setActiveChat({
      chatId: chat.id,
      recipientId: chat.alumno_id,
      recipientName: chat.alumno_nombre,
      recipientRole: 'Alumno',
    });
  };

  // CAMBIO: Usamos la variable initialLoading
  if (initialLoading) {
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
              Comunícate con tus alumnos
            </p>
          </div>
        </div>

        {chats.length === 0 ? (
          <div className="text-center py-12">
            <ChatBubbleLeftRightIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500">No tienes conversaciones activas</p>
            <p className="text-sm text-gray-400 mt-2">
              Los chats aparecerán cuando los alumnos te envíen mensajes
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {chats.map((chat) => (
              <div
                key={chat.id}
                onClick={() => openChat(chat)}
                className="flex items-center p-4 bg-white border border-gray-200 rounded-lg hover:border-blue-500 hover:shadow-md transition-all cursor-pointer"
              >
                <div className="bg-blue-100 p-3 rounded-full mr-4">
                  <UserCircleIcon className="w-8 h-8 text-blue-600" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="font-semibold text-gray-900 truncate">
                      {chat.alumno_nombre}
                    </h3>
                    {chat.ultimo_mensaje_fecha && (
                      <span className="text-xs text-gray-500 ml-2">
                        {new Date(chat.ultimo_mensaje_fecha).toLocaleDateString('es-PE', {
                          timeZone: 'America/Lima',
                          day: '2-digit',
                          month: 'short',
                        })}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between">
                    <p className="text-sm text-gray-600 truncate">
                      {chat.ultimo_mensaje || 'No hay mensajes aún'}
                    </p>
                    {chat.mensajes_no_leidos > 0 && (
                      <span className="bg-blue-600 text-white text-xs font-bold rounded-full px-2 py-1 ml-2">
                        {chat.mensajes_no_leidos}
                      </span>
                    )}
                  </div>
                </div>

                <div className="ml-4">
                  <ChatBubbleLeftRightIcon className="w-5 h-5 text-gray-400" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* La ventana de chat se mantiene abierta porque ya no se desmonta al recargar datos */}
      {activeChat && (
        <ChatWindow
          chatId={activeChat.chatId}
          recipientId={activeChat.recipientId}
          recipientName={activeChat.recipientName}
          recipientRole={activeChat.recipientRole}
          onClose={() => {
            setActiveChat(null);
            loadChats(false); // Recarga silenciosa al cerrar
          }}
        />
      )}
    </div>
  );
};

export default ChatsDocente;