import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import AuthForm from './components/AuthForm';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import UserManagement from './pages/UserManagement';
import AcademicManagement from './pages/AcademicManagement';
import Settings from './pages/Settings';
import Sessions from './pages/Sessions';
import MisAlumnos from './pages/MisAlumnos';
import Reportes from './pages/Reportes';
import DashboardEstudiante from './pages/estudiante/Dashboard';
import MisMaterias from './pages/estudiante/MisMaterias';
import SesionesEstudiante from './pages/estudiante/Sesiones';
import AsistenciasEstudiante from './pages/estudiante/Asistencias';
import ChatsEstudiante from './pages/estudiante/Chats';
import ChatsDocente from './pages/ChatsDocente';
import Evaluaciones from './pages/Evaluaciones';
import MisEvaluaciones from './pages/estudiante/MisEvaluaciones';
import Tutorias from './pages/estudiante/Tutorias';
import SolicitudesTutorias from './pages/SolicitudesTutorias';

// Componente para rutas protegidas
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return user ? <>{children}</> : <Navigate to="/login" />;
};

// Componente principal de la aplicación
const AppContent: React.FC = () => {
  const { user, loading } = useAuth();
  const [isLogin, setIsLogin] = useState(true);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <Router>
      <Routes>
        <Route
          path="/login"
          element={
            user ? (
              <Navigate to="/dashboard" />
            ) : (
              <AuthForm isLogin={isLogin} onToggle={() => setIsLogin(!isLogin)} /> // Eliminado prop isLogin={isLogin} si AuthForm ya no la usa, pero por compatibilidad la dejo. Si AuthForm ya la limpiamos, esto no da error, solo se ignora.
            )
          }
        />
        <Route
          path="/register"
          element={
            user ? (
              <Navigate to="/dashboard" />
            ) : (
              <AuthForm isLogin={false} onToggle={() => setIsLogin(!isLogin)} />
            )
          }
        />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Layout>
                {/* Aquí decidimos qué dashboard mostrar según el rol, o dejamos que Dashboard.tsx lo maneje internamente */}
                <Dashboard />
              </Layout>
            </ProtectedRoute>
          }
        />
        
        {/* AGREGADA RUTA FALTANTE PARA DASHBOARD ESTUDIANTE */}
        {/* Aunque tu componente Dashboard.tsx ya redirige internamente, es buena práctica tener la ruta explícita si se desea */}
        <Route
          path="/estudiante/dashboard"
          element={
            <ProtectedRoute>
              <Layout>
                <DashboardEstudiante />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/estudiante/materias"
          element={
            <ProtectedRoute>
              <Layout>
                <MisMaterias />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/estudiante/sesiones"
          element={
            <ProtectedRoute>
              <Layout>
                <SesionesEstudiante />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/estudiante/asistencias"
          element={
            <ProtectedRoute>
              <Layout>
                <AsistenciasEstudiante />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/estudiante/chats"
          element={
            <ProtectedRoute>
              <Layout>
                <ChatsEstudiante />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/usuarios"
          element={
            <ProtectedRoute>
              <Layout>
                <UserManagement />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/academica"
          element={
            <ProtectedRoute>
              <Layout>
                <AcademicManagement />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/reportes"
          element={
            <ProtectedRoute>
              <Layout>
                <Reportes />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/configuracion"
          element={
            <ProtectedRoute>
              <Layout>
                <Settings />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/sesiones"
          element={
            <ProtectedRoute>
              <Layout>
                <Sessions />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/mis-alumnos"
          element={
            <ProtectedRoute>
              <Layout>
                <MisAlumnos />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/chats"
          element={
            <ProtectedRoute>
              <Layout>
                <ChatsDocente />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/evaluaciones"
          element={
            <ProtectedRoute>
              <Layout>
                <Evaluaciones />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/estudiante/evaluaciones"
          element={
            <ProtectedRoute>
              <Layout>
                <MisEvaluaciones />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/estudiante/tutorias"
          element={
            <ProtectedRoute>
              <Layout>
                <Tutorias />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/solicitudes-tutorias"
          element={
            <ProtectedRoute>
              <Layout>
                <SolicitudesTutorias />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/"
          element={<Navigate to={user ? "/dashboard" : "/login"} />}
        />
        <Route
          path="*"
          element={
            <ProtectedRoute>
              <Layout>
                <div className="flex items-center justify-center h-64">
                  <div className="text-center">
                    <h2 className="text-2xl font-bold text-gray-900 mb-4">
                      Página en Desarrollo
                    </h2>
                    <p className="text-gray-600">
                      Esta funcionalidad estará disponible próximamente.
                    </p>
                  </div>
                </div>
              </Layout>
            </ProtectedRoute>
          }
        />
      </Routes>
      <Toaster position="top-right" />
    </Router>
  );
};

function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <AppContent />
      </ThemeProvider>
    </AuthProvider>
  );
}

export default App;