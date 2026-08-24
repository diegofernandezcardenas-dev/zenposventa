import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { 
  LayoutDashboard, 
  ShoppingCart, 
  Package, 
  LineChart, 
  ArrowUpRightSquare, 
  FileBox, 
  Clock, 
  Users 
} from "lucide-react";

export default function Sidebar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAdmin, usuario, logout } = useAuth();

  const isActive = (path: string) => {
    return location.pathname === path;
  };

  const menuItems = [
    {
      name: "Dashboard",
      path: "/dashboard",
      icon: <LayoutDashboard size={20} />,
      description: "Vista general",
      roles: ["administrador"],
      section: "principal",
    },
    {
      name: "Ventas",
      path: "/ventas",
      icon: <ShoppingCart size={20} />,
      description: "Registrar ventas",
      roles: ["administrador", "cajero"],
      section: "principal",
    },
    {
      name: "Productos",
      path: "/productos",
      icon: <Package size={20} />,
      description: "Gestionar catálogo",
      roles: ["administrador"],
      section: "principal",
    },
    {
      name: "Reporte de Ventas",
      path: "/reporte-ventas",
      icon: <LineChart size={20} />,
      description: "Historial de ventas",
      roles: ["administrador"],
      section: "reportes",
    },
    {
      name: "Retiro de Productos",
      path: "/ventas-falsas",
      icon: <ArrowUpRightSquare size={20} />,
      description: "Retiros sin venta",
      roles: ["administrador", "cajero"],
      section: "retiros",
    },
    {
      name: "Reporte de Retiros",
      path: "/reporte-ventas-falsas",
      icon: <FileBox size={20} />,
      description: "Historial de retiros",
      roles: ["administrador"],
      section: "retiros",
    },
    {
      name: "Historial de Turnos",
      path: "/historial-turnos",
      icon: <Clock size={20} />,
      description: "Historial de turnos",
      roles: ["administrador"],
      section: "reportes",
    },
    {
      name: "Usuarios",
      path: "/usuarios",
      icon: <Users size={20} />,
      description: "Administrar equipo",
      roles: ["administrador"],
      section: "administracion",
    },
  ];

  const menuPrincipal = menuItems.filter(item => item.section === "principal");
  const menuReportes = menuItems.filter(item => item.section === "reportes");
  const menuRetiros = menuItems.filter(item => item.section === "retiros");
  const menuAdministracion = menuItems.filter(item => item.section === "administracion");

  const renderMenuItem = (item: typeof menuItems[0]) => {
    if (usuario && item.roles.includes(usuario.rol)) {
      return (
        <li key={item.path}>
          <Link
            to={item.path}
            className={`group flex items-center p-3 rounded-xl transition-all duration-200 ${
              isActive(item.path)
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30 font-medium"
                : "text-slate-600 hover:bg-slate-100 hover:text-indigo-600"
            }`}
          >
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
              isActive(item.path)
                ? "bg-white/20 text-white"
                : "bg-slate-50 text-slate-500 group-hover:bg-indigo-50 group-hover:text-indigo-600 border border-slate-200 shadow-sm"
            } transition-colors`}>
              {item.icon}
            </div>
            <div className="flex-1 ml-3">
              <p className={`text-sm ${
                isActive(item.path) ? "text-white" : "text-slate-800"
              }`}>
                {item.name}
              </p>
              <p className={`text-xs ${
                isActive(item.path) ? "text-indigo-200" : "text-slate-500"
              }`}>
                {item.description}
              </p>
            </div>
            {isActive(item.path) && (
              <div className="w-1 h-8 bg-white rounded-full"></div>
            )}
          </Link>
        </li>
      );
    }
    return null;
  };

  return (
    <aside className="fixed top-0 left-0 z-20 w-72 h-screen pt-20 transition-transform bg-gradient-to-b from-gray-50 to-gray-100 border-r border-gray-200 shadow-xl">
      <div className="h-full px-4 pt-6 pb-4 overflow-y-auto flex flex-col">
        <div className="flex-1 overflow-y-auto">
        {/* Sección de navegación principal */}
        <div className="mb-6">
          <p className="px-3 mb-3 text-xs font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-2">
            <span className="w-2 h-2 bg-indigo-500 rounded-full"></span>
            Menú Principal
          </p>
          <ul className="space-y-1">
            {menuPrincipal.map(renderMenuItem)}
          </ul>
        </div>

        {/* Sección de Reportes - Solo para administradores */}
        {isAdmin && (
          <div className="mb-6 mt-2">
            <p className="px-3 mb-3 text-xs font-semibold text-indigo-600 uppercase tracking-wider flex items-center gap-2">
              <span className="w-2 h-2 bg-indigo-500 rounded-full"></span>
              Reportes
            </p>
            <ul className="space-y-1">
              {menuReportes.map(renderMenuItem)}
            </ul>
          </div>
        )}

        {/* Sección de Retiros */}
        {menuRetiros.some(item => usuario && item.roles.includes(usuario.rol)) && (
          <div className="mb-6 mt-2">
            <p className="px-3 mb-3 text-xs font-semibold text-amber-600 uppercase tracking-wider flex items-center gap-2">
              <span className="w-2 h-2 bg-amber-500 rounded-full"></span>
              Retiros
            </p>
            <ul className="space-y-1">
              {menuRetiros.map((item) => {
                if (usuario && item.roles.includes(usuario.rol)) {
                  return (
                    <li key={item.path}>
                      <Link
                        to={item.path}
                        className={`group flex items-center p-3 rounded-xl transition-all duration-200 ${
                          isActive(item.path)
                            ? "bg-gradient-to-r from-amber-600 to-orange-600 text-white shadow-lg shadow-amber-200 scale-105"
                            : "text-gray-700 hover:bg-white hover:shadow-md hover:scale-102"
                        }`}
                      >
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                          isActive(item.path)
                            ? "bg-white/20"
                            : "bg-amber-100 group-hover:bg-amber-200"
                        } transition-colors`}>
                          <span className="text-xl">{item.icon}</span>
                        </div>
                        <div className="flex-1 ml-3">
                          <p className={`text-sm font-semibold ${
                            isActive(item.path) ? "text-white" : "text-gray-900"
                          }`}>
                            {item.name}
                          </p>
                          <p className={`text-xs ${
                            isActive(item.path) ? "text-amber-100" : "text-gray-500"
                          }`}>
                            {item.description}
                          </p>
                        </div>
                        {isActive(item.path) && (
                          <div className="w-1 h-8 bg-white rounded-full"></div>
                        )}
                      </Link>
                    </li>
                  );
                }
                return null;
              })}
            </ul>
          </div>
        )}

        {/* Sección de Administración - Solo para administradores */}
        {isAdmin && (
          <div className="mb-6 mt-2">
            <p className="px-3 mb-3 text-xs font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-2">
              <span className="w-2 h-2 bg-gray-400 rounded-full"></span>
              Administración
            </p>
            <ul className="space-y-1">
              {menuAdministracion.map(renderMenuItem)}
            </ul>
          </div>
        )}
        </div>

        {/* Footer del sidebar - Información del usuario */}
        <div className="mt-4 pt-4 border-t border-gray-200">
          <div className="bg-white rounded-xl p-4 shadow-lg border-2 border-gray-200">
            <div className="flex items-center gap-3 mb-3 pb-3 border-b border-gray-200">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-600 to-indigo-700 flex items-center justify-center text-white font-bold text-lg">
                {usuario?.nombre.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-900 truncate">
                  {usuario?.nombre} {usuario?.apellido_pat}
                </p>
                <p className="text-xs text-gray-500 truncate">
                  {usuario?.correo}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${
                usuario?.rol === "administrador" 
                  ? "bg-indigo-100 text-indigo-700" 
                  : "bg-gray-100 text-gray-700"
              }`}>
                {usuario?.rol === "administrador" ? "👑 Admin" : "👤 Cajero"}
              </span>
              <button
                onClick={() => {
                  logout();
                  navigate("/auth/iniciar-sesion");
                }}
                className="text-red-600 hover:text-red-700 hover:bg-red-50 p-2 rounded-lg transition-colors"
                title="Cerrar sesión"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
