import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import DashboardLayout from "../components/DashboardLayout";
import { useAuth } from "../context/AuthContext";
import {
  PackageSearch,
  Scale,
  Plus,
  Edit2,
  Trash2,
  Search,
  AlertCircle,
  TrendingDown,
  XCircle,
  PencilRuler,
  Tag,
  Tags,
  BadgeDollarSign,
  Info,
  X,
  Check
} from "lucide-react";

interface Producto {
  id?: number;
  nombre: string;
  descripcion: string;
  precio: number;
  stock: number;
  stock_minimo: number;
  codigo_barra: string | null;
  serial: string | null;
  categoria_id: number | null;
  subcategoria_id: number | null;
  es_granel: boolean;
}

interface Categoria {
  id: number;
  nombre: string;
}

interface Subcategoria {
  id: number;
  nombre: string;
  categoria_id: number;
}

export default function Productos() {
  const { isAdmin } = useAuth();
  const [productos, setProductos] = useState<Producto[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [todasSubcategorias, setTodasSubcategorias] = useState<Subcategoria[]>([]);
  const [subcategorias, setSubcategorias] = useState<Subcategoria[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [mostrarModal, setMostrarModal] = useState(false);
  const [mostrarModalGranel, setMostrarModalGranel] = useState(false);
  const [productoEditar, setProductoEditar] = useState<Producto | null>(null);
  const [cargando, setCargando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: "success" | "error"; texto: string } | null>(null);
  const [vistaActual, setVistaActual] = useState<"normal" | "granel">("normal");

  // Control de acceso para cajeros
  const [autenticado, setAutenticado] = useState(isAdmin);
  const [mostrarModalAuth, setMostrarModalAuth] = useState(!isAdmin);
  const [contrasenaIngresada, setContrasenaIngresada] = useState("");
  const [intentandoAutenticar, setIntentandoAutenticar] = useState(false);

  // Estados para gestión de categorías en el modal
  const [modoCategoria, setModoCategoria] = useState<'seleccionar' | 'crear'>('seleccionar');
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState<number | null>(null);
  const [modoSubcategoria, setModoSubcategoria] = useState<'seleccionar' | 'crear'>('seleccionar');
  const [nuevaCategoria, setNuevaCategoria] = useState("");
  const [nuevaSubcategoria, setNuevaSubcategoria] = useState("");

  const [formulario, setFormulario] = useState<Producto>({
    nombre: "",
    descripcion: "",
    precio: "" as any,
    stock: "" as any,
    stock_minimo: 5,
    codigo_barra: "",
    serial: "",
    categoria_id: null,
    subcategoria_id: null,
    es_granel: false,
  });

  const [formularioGranel, setFormularioGranel] = useState({
    nombre: "",
    precio: "",
  });

  useEffect(() => {
    if (autenticado) {
      cargarProductos();
      cargarCategorias();
      cargarTodasSubcategorias();
    }
  }, [autenticado]);

  useEffect(() => {
    if (categoriaSeleccionada) {
      cargarSubcategorias(categoriaSeleccionada);
    } else {
      setSubcategorias([]);
    }
  }, [categoriaSeleccionada]);

  const verificarContrasena = async () => {
    try {
      setIntentandoAutenticar(true);
      const esValida = await invoke<boolean>("verificar_contrasena_retiros", {
        contrasena: contrasenaIngresada,
      });

      if (esValida) {
        setAutenticado(true);
        setMostrarModalAuth(false);
        setContrasenaIngresada("");
      } else {
        mostrarMensaje("error", "Contraseña incorrecta");
        setContrasenaIngresada("");
      }
    } catch (error) {
      mostrarMensaje("error", `Error: ${error}`);
    } finally {
      setIntentandoAutenticar(false);
    }
  };

  const cargarProductos = async () => {
    try {
      const lista = await invoke<Producto[]>("obtener_productos");
      setProductos(lista);
    } catch (error) {
      mostrarMensaje("error", `Error al cargar productos: ${error}`);
    }
  };

  const cargarCategorias = async () => {
    try {
      const lista = await invoke<Categoria[]>("obtener_categorias");
      setCategorias(lista);
    } catch (error) {
      console.error("Error al cargar categorías:", error);
    }
  };

  const cargarTodasSubcategorias = async () => {
    try {
      // Cargar todas las subcategorías para mostrar en la tabla
      const cats = await invoke<Categoria[]>("obtener_categorias");
      let todasSubs: Subcategoria[] = [];
      for (const cat of cats) {
        const subs = await invoke<Subcategoria[]>("obtener_subcategorias", { categoriaId: cat.id });
        todasSubs = [...todasSubs, ...subs];
      }
      setTodasSubcategorias(todasSubs);
    } catch (error) {
      console.error("Error al cargar subcategorías:", error);
    }
  };

  const cargarSubcategorias = async (categoriaId: number) => {
    try {
      const lista = await invoke<Subcategoria[]>("obtener_subcategorias", { categoriaId });
      setSubcategorias(lista);
    } catch (error) {
      console.error("Error al cargar subcategorías:", error);
    }
  };

  const crearCategoria = async () => {
    if (!nuevaCategoria.trim()) return;
    try {
      const id = await invoke<number>("crear_categoria", { nombre: nuevaCategoria });
      await cargarCategorias();
      await cargarTodasSubcategorias();
      setCategoriaSeleccionada(id);
      setFormulario({ ...formulario, categoria_id: id });
      setModoCategoria('seleccionar');
      setNuevaCategoria("");
      mostrarMensaje("success", "Categoría creada exitosamente");
    } catch (error) {
      mostrarMensaje("error", `Error al crear categoría: ${error}`);
    }
  };

  const crearSubcategoria = async () => {
    if (!nuevaSubcategoria.trim() || !categoriaSeleccionada) return;
    try {
      const id = await invoke<number>("crear_subcategoria", { 
        nombre: nuevaSubcategoria, 
        categoriaId: categoriaSeleccionada 
      });
      await cargarSubcategorias(categoriaSeleccionada);
      await cargarTodasSubcategorias();
      setFormulario({ ...formulario, subcategoria_id: id });
      setModoSubcategoria('seleccionar');
      setNuevaSubcategoria("");
      mostrarMensaje("success", "Subcategoría creada exitosamente");
    } catch (error) {
      mostrarMensaje("error", `Error al crear subcategoría: ${error}`);
    }
  };

  const productosFiltrados = productos.filter(
    (p) =>
      (vistaActual === "granel" ? p.es_granel : !p.es_granel) &&
      (p.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
      p.descripcion.toLowerCase().includes(busqueda.toLowerCase()) ||
      p.codigo_barra?.includes(busqueda))
  );

  const mostrarMensaje = (tipo: "success" | "error", texto: string) => {
    setMensaje({ tipo, texto });
    setTimeout(() => setMensaje(null), 4000);
  };

  const abrirModal = (producto?: Producto) => {
    if (producto) {
      setProductoEditar(producto);
      setFormulario(producto);
      setCategoriaSeleccionada(producto.categoria_id);
      if (producto.categoria_id) {
        cargarSubcategorias(producto.categoria_id);
      }
    } else {
      setProductoEditar(null);
      setFormulario({
        nombre: "",
        descripcion: "",
        precio: "" as any,
        stock: "" as any,
        stock_minimo: 5,
        codigo_barra: "",
        serial: "",
        categoria_id: null,
        subcategoria_id: null,
        es_granel: false,
      });
      setCategoriaSeleccionada(null);
      setSubcategorias([]);
    }
    setModoCategoria('seleccionar');
    setModoSubcategoria('seleccionar');
    setNuevaCategoria("");
    setNuevaSubcategoria("");
    setMostrarModal(true);
  };

  const cerrarModal = () => {
    setMostrarModal(false);
    setProductoEditar(null);
    setModoCategoria('seleccionar');
    setModoSubcategoria('seleccionar');
  };

  const abrirModalGranel = (producto?: Producto) => {
    if (producto) {
      setProductoEditar(producto);
      setFormularioGranel({
        nombre: producto.nombre,
        precio: producto.precio.toString(),
      });
    } else {
      setProductoEditar(null);
      setFormularioGranel({
        nombre: "",
        precio: "",
      });
    }
    setMostrarModalGranel(true);
  };

  const cerrarModalGranel = () => {
    setMostrarModalGranel(false);
    setProductoEditar(null);
  };

  const manejarSubmitGranel = async (e: React.FormEvent) => {
    e.preventDefault();
    setCargando(true);

    try {
      const productoGranel: Producto = {
        id: productoEditar?.id,
        nombre: formularioGranel.nombre,
        descripcion: "Producto a granel (por kg)",
        precio: parseFloat(formularioGranel.precio) || 0,
        stock: 0,
        stock_minimo: 0,
        codigo_barra: null,
        serial: null,
        categoria_id: null,
        subcategoria_id: null,
        es_granel: true,
      };

      if (productoEditar) {
        await invoke("actualizar_producto", { producto: productoGranel });
        mostrarMensaje("success", "Producto a granel actualizado exitosamente");
      } else {
        await invoke("agregar_producto", { producto: productoGranel });
        mostrarMensaje("success", "Producto a granel agregado exitosamente");
      }
      await cargarProductos();
      cerrarModalGranel();
    } catch (error) {
      mostrarMensaje("error", `Error al guardar producto a granel: ${error}`);
    } finally {
      setCargando(false);
    }
  };

  const manejarSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCargando(true);

    try {
      if (productoEditar) {
        await invoke("actualizar_producto", {
          producto: { ...formulario, id: productoEditar.id },
        });
        mostrarMensaje("success", "Producto actualizado exitosamente");
      } else {
        await invoke("agregar_producto", { producto: formulario });
        mostrarMensaje("success", "Producto agregado exitosamente");
      }
      await cargarProductos();
      cerrarModal();
    } catch (error) {
      mostrarMensaje("error", `Error al guardar producto: ${error}`);
    } finally {
      setCargando(false);
    }
  };

  const eliminarProducto = async (id: number) => {
    if (!window.confirm("¿Está seguro de eliminar este producto?")) return;

    try {
      await invoke("eliminar_producto", { id });
      mostrarMensaje("success", "Producto eliminado exitosamente");
      await cargarProductos();
    } catch (error) {
      mostrarMensaje("error", `Error al eliminar producto: ${error}`);
    }
  };

  const obtenerNombreCategoria = (categoriaId: number | null) => {
    if (!categoriaId) return "-";
    const categoria = categorias.find(c => c.id === categoriaId);
    return categoria?.nombre || "-";
  };

  const obtenerNombreSubcategoria = (subcategoriaId: number | null) => {
    if (!subcategoriaId) return "-";
    const subcategoria = todasSubcategorias.find(s => s.id === subcategoriaId);
    return subcategoria?.nombre || "-";
  };

  const totalProductos = productos.length;
  const stockTotal = productos.reduce((sum, p) => sum + p.stock, 0);
  const stockBajo = productos.filter((p) => p.stock > 0 && p.stock <= 10).length;
  const sinStock = productos.filter((p) => p.stock === 0).length;

  return (
    <DashboardLayout>
      {/* Modal de Autenticación para Cajeros */}
      {mostrarModalAuth && !isAdmin && (
        <div className="fixed inset-0 bg-black bg-opacity-60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="bg-gradient-to-r from-amber-500 to-orange-600 text-white px-6 py-5 rounded-t-2xl flex items-center gap-3">
              <div className="bg-white/20 p-2 rounded-lg">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <div>
                <h2 className="text-xl font-bold">Acceso Restringido</h2>
                <p className="text-sm text-amber-50">Ingrese la contraseña de retiros</p>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                <p className="text-sm text-amber-800">
                  <strong>Nota:</strong> Necesita autorización del administrador para acceder a esta sección.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Contraseña de Retiros
                </label>
                <input
                  type="password"
                  autoFocus
                  value={contrasenaIngresada}
                  onChange={(e) => setContrasenaIngresada(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      verificarContrasena();
                    }
                  }}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all"
                  placeholder="Ingrese la contraseña"
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => window.history.back()}
                  className="flex-1 px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-xl font-semibold hover:bg-gray-50 transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={verificarContrasena}
                  disabled={intentandoAutenticar}
                  className="flex-1 bg-gradient-to-r from-amber-500 to-orange-600 text-white px-6 py-3 rounded-xl font-semibold hover:from-amber-600 hover:to-orange-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {intentandoAutenticar ? (
                    <>
                      <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Verificando...
                    </>
                  ) : (
                    <>
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      Verificar
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {autenticado && (
      <div className="p-4 md:p-6 max-w-[2000px] mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-800">Productos</h1>
            <p className="text-gray-600 mt-1">Gestiona tu inventario de productos</p>
          </div>
          {isAdmin && (
            <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
              <button
                onClick={() => abrirModalGranel()}
                className="bg-gradient-to-r from-amber-500 to-orange-600 text-white px-6 py-3 rounded-lg font-medium hover:from-amber-600 hover:to-orange-700 transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 w-full sm:w-auto"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
                </svg>
                Producto a Granel (kg)
              </button>
              <button
                onClick={() => abrirModal()}
                className="bg-gradient-to-r from-indigo-600 to-indigo-700 text-white px-6 py-3 rounded-lg font-medium hover:from-indigo-700 hover:to-indigo-800 transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 w-full sm:w-auto"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Agregar Producto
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
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-blue-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm font-medium">Total Productos</p>
                <p className="text-3xl font-bold text-gray-800 mt-2">{totalProductos}</p>
              </div>
              <div className="bg-blue-100 p-3 rounded-lg">
                <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                </svg>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-green-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm font-medium">Stock Total</p>
                <p className="text-3xl font-bold text-gray-800 mt-2">{stockTotal}</p>
              </div>
              <div className="bg-green-100 p-3 rounded-lg">
                <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-yellow-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm font-medium">Stock Bajo</p>
                <p className="text-3xl font-bold text-gray-800 mt-2">{stockBajo}</p>
              </div>
              <div className="bg-yellow-100 p-3 rounded-lg">
                <svg className="w-8 h-8 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-red-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm font-medium">Sin Stock</p>
                <p className="text-3xl font-bold text-gray-800 mt-2">{sinStock}</p>
              </div>
              <div className="bg-red-100 p-3 rounded-lg">
                <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs de vista */}
        <div className="bg-white rounded-xl shadow-md p-2 mb-6">
          <div className="flex gap-2">
            <button
              onClick={() => setVistaActual("normal")}
              className={`flex-1 px-4 py-3 rounded-lg font-medium transition-all flex items-center justify-center gap-2 ${
                vistaActual === "normal"
                  ? "bg-indigo-600 text-white shadow-md"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
              </svg>
              Productos Normales
              <span className={`px-2 py-0.5 rounded-full text-xs ${vistaActual === "normal" ? "bg-white/20" : "bg-indigo-100 text-indigo-800"}`}>
                {productos.filter(p => !p.es_granel).length}
              </span>
            </button>
            <button
              onClick={() => setVistaActual("granel")}
              className={`flex-1 px-4 py-3 rounded-lg font-medium transition-all flex items-center justify-center gap-2 ${
                vistaActual === "granel"
                  ? "bg-amber-500 text-white shadow-md"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
              </svg>
              Productos a Granel (kg)
              <span className={`px-2 py-0.5 rounded-full text-xs ${vistaActual === "granel" ? "bg-white/20" : "bg-amber-100 text-amber-800"}`}>
                {productos.filter(p => p.es_granel).length}
              </span>
            </button>
          </div>
        </div>

        {/* Barra de búsqueda */}
        <div className="bg-white rounded-xl shadow-md p-4 mb-6">
          <div className="relative">
            <input
              type="text"
              placeholder="Buscar por nombre, descripción o código de barras..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
            <svg className="w-5 h-5 text-gray-400 absolute left-4 top-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>

        {/* Tabla de productos */}
        <div className="bg-white rounded-xl shadow-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px]">
              <thead className={`bg-gradient-to-r ${vistaActual === "granel" ? "from-amber-500 to-orange-600" : "from-indigo-600 to-indigo-700"} text-white`}>
                <tr>
                  <th className="px-4 md:px-6 py-4 text-left text-sm font-semibold">Producto</th>
                  {vistaActual === "normal" && (
                    <>
                      <th className="px-4 md:px-6 py-4 text-left text-sm font-semibold">Código</th>
                      <th className="px-4 md:px-6 py-4 text-left text-sm font-semibold">Categoría</th>
                      <th className="px-4 md:px-6 py-4 text-left text-sm font-semibold">Subcategoría</th>
                    </>
                  )}
                  <th className="px-4 md:px-6 py-4 text-left text-sm font-semibold">
                    {vistaActual === "granel" ? "Precio por Kg" : "Precio"}
                  </th>
                  {vistaActual === "normal" && (
                    <th className="px-4 md:px-6 py-4 text-left text-sm font-semibold">Stock</th>
                  )}
                  {isAdmin && <th className="px-4 md:px-6 py-4 text-center text-sm font-semibold">Acciones</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {productosFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={isAdmin ? (vistaActual === "granel" ? 3 : 7) : (vistaActual === "granel" ? 2 : 6)} className="px-6 py-8 text-center text-gray-500">
                      {busqueda ? "No se encontraron productos" : vistaActual === "granel" ? "No hay productos a granel registrados" : "No hay productos registrados"}
                    </td>
                  </tr>
                ) : (
                  productosFiltrados.map((producto) => (
                    <tr key={producto.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 md:px-6 py-4">
                        <div className="flex items-center gap-3">
                          {vistaActual === "granel" && (
                            <div className="bg-amber-100 p-2 rounded-lg">
                              <svg className="w-5 h-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
                              </svg>
                            </div>
                          )}
                          <div>
                            <p className="font-semibold text-gray-800">{producto.nombre}</p>
                            <p className="text-sm text-gray-600">{producto.descripcion}</p>
                          </div>
                        </div>
                      </td>
                      {vistaActual === "normal" && (
                        <>
                          <td className="px-4 md:px-6 py-4 text-gray-700">{producto.codigo_barra || "-"}</td>
                          <td className="px-4 md:px-6 py-4 text-gray-700">{obtenerNombreCategoria(producto.categoria_id)}</td>
                          <td className="px-4 md:px-6 py-4 text-gray-700">{obtenerNombreSubcategoria(producto.subcategoria_id)}</td>
                        </>
                      )}
                      <td className="px-4 md:px-6 py-4 font-semibold text-gray-800">
                        ${producto.precio.toLocaleString("es-CL")}{vistaActual === "granel" && "/kg"}
                      </td>
                      {vistaActual === "normal" && (
                        <td className="px-4 md:px-6 py-4">
                          <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                            producto.stock === 0
                              ? "bg-red-100 text-red-800"
                              : producto.stock <= 10
                              ? "bg-yellow-100 text-yellow-800"
                              : "bg-green-100 text-green-800"
                          }`}>
                            {producto.stock} unidades
                          </span>
                        </td>
                      )}
                      {isAdmin && (
                        <td className="px-4 md:px-6 py-4">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => vistaActual === "granel" ? abrirModalGranel(producto) : abrirModal(producto)}
                              className={`${vistaActual === "granel" ? "text-amber-600 hover:text-amber-800 hover:bg-amber-50" : "text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50"} p-2 rounded-lg transition-colors`}
                              title="Editar"
                            >
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                              </svg>
                            </button>
                            <button
                              onClick={() => producto.id && eliminarProducto(producto.id)}
                              className="text-red-600 hover:text-red-800 p-2 hover:bg-red-50 rounded-lg transition-colors"
                              title="Eliminar"
                            >
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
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
        </div>

        {/* Modal */}
        {mostrarModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl my-8 animate-in fade-in zoom-in duration-200">
              <div className="sticky top-0 bg-white border-b border-slate-100 px-6 md:px-8 py-5 rounded-t-3xl flex items-center justify-between z-10">
                <div className="flex items-center gap-4">
                  <div className="bg-indigo-50 p-3 rounded-2xl">
                    {productoEditar ? (
                       <Edit2 className="text-indigo-600" size={24} />
                    ) : (
                       <Plus className="text-indigo-600" size={24} />
                    )}
                  </div>
                  <div>
                    <h2 className="text-xl md:text-2xl font-black text-slate-800">
                      {productoEditar ? "Editar Producto" : "Nuevo Producto"}
                    </h2>
                    <p className="text-sm text-slate-500 font-medium mt-1">Completa o actualiza la información del artículo</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={cerrarModal}
                  className="text-slate-400 hover:text-slate-700 bg-slate-50 hover:bg-slate-100 p-2.5 rounded-full transition-all"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={manejarSubmit} className="p-6 md:p-8 space-y-8 max-h-[calc(90vh-100px)] overflow-y-auto bg-slate-50/50 rounded-b-3xl">
                {/* Información básica */}
                <div className="bg-white border border-slate-100 shadow-sm rounded-2xl p-6 md:p-8 space-y-5 relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-50 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none"></div>
                  <h3 className="text-lg font-bold text-slate-800 flex items-center gap-3 relative z-10 border-b border-slate-100 pb-4">
                    <div className="bg-indigo-100 p-2 rounded-xl text-indigo-600">
                      <Info size={18} />
                    </div>
                    Información Básica
                  </h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative z-10 pt-2">
                    {/* Nombre */}
                    <div className="md:col-span-2">
                      <label className="block text-sm font-bold text-slate-700 mb-2">
                        Nombre del Producto <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={formulario.nombre}
                        onChange={(e) => setFormulario({ ...formulario, nombre: e.target.value })}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all outline-none font-medium text-slate-700"
                        placeholder="Ej: Coca-Cola 1.5L"
                      />
                    </div>

                    {/* Descripción */}
                    <div className="md:col-span-2">
                      <label className="block text-sm font-bold text-slate-700 mb-2">
                        Descripción
                      </label>
                      <textarea
                        value={formulario.descripcion}
                        onChange={(e) => setFormulario({ ...formulario, descripcion: e.target.value })}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all outline-none resize-none font-medium text-slate-700"
                        rows={3}
                        placeholder="Ej: Bebida gaseosa sabor cola, envase desechable (Opcional)"
                      />
                    </div>
                  </div>
                </div>

                {/* Precio y Stock */}
                <div className="bg-white border border-slate-100 shadow-sm rounded-2xl p-6 md:p-8 space-y-5 relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-50 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none"></div>
                  <h3 className="text-lg font-bold text-slate-800 flex items-center gap-3 relative z-10 border-b border-slate-100 pb-4">
                    <div className="bg-emerald-100 p-2 rounded-xl text-emerald-600">
                      <BadgeDollarSign size={18} />
                    </div>
                    Precio e Inventario
                  </h3>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 relative z-10 pt-2">
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-2">
                        Precio Unitario <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <span className="absolute left-4 top-3.5 text-slate-400 font-bold">$</span>
                        <input
                          type="number"
                          required
                          min="0"
                          step="0.01"
                          value={formulario.precio}
                          onChange={(e) => setFormulario({ ...formulario, precio: e.target.value === "" ? "" as any : parseFloat(e.target.value) })}
                          className="w-full pl-8 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all outline-none font-bold text-slate-700"
                          placeholder="0"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-2">
                        Stock Actual <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="number"
                        required
                        min="0"
                        value={formulario.stock}
                        onChange={(e) => setFormulario({ ...formulario, stock: e.target.value === "" ? "" as any : parseInt(e.target.value) })}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all outline-none font-bold text-slate-700"
                        placeholder="0"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
                        Aviso Stock Mín. <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="number"
                        required
                        min="0"
                        value={formulario.stock_minimo}
                        onChange={(e) => setFormulario({ ...formulario, stock_minimo: parseInt(e.target.value) })}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all outline-none font-bold text-slate-700"
                        placeholder="5"
                      />
                      <p className="mt-2 text-xs font-medium text-slate-400 flex items-center gap-1">
                        <AlertCircle size={12} className="text-amber-500" />
                        Alerta en dashboard
                      </p>
                    </div>
                  </div>
                </div>

                {/* Categoría */}
                <div className="bg-white border border-slate-100 shadow-sm rounded-2xl p-6 md:p-8 space-y-5 relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-amber-50 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none"></div>
                  <h3 className="text-lg font-bold text-slate-800 flex items-center gap-3 relative z-10 border-b border-slate-100 pb-4">
                    <div className="bg-amber-100 p-2 rounded-xl text-amber-600">
                      <Tags size={18} />
                    </div>
                    Categorización
                  </h3>
                  
                  <div className="flex flex-wrap gap-3 mb-4">
                    <button
                      type="button"
                      onClick={() => setModoCategoria('seleccionar')}
                      className={`flex-1 sm:flex-none px-5 py-3 rounded-xl font-bold transition-all ${
                        modoCategoria === 'seleccionar'
                          ? 'bg-amber-500 text-white shadow-md shadow-amber-500/30'
                          : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
                      }`}
                    >
                      <span className="flex items-center justify-center gap-2">
                         <Search size={18} />
                         Seleccionar Categoría
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setModoCategoria('crear')}
                      className={`flex-1 sm:flex-none px-5 py-3 rounded-xl font-bold transition-all ${
                        modoCategoria === 'crear'
                          ? 'bg-amber-500 text-white shadow-md shadow-amber-500/30'
                          : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
                      }`}
                    >
                      <span className="flex items-center justify-center gap-2">
                         <Plus size={18} />
                         Nueva Categoría
                      </span>
                    </button>
                  </div>
                  
                  {modoCategoria === 'seleccionar' ? (
                    <div>
                      <select
                        value={categoriaSeleccionada || ""}
                        onChange={(e) => {
                          const val = e.target.value ? Number(e.target.value) : null;
                          setCategoriaSeleccionada(val);
                          setFormulario({ ...formulario, categoria_id: val, subcategoria_id: null });
                        }}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all outline-none font-medium text-slate-700"
                      >
                        <option value="">-- Sin categoría --</option>
                        {categorias.map((c) => (
                          <option key={c.id} value={c.id}>{c.nombre}</option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={nuevaCategoria}
                        onChange={(e) => setNuevaCategoria(e.target.value)}
                        placeholder="Nombre de la nueva categoría"
                        className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all outline-none font-medium text-slate-700"
                      />
                      <button
                        type="button"
                        onClick={crearCategoria}
                        className="bg-amber-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-amber-700 transition-colors shadow-md hover:shadow-lg flex items-center justify-center gap-2 whitespace-nowrap"
                      >
                         <Check size={18} />
                         Crear
                      </button>
                    </div>
                  )}
                </div>

                {/* Subcategoría */}
                {categoriaSeleccionada && (
                  <div className="bg-white border border-slate-100 shadow-sm rounded-2xl p-6 md:p-8 space-y-5 relative overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-sky-50 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none"></div>
                    <h3 className="text-lg font-bold text-slate-800 flex items-center gap-3 relative z-10 border-b border-slate-100 pb-4">
                      <div className="bg-sky-100 p-2 rounded-xl text-sky-600">
                        <Tag size={18} />
                      </div>
                      Subcategoría
                    </h3>
                    
                    <div className="flex flex-wrap gap-3 mb-4 mt-2">
                      <button
                        type="button"
                        onClick={() => setModoSubcategoria('seleccionar')}
                        className={`flex-1 sm:flex-none px-5 py-2.5 rounded-xl font-bold transition-all text-sm ${
                          modoSubcategoria === 'seleccionar'
                            ? 'bg-sky-500 text-white shadow-md shadow-sky-500/30'
                            : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
                        }`}
                      >
                       <span className="flex items-center justify-center gap-2">
                         <Search size={16} /> Seleccionar
                       </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setModoSubcategoria('crear')}
                        className={`flex-1 sm:flex-none px-5 py-2.5 rounded-xl font-bold transition-all text-sm ${
                          modoSubcategoria === 'crear'
                            ? 'bg-sky-500 text-white shadow-md shadow-sky-500/30'
                            : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
                        }`}
                      >
                       <span className="flex items-center justify-center gap-2">
                         <Plus size={16} /> Crear Nueva
                       </span>
                      </button>
                    </div>

                    {modoSubcategoria === 'seleccionar' ? (
                      <select
                        value={formulario.subcategoria_id || ''}
                        onChange={(e) => {
                          const val = e.target.value ? parseInt(e.target.value) : null;
                          setFormulario({ ...formulario, subcategoria_id: val });
                        }}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all outline-none font-medium text-slate-700"
                      >
                        <option value="">Sin subcategoría</option>
                        {subcategorias.map((sub) => (
                          <option key={sub.id} value={sub.id}>
                            {sub.nombre}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={nuevaSubcategoria}
                          onChange={(e) => setNuevaSubcategoria(e.target.value)}
                          placeholder="Nombre de la nueva subcategoría"
                          className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all outline-none font-medium text-slate-700"
                        />
                        <button
                          type="button"
                          onClick={crearSubcategoria}
                          className="bg-sky-600 text-white px-6 py-3 rounded-xl font-medium hover:bg-sky-700 transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 whitespace-nowrap"
                        >
                           <Check size={18} />
                           Crear
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Códigos */}
                <div className="bg-white border border-slate-100 shadow-sm rounded-2xl p-6 md:p-8 space-y-5 relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-slate-100 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none"></div>
                  <h3 className="text-lg font-bold text-slate-800 flex items-center gap-3 relative z-10 border-b border-slate-100 pb-4">
                    <div className="bg-slate-200 p-2 rounded-xl text-slate-700">
                      <PencilRuler size={18} />
                    </div>
                    Identificadores <span className="text-sm font-medium text-slate-400 font-normal">(Opcional)</span>
                  </h3>
                  
                  <div className="grid grid-cols-1 gap-6 relative z-10 pt-2">
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-2">
                        Código de Barras
                      </label>
                      <input
                        type="text"
                        value={formulario.codigo_barra || ""}
                        onChange={(e) => setFormulario({ ...formulario, codigo_barra: e.target.value })}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all outline-none font-medium text-slate-700"
                        placeholder="Ej: 7801234567890"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-6 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={cerrarModal}
                    className="px-6 py-3 border-2 border-slate-200 text-slate-600 rounded-xl font-bold hover:bg-slate-50 hover:text-slate-800 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={cargando}
                    className="bg-indigo-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-indigo-700 transition-colors shadow-md shadow-indigo-600/30 disabled:opacity-70 flex items-center justify-center gap-2"
                  >
                    {cargando ? (
                      <span className="flex items-center gap-2">
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        Guardando...
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <Check size={18} />
                        {productoEditar ? "Guardar Cambios" : "Guardar Producto"}
                      </span>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal Producto a Granel */}
        {mostrarModalGranel && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl my-8 animate-in fade-in zoom-in duration-200">
              <div className="sticky top-0 bg-white border-b border-slate-100 px-6 md:px-8 py-5 rounded-t-3xl flex items-center justify-between z-10">
                <div className="flex items-center gap-4">
                  <div className="bg-amber-50 p-3 rounded-2xl">
                    <Scale className="text-amber-600" size={24} />
                  </div>
                  <div>
                    <h2 className="text-xl md:text-2xl font-black text-slate-800">
                      {productoEditar ? "Editar Producto a Granel" : "Nuevo Producto a Granel"}
                    </h2>
                    <p className="text-sm text-slate-500 font-medium mt-1">Productos pesados (Frutas, Verduras, Pan, etc.)</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={cerrarModalGranel}
                  className="text-slate-400 hover:text-slate-700 bg-slate-50 hover:bg-slate-100 p-2.5 rounded-full transition-all"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={manejarSubmitGranel} className="p-6 md:p-8 space-y-8 max-h-[calc(90vh-100px)] overflow-y-auto bg-slate-50/50 rounded-b-3xl">
                {/* Información del producto a granel */}
                <div className="bg-white border border-slate-100 shadow-sm rounded-2xl p-6 md:p-8 space-y-5 relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-amber-50 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none"></div>
                  <div className="flex items-center gap-2 text-amber-600 bg-amber-50 p-4 rounded-xl relative z-10 border border-amber-100">
                    <Info size={20} />
                    <span className="text-sm font-medium">Los productos a granel se venden por kilogramo</span>
                  </div>
                  
                  {/* Nombre */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Nombre del Producto <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formularioGranel.nombre}
                      onChange={(e) => setFormularioGranel({ ...formularioGranel, nombre: e.target.value })}
                      className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all"
                      placeholder="Ej: Manzana Fuji, Queso Gouda"
                    />
                  </div>

                  {/* Precio por Kg */}
                  <div className="md:col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-2">
                      Precio por Kilogramo (CLP) <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-3.5 text-slate-400 font-bold">$</span>
                      <input
                        type="number"
                        required
                        min="0"
                        step="1"
                        value={formularioGranel.precio}
                        onChange={(e) => setFormularioGranel({ ...formularioGranel, precio: e.target.value })}
                        className="w-full pl-8 pr-16 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all outline-none font-bold text-slate-700"
                        placeholder="0"
                      />
                      <span className="absolute right-4 top-3.5 text-slate-400 font-bold">/kg</span>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-6 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={cerrarModalGranel}
                    className="px-6 py-3 border-2 border-slate-200 text-slate-600 rounded-xl font-bold hover:bg-slate-50 hover:text-slate-800 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={cargando}
                    className="bg-amber-500 text-white px-8 py-3 rounded-xl font-bold hover:bg-amber-600 transition-colors shadow-md shadow-amber-500/30 disabled:opacity-70 flex items-center justify-center gap-2"
                  >
                    {cargando ? (
                      <span className="flex items-center gap-2">
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        Guardando...
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <Check size={18} />
                        {productoEditar ? "Guardar Cambios" : "Guardar Producto"}
                      </span>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
      )}
    </DashboardLayout>
  );
}
