import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import NotificationsDropdown from './NotificationsDropdown';
import {
  HomeIcon,
  BookOpenIcon,
  UserGroupIcon,
  ChatBubbleLeftRightIcon,
  ChartBarIcon,
  CalendarDaysIcon,
  CogIcon,
  ArrowLeftOnRectangleIcon,
  AcademicCapIcon,
  ClipboardDocumentListIcon,
  Bars3Icon,
  XMarkIcon,
  VideoCameraIcon,
  UserIcon,
} from '@heroicons/react/24/outline';

const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { profile, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  const getNavItems = () => {
    const baseItems = [
      { href: '/dashboard', icon: HomeIcon, label: 'Inicio' },
    ];
    if (profile?.rol === 'administrador') {
      return [
        ...baseItems,
        { href: '/usuarios', icon: UserGroupIcon, label: 'Gestión de Usuarios' },
        { href: '/academica', icon: AcademicCapIcon, label: 'Gestión Académica' },
        { href: '/reportes', icon: ChartBarIcon, label: 'Reportes del Sistema' },
        { href: '/configuracion', icon: CogIcon, label: 'Configuración' },
      ];
    } else if (profile?.rol === 'docente') {
      return [
        ...baseItems,
        { href: '/sesiones', icon: VideoCameraIcon, label: 'Sesiones' },
        { href: '/mis-alumnos', icon: UserGroupIcon, label: 'Mis Alumnos' },
        { href: '/evaluaciones', icon: ClipboardDocumentListIcon, label: 'Evaluaciones' },
        { href: '/solicitudes-tutorias', icon: AcademicCapIcon, label: 'Solicitudes de Tutorías' },
        { href: '/chats', icon: ChatBubbleLeftRightIcon, label: 'Chats' },
        { href: '/reportes', icon: ChartBarIcon, label: 'Reportes' },
        { href: '/configuracion', icon: CogIcon, label: 'Configuración' },
      ];
    // CAMBIO: 'alumno'
    } else if (profile?.rol === 'alumno') {
      return [
        ...baseItems,
        { href: '/estudiante/materias', icon: BookOpenIcon, label: 'Mis Materias' },
        { href: '/estudiante/sesiones', icon: VideoCameraIcon, label: 'Sesiones' },
        { href: '/estudiante/evaluaciones', icon: ClipboardDocumentListIcon, label: 'Mis Evaluaciones' },
        { href: '/estudiante/tutorias', icon: UserIcon, label: 'Tutorías' },
        { href: '/estudiante/asistencias', icon: CalendarDaysIcon, label: 'Asistencias' },
        { href: '/estudiante/chats', icon: ChatBubbleLeftRightIcon, label: 'Chats' },
        { href: '/configuracion', icon: CogIcon, label: 'Configuración' },
      ];
    }
    return baseItems;
  };

  const navItems = getNavItems();

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Mobile menu overlay */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar - Desktop and Mobile */}
      <div className={`fixed inset-y-0 left-0 w-64 bg-white shadow-lg transform transition-transform duration-300 ease-in-out z-50 ${
        isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
      } lg:translate-x-0`}>
        <div className="flex flex-col h-full">
          {/* Logo and Close Button */}
          <div className="flex items-center justify-between px-6 py-4 border-b">
            <div className="flex items-center">
              <img
                src="/images.png"
                alt="Logo Institución"
                className="w-10 h-10 object-contain"
              />
              <span className="ml-2 text-lg font-semibold text-gray-800">
                Tutorías Virtual
              </span>
            </div>
            <button
              onClick={() => setIsMobileMenuOpen(false)}
              className="lg:hidden p-2 text-gray-500 hover:text-gray-700 rounded-lg"
            >
              <XMarkIcon className="w-6 h-6" />
            </button>
          </div>

          {/* User Info */}
          <div className="px-6 py-4 border-b">
            <div className="flex items-center">
              <div className="w-10 h-10 bg-primary-light rounded-full flex items-center justify-center flex-shrink-0">
                <span className="text-primary font-semibold">
                  {profile?.full_name.charAt(0)}
                </span>
              </div>
              <div className="ml-3 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">{profile?.full_name}</p>
                <p className="text-xs text-gray-500 capitalize">{profile?.rol}</p>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-4 py-4 space-y-2 overflow-y-auto">
            {navItems.map((item) => {
              const isActive = location.pathname === item.href;
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-center px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                    isActive
                      ? 'bg-primary-light text-primary-dark'
                      : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                  }`}
                >
                  <item.icon className="w-5 h-5 mr-3 flex-shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Sign Out */}
          <div className="p-4 border-t">
            <button
              onClick={handleSignOut}
              className="flex items-center w-full px-4 py-2 text-sm font-medium text-gray-600 rounded-lg hover:bg-gray-100 hover:text-gray-900 transition-colors"
            >
              <ArrowLeftOnRectangleIcon className="w-5 h-5 mr-3 flex-shrink-0" />
              <span className="truncate">Cerrar Sesión</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="lg:ml-64">
        {/* Header */}
        <header className="bg-white shadow-sm border-b px-4 py-3 lg:px-6 lg:py-4 sticky top-0 z-30">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {/* Hamburger Menu Button - Mobile Only */}
              <button
                onClick={() => setIsMobileMenuOpen(true)}
                className="lg:hidden p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg"
              >
                <Bars3Icon className="w-6 h-6" />
              </button>
              <h1 className="text-xl lg:text-2xl font-semibold text-gray-900 truncate">
                {navItems.find(item => item.href === location.pathname)?.label || 'Inicio'}
              </h1>
            </div>
            <div className="flex items-center space-x-2 lg:space-x-4">
              <NotificationsDropdown />
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
};

export default Layout;