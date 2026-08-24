import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import DashboardLayout from "../components/DashboardLayout";
import { useAuth } from "../context/AuthContext";

interface Usuario {
  id?: number;
  nombre: string;
  apellido_pat: string;
  apellido_mat: string;
  rut: string;
  correo: string;
  rol: string;
}

interface FormularioUsuario extends Usuario {
  contrasena?: string;
}

export default function Usuarios() {
  const { isAdmin } = useAuth();
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [mostrarModal, setMostrarModal] = useState(false);
  const [mostrarModalContrasena, setMostrarModalContrasena] = useState(false);
  const [mostrarModalContrasenaRetiros, setMostrarModalContrasenaRetiros] = useState(false);
  const [usuarioEditar, setUsuarioEditar] = useState<Usuario | null>(null);
  const [usuarioCambiarPass, setUsuarioCambiarPass] = useState<Usuario | null>(null);
  const [nuevaContrasena, setNuevaContrasena] = useState("");
  const [confirmarContrasena, setConfirmarContrasena] = useState("");
  const [contrasenaRetiros, setContrasenaRetiros] = useState("");
  const [cargando, setCargando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: "success" | "error"; texto: string } | null>(null);

  const [formulario, setFormulario] = useState<FormularioUsuario>({
    nombre: "",
    apellido_pat: "",
    apellido_mat: "",
    rut: "",
    correo: "",
    rol: "cajero",
    contrasena: "",
  });

  useEffect(() => {
    cargarUsuarios();
  }, []);

  const cargarUsuarios = async () => {
    try {
      const lista = await invoke<Usuario[]>("obtener_usuarios");
      setUsuarios(lista);
    } catch (error) {
      mostrarMensaje("error", `Error al cargar usuarios: ${error}`);
    }
  };

  const usuariosFiltrados = usuarios.filter(
    (u) =>
      u.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
      u.apellido_pat.toLowerCase().includes(busqueda.toLowerCase()) ||
      u.apellido_mat.toLowerCase().includes(busqueda.toLowerCase()) ||
      u.correo.toLowerCase().includes(busqueda.toLowerCase()) ||
      u.rut.includes(busqueda)
  );

  const formatearRut = (valor: string) => {
    // Eliminar todo excepto números y K
    const limpio = valor.replace(/[^0-9kK]/g, '').toUpperCase();
    
    if (limpio.length === 0) return '';
    
    // Separar cuerpo y dígito verificador
    const cuerpo = limpio.slice(0, -1);
    const dv = limpio.slice(-1);
    
    if (cuerpo.length === 0) return dv;
    
    // Formatear cuerpo con puntos
    let cuerpoFormateado = '';
    let contador = 0;
    
    for (let i = cuerpo.length - 1; i >= 0; i--) {
      if (contador === 3) {
        cuerpoFormateado = '.' + cuerpoFormateado;
        contador = 0;
      }
      cuerpoFormateado = cuerpo[i] + cuerpoFormateado;
      contador++;
    }
    
    return `${cuerpoFormateado}-${dv}`;
  };

  const handleRutChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const valor = e.target.value;
    const formateado = formatearRut(valor);
    setFormulario({ ...formulario, rut: formateado });
  };

  const mostrarMensaje = (tipo: "success" | "error", texto: string) => {
    setMensaje({ tipo, texto });
    setTimeout(() => setMensaje(null), 4000);
  };

  const abrirModal = (usuario?: Usuario) => {
    if (usuario) {
      setUsuarioEditar(usuario);
      setFormulario({
        ...usuario,
        contrasena: "",
      });
    } else {
      setUsuarioEditar(null);
      setFormulario({
        nombre: "",
        apellido_pat: "",
        apellido_mat: "",
        rut: "",
        correo: "",
        rol: "cajero",
        contrasena: "",
      });
    }
    setMostrarModal(true);
  };

  const cerrarModal = () => {
    setMostrarModal(false);
    setUsuarioEditar(null);
  };

  const manejarSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCargando(true);

    try {
      if (usuarioEditar) {
        // Actualizar usuario
        await invoke("actualizar_usuario", {
          datos: {
            id: usuarioEditar.id,
            nombre: formulario.nombre,
            apellido_pat: formulario.apellido_pat,
            apellido_mat: formulario.apellido_mat,
            rut: formulario.rut,
            correo: formulario.correo,
          },
        });
        mostrarMensaje("success", "Usuario actualizado exitosamente");
      } else {
        // Crear nuevo usuario
        if (!formulario.contrasena) {
          mostrarMensaje("error", "La contraseña es requerida para crear un usuario");
          setCargando(false);
          return;
        }
        await invoke("registrar_usuario", {
          datos: {
            nombre: formulario.nombre,
            apellido_pat: formulario.apellido_pat,
            apellido_mat: formulario.apellido_mat,
            rut: formulario.rut,
            correo: formulario.correo,
            contrasena: formulario.contrasena,
            rol: formulario.rol,
          },
        });
        mostrarMensaje("success", "Usuario creado exitosamente");
      }
      await cargarUsuarios();
      cerrarModal();
    } catch (error) {
      mostrarMensaje("error", `Error al guardar usuario: ${error}`);
    } finally {
      setCargando(false);
    }
  };

  const cambiarContrasena = async (usuarioId: number) => {
    setUsuarioCambiarPass(usuarios.find(u => u.id === usuarioId) || null);
    setNuevaContrasena("");
    setConfirmarContrasena("");
    setMostrarModalContrasena(true);
  };

  const confirmarCambioContrasena = async () => {
    if (!usuarioCambiarPass) return;

    if (!nuevaContrasena || nuevaContrasena.length < 6) {
      mostrarMensaje("error", "La contraseña debe tener al menos 6 caracteres");
      return;
    }

    if (nuevaContrasena !== confirmarContrasena) {
      mostrarMensaje("error", "Las contraseñas no coinciden");
      return;
    }

    try {
      await invoke("cambiar_contrasena", {
        datos: {
          id: usuarioCambiarPass.id,
          contrasena_actual: "",
          contrasena_nueva: nuevaContrasena,
        },
      });
      mostrarMensaje("success", "Contraseña actualizada exitosamente");
      setMostrarModalContrasena(false);
      setNuevaContrasena("");
      setConfirmarContrasena("");
    } catch (error) {
      mostrarMensaje("error", `Error: ${error}`);
    }
  };

  const establecerContrasenaRetiros = async () => {
    if (!contrasenaRetiros || contrasenaRetiros.length < 4) {
      mostrarMensaje("error", "La contraseña debe tener al menos 4 caracteres");
      return;
    }

    try {
      setCargando(true);
      await invoke("establecer_contrasena_retiros", {
        contrasena: contrasenaRetiros,
      });
      mostrarMensaje("success", "Contraseña de retiros establecida exitosamente");
      setMostrarModalContrasenaRetiros(false);
      setNuevaContrasena("");
      setConfirmarContrasena("");
    } catch (error) {
      mostrarMensaje("error", `Error al cambiar contraseña: ${error}`);
    }
  };

  const totalUsuarios = usuarios.length;
  const administradores = usuarios.filter((u) => u.rol === "administrador").length;
  const cajeros = usuarios.filter((u) => u.rol === "cajero").length;

  return (
    <DashboardLayout>
      <div className="p-6">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-800">Usuarios</h1>
            <p className="text-gray-600 mt-1">Administra el equipo del sistema</p>
          </div>
          {isAdmin && (
            <div className="flex gap-3">
              <button
                onClick={() => setMostrarModalContrasenaRetiros(true)}
                className="bg-gradient-to-r from-amber-500 to-orange-600 text-white px-6 py-3 rounded-lg font-medium hover:from-amber-600 hover:to-orange-700 transition-all shadow-md hover:shadow-lg flex items-center gap-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
                Contraseña Retiros
              </button>
              <button
                onClick={() => abrirModal()}
                className="bg-gradient-to-r from-indigo-600 to-indigo-700 text-white px-6 py-3 rounded-lg font-medium hover:from-indigo-700 hover:to-indigo-800 transition-all shadow-md hover:shadow-lg flex items-center gap-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Agregar Usuario
              </button>
            </div>
          )}
        </div>

        {/* Mensaje de alerta */}
        {mensaje && (
          <div className={`mb-6 p-4 rounded-lg ${mensaje.tipo === 'success' ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
            <p className={`${mensaje.tipo === 'success' ? 'text-green-800' : 'text-red-800'}`}>{mensaje.texto}</p>
          </div>
        )}

        {/* Estadísticas */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-blue-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm font-medium">Total Usuarios</p>
                <p className="text-3xl font-bold text-gray-800 mt-2">{totalUsuarios}</p>
              </div>
              <div className="bg-blue-100 p-3 rounded-lg">
                <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-purple-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm font-medium">Administradores</p>
                <p className="text-3xl font-bold text-gray-800 mt-2">{administradores}</p>
              </div>
              <div className="bg-purple-100 p-3 rounded-lg">
                <svg className="w-8 h-8 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-green-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm font-medium">Cajeros</p>
                <p className="text-3xl font-bold text-gray-800 mt-2">{cajeros}</p>
              </div>
              <div className="bg-green-100 p-3 rounded-lg">
                <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Barra de búsqueda */}
        <div className="bg-white rounded-xl shadow-md p-4 mb-6">
          <div className="relative">
            <input
              type="text"
              placeholder="Buscar por nombre, correo o RUT..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
            <svg className="w-5 h-5 text-gray-400 absolute left-4 top-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>

        {/* Tabla de usuarios */}
        <div className="bg-white rounded-xl shadow-md overflow-hidden">
          <table className="w-full">
            <thead className="bg-gradient-to-r from-indigo-600 to-indigo-700 text-white">
              <tr>
                <th className="px-6 py-4 text-left text-sm font-semibold">Nombre Completo</th>
                <th className="px-6 py-4 text-left text-sm font-semibold">RUT</th>
                <th className="px-6 py-4 text-left text-sm font-semibold">Correo</th>
                <th className="px-6 py-4 text-left text-sm font-semibold">Rol</th>
                {isAdmin && <th className="px-6 py-4 text-center text-sm font-semibold">Acciones</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {usuariosFiltrados.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 5 : 4} className="px-6 py-8 text-center text-gray-500">
                    {busqueda ? "No se encontraron usuarios" : "No hay usuarios registrados"}
                  </td>
                </tr>
              ) : (
                usuariosFiltrados.map((usuario) => (
                  <tr key={usuario.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                      <p className="font-semibold text-gray-800">
                        {usuario.nombre} {usuario.apellido_pat} {usuario.apellido_mat}
                      </p>
                    </td>
                    <td className="px-6 py-4 text-gray-700">{usuario.rut}</td>
                    <td className="px-6 py-4 text-gray-700">{usuario.correo}</td>
                    <td className="px-6 py-4">
                      <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                        usuario.rol === "administrador"
                          ? "bg-purple-100 text-purple-800"
                          : "bg-green-100 text-green-800"
                      }`}>
                        {usuario.rol === "administrador" ? "Administrador" : "Cajero"}
                      </span>
                    </td>
                    {isAdmin && (
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => abrirModal(usuario)}
                            className="text-indigo-600 hover:text-indigo-800 p-2 hover:bg-indigo-50 rounded-lg transition-colors"
                            title="Editar"
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                          </button>
                          <button
                            onClick={() => usuario.id && cambiarContrasena(usuario.id)}
                            className="text-yellow-600 hover:text-yellow-800 p-2 hover:bg-yellow-50 rounded-lg transition-colors"
                            title="Cambiar contraseña"
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                            </svg>
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Modal */}
        {mostrarModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-gradient-to-r from-indigo-600 to-indigo-700 text-white px-6 py-4 rounded-t-2xl">
                <h2 className="text-2xl font-bold">
                  {usuarioEditar ? "Editar Usuario" : "Agregar Usuario"}
                </h2>
              </div>

              <form onSubmit={manejarSubmit} className="p-6 space-y-4">
                {/* Nombre */}
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Nombre
                    </label>
                    <input
                      type="text"
                      value={formulario.nombre}
                      onChange={(e) => setFormulario({ ...formulario, nombre: e.target.value })}
                      disabled={usuarioEditar?.correo === "admin@zenpos.cl"}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                      placeholder="Juan"
                      title={usuarioEditar?.correo === "admin@zenpos.cl" ? "No se puede modificar el nombre de la cuenta admin" : ""}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Apellido Paterno
                    </label>
                    <input
                      type="text"
                      value={formulario.apellido_pat}
                      onChange={(e) => setFormulario({ ...formulario, apellido_pat: e.target.value })}
                      disabled={usuarioEditar?.correo === "admin@zenpos.cl"}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                      placeholder="Pérez"
                      title={usuarioEditar?.correo === "admin@zenpos.cl" ? "No se puede modificar el apellido de la cuenta admin" : ""}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Apellido Materno
                    </label>
                    <input
                      type="text"
                      value={formulario.apellido_mat}
                      onChange={(e) => setFormulario({ ...formulario, apellido_mat: e.target.value })}
                      disabled={usuarioEditar?.correo === "admin@zenpos.cl"}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                      placeholder="García"
                      title={usuarioEditar?.correo === "admin@zenpos.cl" ? "No se puede modificar el apellido de la cuenta admin" : ""}
                    />
                  </div>
                </div>

                {/* RUT y Correo */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      RUT
                    </label>
                    <input
                      type="text"
                      value={formulario.rut}
                      onChange={handleRutChange}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                      placeholder="12.345.678-9"
                      maxLength={12}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Correo Electrónico
                    </label>
                    <input
                      type="email"
                      value={formulario.correo}
                      onChange={(e) => setFormulario({ ...formulario, correo: e.target.value })}
                      disabled={usuarioEditar?.correo === "admin@zenpos.cl"}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                      placeholder="usuario@zenpos.cl"
                      title={usuarioEditar?.correo === "admin@zenpos.cl" ? "No se puede modificar el correo de la cuenta admin" : ""}
                    />
                  </div>
                </div>

                {/* Rol */}
                {!usuarioEditar && (
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Rol
                    </label>
                    <select
                      value={formulario.rol}
                      onChange={(e) => setFormulario({ ...formulario, rol: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    >
                      <option value="cajero">Cajero</option>
                      <option value="administrador">Administrador</option>
                    </select>
                  </div>
                )}

                {/* Contraseña - solo al crear */}
                {!usuarioEditar && (
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Contraseña
                    </label>
                    <input
                      type="password"
                      value={formulario.contrasena}
                      onChange={(e) => setFormulario({ ...formulario, contrasena: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                      placeholder="Mínimo 6 caracteres"
                      minLength={6}
                    />
                  </div>
                )}

                {usuarioEditar && (
                  <>
                    {usuarioEditar.correo === "admin@zenpos.cl" && (
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                        <div className="flex items-start gap-2">
                          <svg className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <div className="text-sm text-blue-800">
                            <p className="font-semibold mb-1">Cuenta de Administrador del Sistema</p>
                            <p>Por seguridad, el nombre y correo de esta cuenta no pueden ser modificados. Solo puedes cambiar la contraseña usando el botón correspondiente.</p>
                          </div>
                        </div>
                      </div>
                    )}
                    {usuarioEditar.correo !== "admin@zenpos.cl" && (
                      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                        <p className="text-sm text-yellow-800">
                          <strong>Nota:</strong> Para cambiar la contraseña del usuario, usa el botón "Cambiar contraseña" en la tabla de usuarios.
                        </p>
                      </div>
                    )}
                  </>
                )}

                {/* Botones */}
                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={cerrarModal}
                    className="flex-1 px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={cargando}
                    className="flex-1 bg-gradient-to-r from-indigo-600 to-indigo-700 text-white px-6 py-3 rounded-lg font-medium hover:from-indigo-700 hover:to-indigo-800 transition-all disabled:opacity-50"
                  >
                    {cargando ? "Guardando..." : usuarioEditar ? "Actualizar" : "Crear Usuario"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal de Cambiar Contraseña */}
        {mostrarModalContrasena && usuarioCambiarPass && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
              <div className="p-6 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-bold text-gray-900">Cambiar Contraseña</h2>
                  <button
                    onClick={() => setMostrarModalContrasena(false)}
                    className="text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                <p className="text-sm text-gray-600 mt-2">
                  Usuario: <span className="font-semibold">{usuarioCambiarPass.nombre} {usuarioCambiarPass.apellido_pat}</span>
                </p>
              </div>

              <div className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Nueva Contraseña <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="password"
                    value={nuevaContrasena}
                    onChange={(e) => setNuevaContrasena(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    placeholder="Mínimo 6 caracteres"
                    autoFocus
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Confirmar Contraseña <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="password"
                    value={confirmarContrasena}
                    onChange={(e) => setConfirmarContrasena(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    placeholder="Repite la contraseña"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        confirmarCambioContrasena();
                      }
                    }}
                  />
                </div>

                {nuevaContrasena && confirmarContrasena && nuevaContrasena !== confirmarContrasena && (
                  <p className="text-sm text-red-600">
                    ⚠️ Las contraseñas no coinciden
                  </p>
                )}

                {nuevaContrasena && nuevaContrasena.length < 6 && (
                  <p className="text-sm text-orange-600">
                    ⚠️ La contraseña debe tener al menos 6 caracteres
                  </p>
                )}

                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setMostrarModalContrasena(false)}
                    className="flex-1 px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={confirmarCambioContrasena}
                    disabled={!nuevaContrasena || !confirmarContrasena || nuevaContrasena !== confirmarContrasena || nuevaContrasena.length < 6}
                    className="flex-1 bg-gradient-to-r from-indigo-600 to-indigo-700 text-white px-6 py-3 rounded-lg font-medium hover:from-indigo-700 hover:to-indigo-800 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Cambiar Contraseña
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal Contraseña de Retiros */}
        {mostrarModalContrasenaRetiros && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
              <div className="bg-gradient-to-r from-amber-500 to-orange-600 text-white px-6 py-4 rounded-t-2xl">
                <h2 className="text-xl font-bold">Establecer Contraseña de Retiros</h2>
                <p className="text-sm text-amber-50 mt-1">Esta contraseña será solicitada a los cajeros para acceder a Productos</p>
              </div>
              
              <div className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Nueva Contraseña
                  </label>
                  <input
                    type="password"
                    value={contrasenaRetiros}
                    onChange={(e) => setContrasenaRetiros(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                    placeholder="Mínimo 4 caracteres"
                  />
                </div>

                {contrasenaRetiros && contrasenaRetiros.length < 4 && (
                  <p className="text-sm text-orange-600">
                    ⚠️ La contraseña debe tener al menos 4 caracteres
                  </p>
                )}

                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setMostrarModalContrasenaRetiros(false);
                      setContrasenaRetiros("");
                    }}
                    className="flex-1 px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={establecerContrasenaRetiros}
                    disabled={!contrasenaRetiros || contrasenaRetiros.length < 4 || cargando}
                    className="flex-1 bg-gradient-to-r from-amber-500 to-orange-600 text-white px-6 py-3 rounded-lg font-medium hover:from-amber-600 hover:to-orange-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {cargando ? "Guardando..." : "Establecer Contraseña"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
