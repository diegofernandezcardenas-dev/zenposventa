import { useState, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import DashboardLayout from "../components/DashboardLayout";
import { useAuth } from "../context/AuthContext";

interface Producto {
  id: number;
  nombre: string;
  descripcion: string;
  precio: number;
  stock: number;
  codigo_barra: string | null;
  categoria: string | null;
  es_granel: boolean;
}

interface ItemCarrito {
  producto: Producto;
  cantidad: number;
  subtotal: number;
  pesoGramos?: number; // Para productos a granel
}

export default function VentasFalsas() {
  const { usuario, isAdmin } = useAuth();
  const [productos, setProductos] = useState<Producto[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [carrito, setCarrito] = useState<ItemCarrito[]>([]);
  const [motivo, setMotivo] = useState("");
  const [cargando, setCargando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: "success" | "error"; texto: string } | null>(null);
  const inputBusquedaRef = useRef<HTMLInputElement>(null);

  // Control de acceso para cajeros
  const [autenticado, setAutenticado] = useState(isAdmin);
  const [mostrarModalAuth, setMostrarModalAuth] = useState(!isAdmin);
  const [contrasenaIngresada, setContrasenaIngresada] = useState("");
  const [intentandoAutenticar, setIntentandoAutenticar] = useState(false);

  // Estados para modal de producto a granel
  const [mostrarModalGranel, setMostrarModalGranel] = useState(false);
  const [productoGranelSeleccionado, setProductoGranelSeleccionado] = useState<Producto | null>(null);
  const [pesoGranel, setPesoGranel] = useState<string>("");
  const [unidadPeso, setUnidadPeso] = useState<"g" | "kg">("g");

  useEffect(() => {
    if (autenticado) {
      cargarProductos();
      if (inputBusquedaRef.current) {
        inputBusquedaRef.current.focus();
      }
    }
  }, [autenticado]);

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

  const mostrarMensaje = (tipo: "success" | "error", texto: string) => {
    setMensaje({ tipo, texto });
    setTimeout(() => setMensaje(null), 3000);
  };

  const cargarProductos = async () => {
    try {
      const listaProductos = await invoke<Producto[]>("obtener_productos");
      setProductos(listaProductos);
    } catch (error) {
      console.error("Error al cargar productos:", error);
    }
  };

  const productosFiltrados = productos.filter(
    (p) =>
      p.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
      p.codigo_barra?.includes(busqueda) ||
      p.categoria?.toLowerCase().includes(busqueda.toLowerCase())
  );

  const manejarBusqueda = (e: React.ChangeEvent<HTMLInputElement>) => {
    setBusqueda(e.target.value);
  };

  const manejarEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && busqueda.trim()) {
      const productoExacto = productos.find(
        p => p.codigo_barra === busqueda.trim()
      );

      if (productoExacto) {
        agregarAlCarrito(productoExacto);
        setBusqueda("");
        return;
      }

      if (productosFiltrados.length === 1) {
        agregarAlCarrito(productosFiltrados[0]);
        setBusqueda("");
      }
    }
  };

  const agregarAlCarrito = (producto: Producto) => {
    // Si es producto a granel, abrir modal para ingresar peso
    if (producto.es_granel) {
      setProductoGranelSeleccionado(producto);
      setPesoGranel("");
      setUnidadPeso("g");
      setMostrarModalGranel(true);
      return;
    }

    // Solo verificar stock si NO es producto a granel
    if (!producto.es_granel && producto.stock <= 0) {
      setMensaje({ tipo: "error", texto: "Producto sin stock" });
      setTimeout(() => setMensaje(null), 3000);
      return;
    }

    const itemExistente = carrito.find((item) => item.producto.id === producto.id);

    if (itemExistente) {
      // Solo verificar stock si NO es producto a granel
      if (!producto.es_granel && itemExistente.cantidad >= producto.stock) {
        setMensaje({ tipo: "error", texto: "No hay suficiente stock" });
        setTimeout(() => setMensaje(null), 3000);
        return;
      }

      setCarrito(
        carrito.map((item) =>
          item.producto.id === producto.id
            ? {
                ...item,
                cantidad: item.cantidad + 1,
                subtotal: (item.cantidad + 1) * producto.precio,
              }
            : item
        )
      );
    } else {
      setCarrito([
        ...carrito,
        {
          producto,
          cantidad: 1,
          subtotal: producto.precio,
        },
      ]);
    }
  };

  // Agregar producto a granel al carrito con peso específico
  const agregarGranelAlCarrito = () => {
    if (!productoGranelSeleccionado || !pesoGranel) return;

    const pesoNumero = parseFloat(pesoGranel);
    if (isNaN(pesoNumero) || pesoNumero <= 0) {
      setMensaje({ tipo: "error", texto: "Ingrese un peso válido" });
      setTimeout(() => setMensaje(null), 3000);
      return;
    }

    // Convertir a kg para calcular el precio
    const pesoEnKg = unidadPeso === "g" ? pesoNumero / 1000 : pesoNumero;
    const pesoEnGramos = unidadPeso === "g" ? pesoNumero : pesoNumero * 1000;
    const subtotal = pesoEnKg * productoGranelSeleccionado.precio;

    // Para productos a granel, cada entrada es única (no se acumulan)
    const itemGranel: ItemCarrito = {
      producto: productoGranelSeleccionado,
      cantidad: pesoEnKg, // Guardamos en kg como "cantidad"
      subtotal: Math.round(subtotal), // Redondear a pesos enteros
      pesoGramos: pesoEnGramos,
    };

    setCarrito([...carrito, itemGranel]);
    setMostrarModalGranel(false);
    setProductoGranelSeleccionado(null);
    setPesoGranel("");
  };

  const modificarCantidad = (productoId: number, nuevaCantidad: number) => {
    const item = carrito.find((i) => i.producto.id === productoId);
    
    if (!item) return;

    if (nuevaCantidad <= 0) {
      setCarrito(carrito.filter((i) => i.producto.id !== productoId));
      return;
    }

    // Solo verificar stock si NO es producto a granel
    if (!item.producto.es_granel && nuevaCantidad > item.producto.stock) {
      setMensaje({ tipo: "error", texto: "No hay suficiente stock" });
      setTimeout(() => setMensaje(null), 3000);
      return;
    }

    setCarrito(
      carrito.map((i) =>
        i.producto.id === productoId
          ? {
              ...i,
              cantidad: nuevaCantidad,
              subtotal: nuevaCantidad * i.producto.precio,
            }
          : i
      )
    );
  };

  const eliminarDelCarrito = (productoId: number) => {
    setCarrito(carrito.filter((item) => item.producto.id !== productoId));
  };

  const calcularTotal = () => {
    return carrito.reduce((total, item) => total + item.subtotal, 0);
  };

  const procesarVentaFalsa = async () => {
    if (carrito.length === 0) {
      setMensaje({ tipo: "error", texto: "El carrito está vacío" });
      setTimeout(() => setMensaje(null), 3000);
      return;
    }

    if (!usuario?.id) {
      setMensaje({ tipo: "error", texto: "Usuario no autenticado" });
      setTimeout(() => setMensaje(null), 3000);
      return;
    }

    setCargando(true);

    try {
      const total = calcularTotal();
      
      const ventaFalsaId = await invoke<number>("crear_venta_falsa", {
        total,
        usuarioId: usuario.id,
        motivo: motivo.trim() || null,
      });

      for (const item of carrito) {
        await invoke("agregar_item_venta_falsa", {
          item: {
            venta_falsa_id: ventaFalsaId,
            producto_id: item.producto.id,
            cantidad: item.cantidad,
            precio_unitario: item.producto.precio,
            subtotal: item.subtotal,
          },
        });

        // Solo actualizar stock para productos que NO son a granel
        if (!item.producto.es_granel) {
          await invoke("actualizar_stock", {
            productoId: item.producto.id,
            cantidadVendida: item.cantidad,
          });
        }
      }

      setCarrito([]);
      setBusqueda("");
      setMotivo("");
      setMensaje({ tipo: "success", texto: `Retiro procesado exitosamente. Total: $${total.toLocaleString("es-CL")}` });
      await cargarProductos();
      
      setTimeout(() => {
        if (inputBusquedaRef.current) {
          inputBusquedaRef.current.focus();
        }
      }, 100);
      
      setTimeout(() => setMensaje(null), 5000);
    } catch (error) {
      setMensaje({ tipo: "error", texto: `Error al procesar retiro: ${error}` });
      setTimeout(() => setMensaje(null), 5000);
    } finally {
      setCargando(false);
    }
  };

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
        <div className="mb-6">
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900">Retiro de Productos</h1>
          <p className="text-gray-600 mt-1">Registra productos que salen del inventario sin venta</p>
        </div>

        {mensaje && (
          <div
            className={`mb-4 p-4 rounded-lg ${
              mensaje.tipo === "success"
                ? "bg-green-50 border border-green-200 text-green-700"
                : "bg-red-50 border border-red-200 text-red-700"
            }`}
          >
            {mensaje.texto}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Panel de productos */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow p-6">
              <div className="mb-4">
                <input
                  ref={inputBusquedaRef}
                  type="text"
                  placeholder="Escanea o busca producto por nombre, código o categoría..."
                  value={busqueda}
                  onChange={manejarBusqueda}
                  onKeyDown={manejarEnter}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                />
                <p className="text-xs text-gray-500 mt-2">
                  💡 Escanea el código de barras o presiona Enter para agregar al carrito
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[600px] overflow-y-auto">
                {productosFiltrados.length === 0 ? (
                  <div className="col-span-2 text-center py-12">
                    <p className="text-gray-500">No hay productos disponibles</p>
                  </div>
                ) : (
                  productosFiltrados.map((producto) => (
                    <div
                      key={producto.id}
                      className="border border-gray-200 rounded-lg p-4 hover:border-amber-300 hover:shadow-md transition-all cursor-pointer"
                      onClick={() => agregarAlCarrito(producto)}
                    >
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex items-center gap-2">
                          {producto.es_granel && (
                            <span className="bg-amber-100 text-amber-700 text-xs px-2 py-0.5 rounded-full font-medium">
                              Granel
                            </span>
                          )}
                          <h3 className="font-semibold text-gray-900">{producto.nombre}</h3>
                        </div>
                        {!producto.es_granel && (
                          <span
                            className={`px-2 py-1 text-xs rounded-full ${
                              producto.stock > 10
                                ? "bg-green-100 text-green-700"
                                : producto.stock > 0
                                ? "bg-yellow-100 text-yellow-700"
                                : "bg-red-100 text-red-700"
                            }`}
                          >
                            Stock: {producto.stock}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-gray-600 mb-2">{producto.descripcion}</p>
                      <div className="flex justify-between items-center">
                        <span className="text-lg font-bold text-amber-600">
                          ${producto.precio.toLocaleString("es-CL")}{producto.es_granel && " / kg"}
                        </span>
                        {producto.categoria && (
                          <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                            {producto.categoria}
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Carrito */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow p-6 sticky top-24">
              <h2 className="text-xl font-bold text-gray-900 mb-4">Productos a Retirar</h2>

              {carrito.length === 0 ? (
                <div className="text-center py-12">
                  <span className="text-6xl">📦</span>
                  <p className="text-gray-500 mt-4">Sin productos</p>
                </div>
              ) : (
                <>
                  <div className="space-y-3 mb-4 max-h-[200px] overflow-y-auto">
                    {carrito.map((item, index) => (
                      <div key={item.producto.es_granel ? `${item.producto.id}-${index}` : item.producto.id} className="border border-gray-200 rounded-lg p-3">
                        <div className="flex justify-between items-start mb-2">
                          <div className="flex items-center gap-2">
                            {item.producto.es_granel && (
                              <span className="bg-amber-100 text-amber-700 text-xs px-2 py-0.5 rounded-full font-medium">
                                Granel
                              </span>
                            )}
                            <h4 className="font-medium text-sm text-gray-900">{item.producto.nombre}</h4>
                          </div>
                          <button
                            onClick={() => item.producto.es_granel 
                              ? setCarrito(carrito.filter((_, i) => i !== index))
                              : eliminarDelCarrito(item.producto.id)
                            }
                            className="text-red-500 hover:text-red-700"
                          >
                            ✕
                          </button>
                        </div>
                        <div className="flex justify-between items-center">
                          {item.producto.es_granel ? (
                            <span className="text-sm text-amber-700 font-medium">
                              {item.pesoGramos && item.pesoGramos >= 1000 
                                ? `${(item.pesoGramos / 1000).toFixed(2)} kg`
                                : `${item.pesoGramos?.toFixed(0)} g`
                              }
                            </span>
                          ) : (
                            <div className="flex items-center space-x-2">
                              <button
                                onClick={() => modificarCantidad(item.producto.id, item.cantidad - 1)}
                                className="w-6 h-6 bg-gray-200 hover:bg-gray-300 rounded text-sm font-bold"
                              >
                                -
                              </button>
                              <span className="text-sm font-medium w-8 text-center">{item.cantidad}</span>
                              <button
                                onClick={() => modificarCantidad(item.producto.id, item.cantidad + 1)}
                                className="w-6 h-6 bg-gray-200 hover:bg-gray-300 rounded text-sm font-bold"
                              >
                                +
                              </button>
                            </div>
                          )}
                          <span className="text-sm font-bold text-gray-900">
                            ${item.subtotal.toLocaleString("es-CL")}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="border-t pt-4 space-y-4">
                    {/* Motivo */}
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">
                        Motivo del Retiro
                      </label>
                      <textarea
                        value={motivo}
                        onChange={(e) => setMotivo(e.target.value)}
                        className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500 resize-none"
                        rows={2}
                        placeholder="Ej: Consumo personal, muestra, etc. (Opcional)"
                      />
                    </div>

                    {/* Total */}
                    <div className="bg-amber-50 rounded-xl p-4">
                      <div className="flex justify-between items-center">
                        <span className="text-lg font-bold text-gray-900">Valor Total:</span>
                        <span className="text-3xl font-bold text-amber-600">
                          ${calcularTotal().toLocaleString("es-CL")}
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={procesarVentaFalsa}
                      disabled={cargando}
                      className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold py-3 rounded-lg transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
                    >
                      {cargando ? "Procesando..." : "Procesar Retiro"}
                    </button>

                    <button
                      onClick={() => setCarrito([])}
                      className="w-full mt-2 bg-gray-200 hover:bg-gray-300 text-gray-700 font-medium py-2 rounded-lg transition-colors"
                    >
                      Limpiar
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Modal Producto a Granel */}
      {mostrarModalGranel && productoGranelSeleccionado && (
        <div className="fixed inset-0 bg-black bg-opacity-60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md animate-fadeIn">
            <div className="bg-gradient-to-r from-amber-500 to-orange-600 text-white px-6 py-4 rounded-t-2xl flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-white/20 p-2 rounded-lg">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
                  </svg>
                </div>
                <h2 className="text-xl font-bold">Producto a Granel</h2>
              </div>
              <button
                onClick={() => {
                  setMostrarModalGranel(false);
                  setProductoGranelSeleccionado(null);
                  setPesoGranel("");
                }}
                className="bg-white/20 hover:bg-white/30 p-2 rounded-lg transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Info del producto */}
              <div className="bg-amber-50 rounded-xl p-4">
                <p className="text-lg font-bold text-gray-800">{productoGranelSeleccionado.nombre}</p>
                <p className="text-amber-700 font-semibold">
                  ${productoGranelSeleccionado.precio.toLocaleString("es-CL")} / kg
                </p>
              </div>

              {/* Selector de unidad */}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setUnidadPeso("g")}
                  className={`flex-1 py-3 rounded-xl font-semibold transition-all ${
                    unidadPeso === "g"
                      ? "bg-amber-500 text-white shadow-md"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  Gramos (g)
                </button>
                <button
                  type="button"
                  onClick={() => setUnidadPeso("kg")}
                  className={`flex-1 py-3 rounded-xl font-semibold transition-all ${
                    unidadPeso === "kg"
                      ? "bg-amber-500 text-white shadow-md"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  Kilogramos (kg)
                </button>
              </div>

              {/* Input de peso */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Ingrese el peso
                </label>
                <div className="relative">
                  <input
                    type="number"
                    autoFocus
                    min="0"
                    step={unidadPeso === "g" ? "1" : "0.001"}
                    value={pesoGranel}
                    onChange={(e) => setPesoGranel(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        agregarGranelAlCarrito();
                      }
                    }}
                    className="w-full px-4 py-4 text-2xl font-bold border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all text-center"
                    placeholder="0"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 font-semibold text-xl">
                    {unidadPeso}
                  </span>
                </div>
              </div>

              {/* Precio calculado */}
              {pesoGranel && parseFloat(pesoGranel) > 0 && (
                <div className="bg-green-50 rounded-xl p-4 border-2 border-green-200">
                  <p className="text-sm text-green-700 mb-1">Precio calculado:</p>
                  <p className="text-3xl font-bold text-green-700">
                    ${Math.round(
                      (unidadPeso === "g" ? parseFloat(pesoGranel) / 1000 : parseFloat(pesoGranel)) *
                      productoGranelSeleccionado.precio
                    ).toLocaleString("es-CL")}
                  </p>
                  <p className="text-xs text-green-600 mt-1">
                    {unidadPeso === "g" 
                      ? `${pesoGranel}g = ${(parseFloat(pesoGranel) / 1000).toFixed(3)} kg`
                      : `${pesoGranel} kg = ${(parseFloat(pesoGranel) * 1000).toFixed(0)}g`
                    }
                  </p>
                </div>
              )}

              {/* Botones */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setMostrarModalGranel(false);
                    setProductoGranelSeleccionado(null);
                    setPesoGranel("");
                  }}
                  className="flex-1 px-4 py-3 border-2 border-gray-300 text-gray-700 rounded-xl font-semibold hover:bg-gray-50 transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={agregarGranelAlCarrito}
                  disabled={!pesoGranel || parseFloat(pesoGranel) <= 0}
                  className="flex-1 px-4 py-3 bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-xl font-semibold hover:from-amber-600 hover:to-orange-700 transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Agregar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
