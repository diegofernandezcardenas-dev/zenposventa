import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import logo from "../assets/logo.png";
import { Clock, LogOut, ChevronDown } from "lucide-react";

export default function Navbar() {
  const { usuario, logout } = useAuth();
  const navigate = useNavigate();
  const [showDropdown, setShowDropdown] = useState(false);
  const [horaActual, setHoraActual] = useState(new Date());

  useEffect(() => {
    const intervalo = setInterval(() => {
      setHoraActual(new Date());
    }, 1000);

    return () => clearInterval(intervalo);
  }, []);

  const handleLogout = () => {
    logout();
    navigate("/auth/iniciar-sesion");
  };

  const formatearHora = () => {
    return horaActual.toLocaleTimeString("es-CL", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
  };

  const formatearFecha = () => {
    return horaActual.toLocaleDateString("es-CL", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  return (
    <nav className="bg-gradient-to-r from-indigo-600 to-indigo-700 shadow-lg fixed w-full z-30 top-0 border-b border-indigo-800/20">
      <div className="px-6 py-4">
        <div className="flex items-center justify-between">
          {/* Logo y marca */}
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-md overflow-hidden">
              <img src={logo} alt="ZenPOS" className="w-full h-full object-contain p-1" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white tracking-wide">
                ZenPOS
              </h1>
              <p className="text-xs text-indigo-200">Sistema de Ventas</p>
            </div>
          </div>

          {/* Información del usuario y acciones */}
          <div className="flex items-center space-x-4">
            {/* Reloj y fecha */}
            <div className="hidden lg:flex flex-col items-end bg-white/10 backdrop-blur-sm px-4 py-2 rounded-lg">
              <div className="flex items-center space-x-2">
                <Clock size={16} className="text-white" />
                <span className="text-lg font-bold text-white tabular-nums">
                  {formatearHora()}
                </span>
              </div>
              <span className="text-xs text-indigo-200 capitalize">
                {formatearFecha()}
              </span>
            </div>

            {/* Dropdown del usuario */}
            <div className="relative">
              <button
                onClick={() => setShowDropdown(!showDropdown)}
                className="flex items-center space-x-3 bg-white/10 backdrop-blur-sm hover:bg-white/20 px-4 py-2 rounded-lg transition-all duration-200"
              >
                <div className="w-9 h-9 bg-gradient-to-br from-indigo-400 to-indigo-600 rounded-full flex items-center justify-center shadow-md">
                  <span className="text-white font-bold text-sm">
                    {usuario?.nombre.charAt(0)}{usuario?.apellido_pat.charAt(0)}
                  </span>
                </div>
                <div className="hidden md:flex flex-col items-start">
                  <span className="text-sm font-semibold text-white">
                    {usuario?.nombre} {usuario?.apellido_pat}
                  </span>
                  <span className="text-xs text-indigo-200 capitalize">
                    {usuario?.rol}
                  </span>
                </div>
                <ChevronDown size={16} className={`text-white transition-transform duration-200 ${showDropdown ? 'rotate-180' : ''}`} />
                </button>

                {/* Dropdown menu */}
                {showDropdown && (
                  <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-2xl py-2 border border-gray-100">
                    <div className="px-4 py-3 border-b border-gray-100">
                      <p className="text-sm font-semibold text-gray-900">
                        {usuario?.nombre} {usuario?.apellido_pat}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">{usuario?.correo}</p>
                      <span className="inline-block mt-2 px-2 py-1 bg-indigo-100 text-indigo-700 text-xs font-medium rounded-full capitalize">
                        {usuario?.rol}
                      </span>
                    </div>
                    <button
                      onClick={handleLogout}
                      className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors flex items-center space-x-2"
                    >
                      <LogOut size={16} />
                      <span>Cerrar Sesión</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </nav>
  );
}