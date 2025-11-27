import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';
import { XMarkIcon, PaperAirplaneIcon, MinusIcon } from '@heroicons/react/24/outline';

interface Message {
  id: number;
  remitente_id: string;
  contenido: string;
  leido: boolean;
  enviado_en: string;
}

interface ChatWindowProps {
  chatId: number;
  recipientId: string; // Lo mantenemos en la interfaz por compatibilidad
  recipientName: string;
  recipientRole: string;
  onClose: () => void;
  onMinimize?: () => void;
}

const ChatWindow: React.FC<ChatWindowProps> = ({
  chatId,
  // recipientId,  <-- ELIMINADO: No se usaba y causaba la advertencia
  recipientName,
  recipientRole,
  onClose,
  onMinimize,
}) => {
  const { profile } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 1. Cargar historial inicial y marcar como leídos
  useEffect(() => {
    if (chatId) {
      loadMessages();
      markMessagesAsRead();
    }
  }, [chatId]);

  // 2. Suscripción en Tiempo Real (Para ver mensajes del otro al instante)
  useEffect(() => {
    if (!chatId) return;

    const channel = supabase
      .channel(`chat_room_${chatId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'mensajes',
          filter: `chat_id=eq.${chatId}`, // Escuchamos este chat específico
        },
        (payload) => {
          const nuevoMensaje = payload.new as Message;

          // Solo agregamos el mensaje a la pantalla si NO lo envié yo
          // (Porque mis mensajes los agrego yo mismo al dar click en Enviar)
          if (nuevoMensaje.remitente_id !== profile?.id) {
            setMessages((prev) => [...prev, nuevoMensaje]);
            scrollToBottom();
            markMessagesAsRead(); // Si lo estoy viendo, se marca como leído
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [chatId, profile?.id]);

  // Scroll automático al fondo al llegar mensajes
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const loadMessages = async () => {
    try {
      const { data, error } = await supabase
        .from('mensajes')
        .select('*')
        .eq('chat_id', chatId)
        .order('enviado_en', { ascending: true });

      if (error) throw error;
      setMessages(data || []);
    } catch (error) {
      console.error('Error loading messages:', error);
    }
  };

  const markMessagesAsRead = async () => {
    try {
      await supabase
        .from('mensajes')
        .update({ leido: true })
        .eq('chat_id', chatId)
        .neq('remitente_id', profile?.id)
        .eq('leido', false);
    } catch (error) {
      console.error('Error marking read:', error);
    }
  };

  // --- FUNCIÓN DE ENVÍO CORREGIDA ---
  const sendMessage = async (e?: React.FormEvent | React.KeyboardEvent) => {
    // 1. EVITA LA RECARGA DE PÁGINA
    if (e) e.preventDefault();

    if (!newMessage.trim()) return;

    // Optimismo: Limpiamos el input antes de que termine de enviarse
    const mensajeTemp = newMessage;
    setNewMessage('');
    setLoading(true);

    try {
      // 2. Insertar y pedir el dato de vuelta (.select().single())
      const { data, error } = await supabase
        .from('mensajes')
        .insert({
          chat_id: chatId,
          remitente_id: profile?.id,
          contenido: mensajeTemp.trim(),
          leido: false,
        })
        .select()
        .single();

      if (error) throw error;

      // 3. Agregar a la lista localmente para verlo al instante
      if (data) {
        setMessages((prev) => [...prev, data]);
        scrollToBottom();
      }
    } catch (error) {
      console.error('Error sending message:', error);
      toast.error('Error al enviar');
      setNewMessage(mensajeTemp); // Si falla, devolvemos el texto al input
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 w-96 h-[500px] bg-white rounded-lg shadow-2xl border border-gray-200 flex flex-col z-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-4 rounded-t-lg flex items-center justify-between shadow-md">
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-lg truncate">{recipientName}</h3>
          <p className="text-xs text-blue-100 opacity-90">{recipientRole}</p>
        </div>
        <div className="flex items-center space-x-2">
          {onMinimize && (
            <button onClick={onMinimize} className="p-1.5 hover:bg-white/20 rounded-lg transition-colors">
              <MinusIcon className="w-5 h-5" />
            </button>
          )}
          <button onClick={onClose} className="p-1.5 hover:bg-red-500/80 rounded-lg transition-colors">
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-400">
            <p>No hay mensajes aún</p>
          </div>
        ) : (
          messages.map((message) => {
            const isSent = message.remitente_id === profile?.id;
            return (
              <div key={message.id} className={`flex ${isSent ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] px-4 py-2 rounded-2xl text-sm shadow-sm ${
                    isSent
                      ? 'bg-blue-600 text-white rounded-br-none'
                      : 'bg-white text-gray-800 border border-gray-200 rounded-bl-none'
                  }`}
                >
                  <p className="break-words">{message.contenido}</p>
                  <p className={`text-[10px] mt-1 text-right ${isSent ? 'text-blue-200' : 'text-gray-400'}`}>
                    {new Date(message.enviado_en).toLocaleTimeString('es-PE', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-3 border-t border-gray-200 bg-white rounded-b-lg">
        <div className="flex items-end space-x-2">
          <textarea
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault(); // Prevenir salto de línea
                sendMessage(e);     // Enviar mensaje
              }
            }}
            placeholder="Escribe un mensaje..."
            rows={1}
            className="flex-1 resize-none border border-gray-300 rounded-2xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm min-h-[44px] max-h-24"
            disabled={loading}
          />
          <button
            type="button" // IMPORTANTE: type="button" para no recargar
            onClick={(e) => sendMessage(e)}
            disabled={loading || !newMessage.trim()}
            className="bg-blue-600 text-white p-3 rounded-full hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors shadow-sm"
          >
            <PaperAirplaneIcon className="w-5 h-5 -ml-0.5 mt-0.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default ChatWindow;