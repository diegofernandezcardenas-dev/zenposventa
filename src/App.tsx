import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import IniciarSesion from "./pages/auth/IniciarSesion";
import Dashboard from "./pages/Dashboard";
import Ventas from "./pages/Ventas";
import Productos from "./pages/Productos";
import Usuarios from "./pages/Usuarios";
import VentasFalsas from "./pages/VentasFalsas";
import ReporteVentasFalsas from "./pages/ReporteVentasFalsas";
import ReporteVentas from "./pages/ReporteVentas";
import AperturaCaja from "./pages/AperturaCaja";
import CierreCaja from "./pages/CierreCaja";
import HistorialTurnos from "./pages/HistorialTurnos";

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          {/* Ruta por defecto redirige a dashboard si está autenticado, sino a login */}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          
          {/* Ruta de inicio de sesión */}
          <Route path="/auth/iniciar-sesion" element={<IniciarSesion />} />
          
          {/* Rutas protegidas */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/ventas"
            element={
              <ProtectedRoute>
                <Ventas />
              </ProtectedRoute>
            }
          />

          <Route
            path="/productos"
            element={
              <ProtectedRoute>
                <Productos />
              </ProtectedRoute>
            }
          />

          <Route
            path="/usuarios"
            element={
              <ProtectedRoute requiredRole="administrador">
                <Usuarios />
              </ProtectedRoute>
            }
          />

          <Route
            path="/ventas-falsas"
            element={
              <ProtectedRoute>
                <VentasFalsas />
              </ProtectedRoute>
            }
          />

          <Route
            path="/reporte-ventas-falsas"
            element={
              <ProtectedRoute requiredRole="administrador">
                <ReporteVentasFalsas />
              </ProtectedRoute>
            }
          />

          <Route
            path="/reporte-ventas"
            element={
              <ProtectedRoute requiredRole="administrador">
                <ReporteVentas />
              </ProtectedRoute>
            }
          />

          <Route
            path="/apertura-caja"
            element={
              <ProtectedRoute>
                <AperturaCaja />
              </ProtectedRoute>
            }
          />

          <Route
            path="/cierre-caja"
            element={
              <ProtectedRoute>
                <CierreCaja />
              </ProtectedRoute>
            }
          />

          <Route
            path="/historial-turnos"
            element={
              <ProtectedRoute requiredRole="administrador">
                <HistorialTurnos />
              </ProtectedRoute>
            }
          />

          {/* Ruta 404 */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
