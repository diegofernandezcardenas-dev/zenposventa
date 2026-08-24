import { createContext, useContext, useState, useEffect, ReactNode } from "react";

interface Usuario {
  id: number;
  nombre: string;
  apellido_pat: string;
  apellido_mat: string;
  rut: string;
  correo: string;
  rol: string;
}

interface AuthContextType {
  usuario: Usuario | null;
  isAuthenticated: boolean;
  login: (usuario: Usuario) => void;
  logout: () => void;
  isAdmin: boolean;
  isCajero: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);

  // Cargar usuario desde localStorage al iniciar
  useEffect(() => {
    const usuarioGuardado = localStorage.getItem("usuario");
    if (usuarioGuardado) {
      setUsuario(JSON.parse(usuarioGuardado));
    }
  }, []);

  const login = (usuario: Usuario) => {
    setUsuario(usuario);
    localStorage.setItem("usuario", JSON.stringify(usuario));
  };

  const logout = () => {
    setUsuario(null);
    localStorage.removeItem("usuario");
  };

  const value = {
    usuario,
    isAuthenticated: !!usuario,
    login,
    logout,
    isAdmin: usuario?.rol === "administrador",
    isCajero: usuario?.rol === "cajero",
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth debe ser usado dentro de un AuthProvider");
  }
  return context;
}
