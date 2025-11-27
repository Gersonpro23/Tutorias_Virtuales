import React, { useState, useEffect, useRef } from 'react';
import { BellIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { formatDateTimePeru } from '../lib/dateUtils';

interface Notification {
  id: number;
  tipo: string;
  mensaje: string;
  leido: boolean;
  creado_en: string;
  usuario_id: string;
}

const NotificationsDropdown: React.FC = () => {
  const { profile } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (profile?.id) {
      // 1. Carga inicial
      loadNotifications();

      // 2. Suscripción a cambios en tiempo real
      const channelName = `notifications-${profile.id}`;
      
      const channel = supabase
        .channel(channelName) 
        .on(
          'postgres_changes',
          {
            event: 'INSERT', // Escuchar nuevos registros
            schema: 'public',
            table: 'notificaciones',
            // NOTA: Filtramos en cliente para asegurar compatibilidad con RLS y tipos
          },
          (payload) => {
            console.log('🔔 Evento Realtime recibido:', payload);
            
            // Verificar tipo de evento para manejar INSERT vs UPDATE
            if (payload.eventType === 'INSERT' || !payload.eventType) { // !eventType es para el mock simple
                const newNotif = payload.new as Notification;

                // IMPORTANTE: Verificar que la notificación sea para este usuario
                // (Usamos == para flexibilidad con tipos string/number)
                if (newNotif.usuario_id == profile.id) {
                    // Actualizar estado local inmediatamente (Optimistic UI)
                    setNotifications((prev) => [newNotif, ...prev]);
                    setUnreadCount((prev) => prev + 1);

                    // Mostrar alerta flotante (Toast)
                    toast.success('Nueva notificación recibida', {
                      id: `notif-${newNotif.id}`,
                      icon: '🔔',
                      duration: 4000,
                      position: 'top-right',
                      style: {
                        border: '1px solid #713200',
                        padding: '16px',
                        color: '#713200',
                      },
                    });
                }
            }
          }
        )
        .subscribe((status: any) => {
            console.log("Estado suscripción:", status);
        });

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [profile?.id]);

  // Cerrar dropdown al hacer clic fuera
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const loadNotifications = async () => {
    try {
      const { data, error } = await supabase
        .from('notificaciones')
        .select('*')
        .eq('usuario_id', profile?.id)
        .order('creado_en', { ascending: false })
        .limit(20);

      if (error) throw error;

      setNotifications(data || []);
      const noLeidas = (data || []).filter((n: Notification) => !n.leido).length;
      setUnreadCount(noLeidas);
    } catch (error) {
      console.error('Error loading notifications:', error);
    }
  };

  const markAsRead = async (notificationId: number) => {
    // Actualización optimista
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, leido: true } : n))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));

    try {
      const { error } = await supabase
        .from('notificaciones')
        .update({ leido: true })
        .eq('id', notificationId);

      if (error) throw error;
    } catch (error) {
      console.error('Error updating notification status:', error);
      loadNotifications(); // Revertir si falla
    }
  };

  const markAllAsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, leido: true })));
    setUnreadCount(0);

    try {
      const { error } = await supabase
        .from('notificaciones')
        .update({ leido: true })
        .eq('usuario_id', profile?.id)
        .eq('leido', false);

      if (error) throw error;
    } catch (error) {
      console.error('Error marking all as read:', error);
      loadNotifications();
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors focus:outline-none"
      >
        <BellIcon className="w-6 h-6" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 bg-red-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center animate-pulse">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 bg-white rounded-lg shadow-xl border border-gray-200 z-50 origin-top-right transform transition-all duration-200">
          <div className="p-4 border-b border-gray-200 flex items-center justify-between bg-gray-50 rounded-t-lg">
            <h3 className="text-lg font-semibold text-gray-900">Notificaciones</h3>
            {unreadCount > 0 && (
              <button
                onClick={markAllAsRead}
                className="text-xs font-medium text-blue-600 hover:text-blue-800 hover:underline"
              >
                Marcar todas como leídas
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto custom-scrollbar">
            {notifications.length === 0 ? (
              <div className="p-8 text-center flex flex-col items-center justify-center text-gray-500">
                <BellIcon className="w-12 h-12 text-gray-300 mb-2" />
                <p>No tienes notificaciones</p>
              </div>
            ) : (
              notifications.map((notification) => (
                <div
                  key={notification.id}
                  onClick={() => !notification.leido && markAsRead(notification.id)}
                  className={`p-4 border-b border-gray-100 cursor-pointer transition-colors relative ${
                    !notification.leido ? 'bg-blue-50 hover:bg-blue-100' : 'hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`mt-1.5 w-2.5 h-2.5 rounded-full flex-shrink-0 ${!notification.leido ? 'bg-blue-600' : 'bg-transparent'}`}></div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm ${!notification.leido ? 'font-bold text-gray-900' : 'text-gray-600'}`}>
                        {notification.mensaje}
                      </p>
                      <p className="text-xs text-gray-400 mt-1.5 flex items-center gap-1">
                        {formatDateTimePeru(notification.creado_en)}
                      </p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationsDropdown;