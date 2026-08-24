import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import logo from "../../assets/logo-logo.png";

interface Usuario {
  id: number;
  nombre: string;
  apellido_pat: string;
  apellido_mat: string;
  rut: string;
  correo: string;
  rol: string; // "administrador" o "cajero"
}

export default function IniciarSesion() {
  const [correos, setCorreos] = useState<string[]>([]);
  const [correoSeleccionado, setCorreoSeleccionado] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  const navigate = useNavigate();
  const { login, isAuthenticated, usuario } = useAuth();

  // Redirigir si ya está autenticado
  useEffect(() => {
    if (isAuthenticated && usuario) {
      if (usuario.rol === "cajero") {
        navigate("/ventas");
      } else {
        navigate("/dashboard");
      }
    }
  }, [isAuthenticated, usuario, navigate]);

  // Cargar todos los correos al montar el componente
  useEffect(() => {
    cargarCorreos();
  }, []);

  const cargarCorreos = async () => {
    try {
      const usuarios = await invoke<Usuario[]>("obtener_usuarios");
      const listaCorreos = usuarios.map((u) => u.correo);
      setCorreos(listaCorreos);
    } catch (err) {
      console.error("Error al cargar correos:", err);
    }
  };

  const manejarSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setCargando(true);

    try {
      const usuario = await invoke<Usuario>("iniciar_sesion", {
        datos: {
          correo: correoSeleccionado,
          contrasena: contrasena,
        },
      });

      console.log("Sesión iniciada:", usuario);
      
      // Guardar sesión en el contexto
      login(usuario);
      
      // Redirigir según el rol
      if (usuario.rol === "cajero") {
        navigate("/ventas");
      } else {
        navigate("/dashboard");
      }
    } catch (err) {
      setError(err as string);
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-lg p-8 w-full max-w-md border border-gray-100">
        
        {/* Contenido */}
        <div className="relative z-10">
          {/* Logo */}
          <div className="text-center mb-8">
            <div className="w-32 h-32 mx-auto">
              <img src={logo} alt="ZenPOS Logo" className="w-full h-full object-contain rounded-full" />
            </div>
          </div>

          {/* Formulario */}
          <form onSubmit={manejarSubmit} className="space-y-5">
            {/* Select de correos */}
            <div>
              <label
                htmlFor="correo"
                className="block text-sm font-semibold text-gray-700 mb-2"
              >
                Usuario
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
                <select
                  id="correo"
                  value={correoSeleccionado}
                  onChange={(e) => setCorreoSeleccionado(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                  required
                >
                  <option value="">Selecciona un usuario</option>
                  {correos.map((correo) => (
                    <option key={correo} value={correo}>
                      {correo}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Input de contraseña */}
            <div>
              <label
                htmlFor="contrasena"
                className="block text-sm font-semibold text-gray-700 mb-2"
              >
                Contraseña
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                </div>
                <input
                  type="password"
                  id="contrasena"
                  value={contrasena}
                  onChange={(e) => setContrasena(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                  placeholder="••••••••"
                  required
                />
              </div>
            </div>

            {/* Mensaje de error */}
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm flex items-start gap-2">
                <svg className="w-5 h-5 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
                <span>{error}</span>
              </div>
            )}

            {/* Botón de submit */}
            <button
              type="submit"
              disabled={cargando}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm flex items-center justify-center gap-2"
            >
              {cargando ? (
                <>
                  <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Iniciando sesión...
                </>
              ) : (
                "Iniciar Sesión"
              )}
          </button>
        </form>

        {/* Footer */}
        <div className="mt-8 pt-6 border-t border-gray-100 text-center">
          <p className="text-xs text-gray-500">
            ZenPOS © 2026 - Sistema de Punto de Venta
          </p>
        </div>
      </div>
      </div>
    </div>
  );
}
