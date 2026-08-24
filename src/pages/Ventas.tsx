import { useState, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useNavigate } from "react-router-dom";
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

export default function Ventas() {
  const navigate = useNavigate();
  const { usuario } = useAuth();
  const [productos, setProductos] = useState<Producto[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [carrito, setCarrito] = useState<ItemCarrito[]>([]);
  const [metodoPago, setMetodoPago] = useState("efectivo");
  const [montoPagado, setMontoPagado] = useState<string>("");
  const [cargando, setCargando] = useState(false);
  const [verificandoTurno, setVerificandoTurno] = useState(true);
  const [hayTurnoActivo, setHayTurnoActivo] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: "success" | "error"; texto: string } | null>(null);
  const [mostrarModalBoleta, setMostrarModalBoleta] = useState(false);
  const [mostrarBoletaImpresion, setMostrarBoletaImpresion] = useState(false);
  const [datosBoleta, setDatosBoleta] = useState<{
    ventaId: number;
    carritoItems: ItemCarrito[];
    total: number;
    metodo: string;
    montoPagadoStr: string;
    vuelto: number;
    fecha: string;
  } | null>(null);
  const inputBusquedaRef = useRef<HTMLInputElement>(null);
  const boletaRef = useRef<HTMLDivElement>(null);

  // Estados para modal de producto a granel
  const [mostrarModalGranel, setMostrarModalGranel] = useState(false);
  const [productoGranelSeleccionado, setProductoGranelSeleccionado] = useState<Producto | null>(null);
  const [pesoGranel, setPesoGranel] = useState<string>("");
  const [unidadPeso, setUnidadPeso] = useState<"g" | "kg">("g");

  // Verificar turno activo al iniciar
  useEffect(() => {
    verificarTurno();
  }, []);

  const verificarTurno = async () => {
    try {
      const turno = await invoke("obtener_turno_activo");
      if (!turno) {
        setHayTurnoActivo(false);
      } else {
        setHayTurnoActivo(true);
      }
      setVerificandoTurno(false);
    } catch (error) {
      console.error("Error al verificar turno:", error);
      setHayTurnoActivo(false);
      setVerificandoTurno(false);
    }
  };

  // Cargar productos al iniciar y enfocar input
  useEffect(() => {
    if (!verificandoTurno && hayTurnoActivo) {
      cargarProductos();
      // Enfocar el input de búsqueda automáticamente
      if (inputBusquedaRef.current) {
        inputBusquedaRef.current.focus();
      }
    }
  }, [verificandoTurno, hayTurnoActivo]);

  const cargarProductos = async () => {
    try {
      const listaProductos = await invoke<Producto[]>("obtener_productos");
      setProductos(listaProductos);
    } catch (error) {
      console.error("Error al cargar productos:", error);
    }
  };

  // Filtrar productos por búsqueda
  const productosFiltrados = productos.filter(
    (p) =>
      p.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
      p.codigo_barra?.includes(busqueda) ||
      p.categoria?.toLowerCase().includes(busqueda.toLowerCase())
  );

  // Detectar cuando se escanea un código (Enter después de escribir)
  const manejarBusqueda = (e: React.ChangeEvent<HTMLInputElement>) => {
    setBusqueda(e.target.value);
  };

  const manejarEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && busqueda.trim()) {
      // Buscar producto exacto por código de barras
      const productoExacto = productos.find(
        p => p.codigo_barra === busqueda.trim()
      );

      if (productoExacto) {
        agregarAlCarrito(productoExacto);
        setBusqueda("");
        return;
      }

      // Si solo hay un resultado en la búsqueda, agregarlo
      if (productosFiltrados.length === 1) {
        agregarAlCarrito(productosFiltrados[0]);
        setBusqueda("");
      }
    }
  };

  // Agregar producto al carrito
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
    if (producto.stock <= 0) {
      setMensaje({ tipo: "error", texto: "Producto sin stock" });
      setTimeout(() => setMensaje(null), 3000);
      return;
    }

    const itemExistente = carrito.find((item) => item.producto.id === producto.id);

    if (itemExistente) {
      if (itemExistente.cantidad >= producto.stock) {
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
    // Usamos un ID temporal único para el item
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

  // Modificar cantidad en carrito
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

  // Eliminar del carrito
  const eliminarDelCarrito = (productoId: number) => {
    setCarrito(carrito.filter((item) => item.producto.id !== productoId));
  };

  // Calcular total
  const calcularTotal = () => {
    return carrito.reduce((total, item) => total + item.subtotal, 0);
  };

  // Calcular vuelto
  const calcularVuelto = () => {
    const total = calcularTotal();
    const pagado = parseFloat(montoPagado) || 0;
    return pagado - total;
  };

  // Imprimir boleta
  const imprimirBoleta = async (ventaId: number, carritoItems: ItemCarrito[], total: number, metodo: string, montoPagadoStr: string, vuelto: number) => {
    const fechaHora = new Date().toLocaleString("es-CL", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    // Guardar datos y mostrar modal de vista previa
    setDatosBoleta({
      ventaId,
      carritoItems,
      total,
      metodo,
      montoPagadoStr,
      vuelto,
      fecha: fechaHora,
    });
    setMostrarBoletaImpresion(true);
  };

  // Función para ejecutar la impresión
  const ejecutarImpresion = () => {
    if (boletaRef.current) {
      const contenido = boletaRef.current.innerHTML;
      const estilos = `
        <style>
          @page {
            size: 80mm auto;
            margin: 0;
          }
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body {
            font-family: 'Courier New', monospace;
            font-size: 12px;
            width: 80mm;
            padding: 5mm;
          }
          .boleta-header {
            text-align: center;
            margin-bottom: 10px;
            border-bottom: 1px dashed #000;
            padding-bottom: 8px;
          }
          .boleta-header h1 { font-size: 18px; margin-bottom: 3px; }
          .boleta-header p { font-size: 10px; }
          .boleta-info { margin-bottom: 10px; font-size: 11px; }
          .boleta-info-row { display: flex; justify-content: space-between; margin: 2px 0; }
          .boleta-productos { margin: 10px 0; border-top: 1px dashed #000; border-bottom: 1px dashed #000; padding: 8px 0; }
          .boleta-producto { margin: 5px 0; font-size: 11px; }
          .boleta-producto-nombre { font-weight: bold; }
          .boleta-producto-detalle { display: flex; justify-content: space-between; margin-top: 2px; }
          .boleta-totales { margin-top: 10px; font-size: 12px; }
          .boleta-total-row { display: flex; justify-content: space-between; margin: 3px 0; }
          .boleta-total-final { font-size: 16px; font-weight: bold; border-top: 2px solid #000; padding-top: 8px; margin-top: 8px; }
          .boleta-footer { text-align: center; margin-top: 15px; font-size: 10px; border-top: 1px dashed #000; padding-top: 8px; }
        </style>
      `;
      
      const ventanaImpresion = document.createElement('iframe');
      ventanaImpresion.style.position = 'absolute';
      ventanaImpresion.style.top = '-10000px';
      ventanaImpresion.style.left = '-10000px';
      document.body.appendChild(ventanaImpresion);
      
      const doc = ventanaImpresion.contentDocument || ventanaImpresion.contentWindow?.document;
      if (doc) {
        doc.open();
        doc.write(`<!DOCTYPE html><html><head><meta charset="UTF-8">${estilos}</head><body>${contenido}</body></html>`);
        doc.close();
        
        setTimeout(() => {
          ventanaImpresion.contentWindow?.print();
          setTimeout(() => {
            document.body.removeChild(ventanaImpresion);
            setMostrarBoletaImpresion(false);
            setDatosBoleta(null);
          }, 500);
        }, 250);
      }
    }
  };

  // Iniciar proceso de venta - abre gaveta si es efectivo y muestra modal
  const iniciarVenta = async () => {
    if (carrito.length === 0) {
      setMensaje({ tipo: "error", texto: "El carrito está vacío" });
      setTimeout(() => setMensaje(null), 3000);
      return;
    }

    // Abrir gaveta inmediatamente si el pago es en efectivo
    if (metodoPago === "efectivo") {
      try {
        await invoke("abrir_gaveta", {});
      } catch (errorGaveta) {
        console.error("Error al abrir gaveta:", errorGaveta);
      }
    }

    // Mostrar modal para elegir boleta
    setMostrarModalBoleta(true);
  };

  // Procesar venta
  const procesarVenta = async (requiereBoleta: boolean) => {
    setMostrarModalBoleta(false);
    
    if (carrito.length === 0) {
      setMensaje({ tipo: "error", texto: "El carrito está vacío" });
      setTimeout(() => setMensaje(null), 3000);
      return;
    }

    setCargando(true);

    try {
      const total = calcularTotal();
      
      console.log("Requiere boleta:", requiereBoleta);
      
      // Crear la venta
      const ventaId = await invoke<number>("crear_venta", {
        total,
        metodoPago,
        usuarioId: usuario?.id || null,
      });

      // Agregar items de venta y actualizar stock
      for (const item of carrito) {
        // Para productos a granel, enviamos la cantidad en gramos como entero
        // Para productos normales, enviamos la cantidad normal
        const cantidadParaBackend = item.producto.es_granel 
          ? Math.round(item.pesoGramos || 0) 
          : item.cantidad;

        await invoke("agregar_item_venta", {
          item: {
            venta_id: ventaId,
            producto_id: item.producto.id,
            cantidad: cantidadParaBackend,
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

      // Guardar copia del carrito para la boleta antes de limpiar
      const carritoParaBoleta = [...carrito];
      const montoParaBoleta = montoPagado;
      const vueltoParaBoleta = calcularVuelto();

      // Limpiar carrito y recargar productos
      setCarrito([]);
      setBusqueda("");
      setMontoPagado("");
      setMensaje({ tipo: "success", texto: `Venta procesada exitosamente. Total: $${total.toLocaleString("es-CL")}` });
      
      // Imprimir boleta si se solicitó
      if (requiereBoleta) {
        imprimirBoleta(ventaId, carritoParaBoleta, total, metodoPago, montoParaBoleta, vueltoParaBoleta);
      }
      
      await cargarProductos();
      
      // Reenfocar el input después de procesar la venta
      setTimeout(() => {
        if (inputBusquedaRef.current) {
          inputBusquedaRef.current.focus();
        }
      }, 100);
      
      setTimeout(() => setMensaje(null), 5000);
    } catch (error) {
      setMensaje({ tipo: "error", texto: `Error al procesar venta: ${error}` });
      setTimeout(() => setMensaje(null), 5000);
    } finally {
      setCargando(false);
    }
  };

  // Mostrar mensaje de cargando
  if (verificandoTurno) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <div className="mb-4">
              <svg className="animate-spin w-12 h-12 text-indigo-600 mx-auto" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            </div>
            <p className="text-gray-600 text-lg">Verificando estado de caja...</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  // Mostrar mensaje de caja cerrada
  if (!hayTurnoActivo) {
    return (
      <DashboardLayout>
        <div className="max-w-3xl mx-auto p-6">
          <div className="bg-gradient-to-br from-red-50 to-orange-50 border-2 border-red-400 rounded-xl p-10 text-center shadow-2xl">
            <div className="mb-6">
              <div className="w-24 h-24 rounded-full bg-red-500 flex items-center justify-center mx-auto shadow-lg">
                <span className="text-6xl">🔒</span>
              </div>
            </div>
            <h2 className="text-3xl font-bold text-red-800 mb-4">
              Caja Cerrada
            </h2>
            <p className="text-red-700 mb-3 text-lg">
              Debe abrir una caja antes de poder realizar ventas.
            </p>
            <p className="text-red-600 mb-8">
              La apertura de caja registra el monto inicial y habilita las operaciones de venta del día.
            </p>
            <div className="flex gap-4 justify-center">
              <button
                onClick={() => navigate("/apertura-caja")}
                className="px-8 py-4 bg-gradient-to-r from-green-600 to-emerald-700 text-white font-bold rounded-xl hover:from-green-700 hover:to-emerald-800 transition-all shadow-lg hover:shadow-xl flex items-center gap-3 text-lg"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 11V7a4 4 0 118 0m-4 8v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2z" />
                </svg>
                Abrir Caja Ahora
              </button>
              <button
                onClick={() => navigate("/dashboard")}
                className="px-8 py-4 bg-gray-200 text-gray-700 font-semibold rounded-xl hover:bg-gray-300 transition-colors shadow-lg hover:shadow-xl flex items-center gap-3"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                Volver al Inicio
              </button>
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Punto de Venta</h1>
          <p className="text-gray-600 mt-1">Registra nuevas ventas y gestiona el carrito</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("/cierre-caja")}
            className="px-6 py-3 bg-gradient-to-r from-red-600 to-red-700 text-white rounded-xl font-semibold hover:from-red-700 hover:to-red-800 transition-all shadow-lg hover:shadow-xl flex items-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
            Cerrar Caja
          </button>
        </div>
      </div>

      {/* Mensajes */}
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
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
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
                    className="border border-gray-200 rounded-lg p-4 hover:border-indigo-300 hover:shadow-md transition-all cursor-pointer"
                    onClick={() => agregarAlCarrito(producto)}
                  >
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-semibold text-gray-900">{producto.nombre}</h3>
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
                    </div>
                    <p className="text-sm text-gray-600 mb-2">{producto.descripcion}</p>
                    <div className="flex justify-between items-center">
                      <span className="text-lg font-bold text-indigo-600">
                        ${producto.precio.toLocaleString("es-CL")}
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
            <h2 className="text-xl font-bold text-gray-900 mb-4">Carrito</h2>

            {carrito.length === 0 ? (
              <div className="text-center py-12">
                <span className="text-6xl">🛒</span>
                <p className="text-gray-500 mt-4">Carrito vacío</p>
              </div>
            ) : (
              <>
                <div className="space-y-3 mb-4 max-h-[300px] overflow-y-auto">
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
                  {/* Método de Pago */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-3">
                      Método de Pago
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setMetodoPago("efectivo")}
                        className={`p-4 rounded-xl border-2 transition-all ${
                          metodoPago === "efectivo"
                            ? "border-indigo-600 bg-indigo-50 shadow-md"
                            : "border-gray-300 bg-white hover:border-gray-400"
                        }`}
                      >
                        <div className="flex flex-col items-center gap-2">
                          <svg className={`w-8 h-8 ${metodoPago === "efectivo" ? "text-indigo-600" : "text-gray-400"}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                          </svg>
                          <span className={`text-sm font-semibold ${metodoPago === "efectivo" ? "text-indigo-600" : "text-gray-700"}`}>
                            Efectivo
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setMetodoPago("tarjeta")}
                        className={`p-4 rounded-xl border-2 transition-all ${
                          metodoPago === "tarjeta"
                            ? "border-indigo-600 bg-indigo-50 shadow-md"
                            : "border-gray-300 bg-white hover:border-gray-400"
                        }`}
                      >
                        <div className="flex flex-col items-center gap-2">
                          <svg className={`w-8 h-8 ${metodoPago === "tarjeta" ? "text-indigo-600" : "text-gray-400"}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                          </svg>
                          <span className={`text-sm font-semibold ${metodoPago === "tarjeta" ? "text-indigo-600" : "text-gray-700"}`}>
                            Tarjeta
                          </span>
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* Total */}
                  <div className="bg-gray-50 rounded-xl p-4">
                    <div className="flex justify-between items-center mb-3">
                      <span className="text-lg font-bold text-gray-900">Total:</span>
                      <span className="text-3xl font-bold text-indigo-600">
                        ${calcularTotal().toLocaleString("es-CL")}
                      </span>
                    </div>

                    {/* Pago y Vuelto - Solo para efectivo */}
                    {metodoPago === "efectivo" && (
                      <>
                        <div className="mb-3">
                          <label className="block text-sm font-semibold text-gray-700 mb-2">
                            Monto Pagado
                          </label>
                          <div className="relative">
                            <span className="absolute left-4 top-3 text-gray-500 font-medium">$</span>
                            <input
                              type="number"
                              value={montoPagado}
                              onChange={(e) => setMontoPagado(e.target.value)}
                              className="w-full pl-8 pr-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                              placeholder="0"
                            />
                          </div>
                        </div>

                        {montoPagado && parseFloat(montoPagado) >= calcularTotal() && (
                          <div className="flex justify-between items-center p-3 bg-green-50 rounded-lg border-2 border-green-200">
                            <span className="text-sm font-semibold text-green-800">Vuelto:</span>
                            <span className="text-2xl font-bold text-green-700">
                              ${calcularVuelto().toLocaleString("es-CL")}
                            </span>
                          </div>
                        )}

                        {montoPagado && parseFloat(montoPagado) < calcularTotal() && (
                          <div className="p-3 bg-red-50 rounded-lg border-2 border-red-200">
                            <span className="text-sm font-semibold text-red-800">
                              Falta: ${(calcularTotal() - parseFloat(montoPagado)).toLocaleString("es-CL")}
                            </span>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  <button
                    onClick={iniciarVenta}
                    disabled={cargando || (metodoPago === "efectivo" && (!montoPagado || parseFloat(montoPagado) < calcularTotal()))}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-lg transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
                  >
                    {cargando ? "Procesando..." : "Procesar Venta"}
                  </button>

                  <button
                    onClick={() => setCarrito([])}
                    className="w-full mt-2 bg-gray-200 hover:bg-gray-300 text-gray-700 font-medium py-2 rounded-lg transition-colors"
                  >
                    Limpiar Carrito
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Modal de boleta */}
      {mostrarModalBoleta && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl p-8 max-w-md w-full mx-4">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-gray-900">Procesar Venta</h2>
              <button
                onClick={() => setMostrarModalBoleta(false)}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <p className="text-gray-600 mb-6 text-center">¿El cliente requiere boleta?</p>

            <div className="flex gap-3">
              <button
                onClick={() => procesarVenta(false)}
                className="flex-1 px-6 py-4 border-2 border-gray-300 text-gray-700 font-bold rounded-lg hover:bg-gray-50 transition-colors"
              >
                NO BOLETA
              </button>
              <button
                onClick={() => procesarVenta(true)}
                className="flex-1 px-6 py-4 bg-indigo-600 text-white font-bold rounded-lg hover:bg-indigo-700 transition-colors"
              >
                BOLETA
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de vista previa de boleta */}
      {mostrarBoletaImpresion && datosBoleta && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl p-6 max-w-sm w-full mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold text-gray-900">Vista Previa de Boleta</h2>
              <button
                onClick={() => {
                  setMostrarBoletaImpresion(false);
                  setDatosBoleta(null);
                }}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Contenido de la boleta para imprimir */}
            <div ref={boletaRef} className="bg-white p-4 border border-gray-200 rounded-lg font-mono text-sm">
              <div className="boleta-header text-center mb-4 border-b border-dashed border-gray-400 pb-3">
                <h1 className="text-xl font-bold">AMASANDERIA</h1>
                <h1 className="text-xl font-bold">DULCEPAN</h1>
                <p className="text-xs mt-1">ANDREA ESTER DURAN CARDENAS</p>
                <p className="text-xs">RUT: 16.036.266-9</p>
              </div>

              <div className="boleta-info text-xs mb-3 space-y-1">
                <div className="boleta-info-row flex justify-between">
                  <span>Boleta N°:</span>
                  <span className="font-bold">#{datosBoleta.ventaId}</span>
                </div>
                <div className="boleta-info-row flex justify-between">
                  <span>Fecha:</span>
                  <span>{datosBoleta.fecha}</span>
                </div>
                <div className="boleta-info-row flex justify-between">
                  <span>Vendedor:</span>
                  <span>{usuario?.nombre || "N/A"}</span>
                </div>
                <div className="boleta-info-row flex justify-between">
                  <span>Método:</span>
                  <span>{datosBoleta.metodo === "efectivo" ? "Efectivo" : "Tarjeta"}</span>
                </div>
              </div>

              <div className="boleta-productos border-t border-b border-dashed border-gray-400 py-3 my-3">
                {datosBoleta.carritoItems.map((item, index) => (
                  <div key={index} className="boleta-producto mb-2 text-xs">
                    <div className="boleta-producto-nombre font-bold">{item.producto.nombre}</div>
                    <div className="boleta-producto-detalle flex justify-between mt-1">
                      {item.producto.es_granel ? (
                        <span>
                          {item.pesoGramos && item.pesoGramos >= 1000 
                            ? `${(item.pesoGramos / 1000).toFixed(2)}kg`
                            : `${item.pesoGramos?.toFixed(0)}g`
                          } @ ${item.producto.precio.toLocaleString("es-CL")}/kg
                        </span>
                      ) : (
                        <span>{item.cantidad} x ${item.producto.precio.toLocaleString("es-CL")}</span>
                      )}
                      <span className="font-bold">${item.subtotal.toLocaleString("es-CL")}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="boleta-totales text-sm">
                <div className="boleta-total-row boleta-total-final flex justify-between font-bold text-base border-t-2 border-gray-800 pt-2 mt-2">
                  <span>TOTAL:</span>
                  <span>${datosBoleta.total.toLocaleString("es-CL")}</span>
                </div>
                {datosBoleta.metodo === "efectivo" && datosBoleta.montoPagadoStr && (
                  <>
                    <div className="boleta-total-row flex justify-between mt-1">
                      <span>Pagado:</span>
                      <span>${parseFloat(datosBoleta.montoPagadoStr).toLocaleString("es-CL")}</span>
                    </div>
                    <div className="boleta-total-row flex justify-between">
                      <span>Vuelto:</span>
                      <span>${datosBoleta.vuelto.toLocaleString("es-CL")}</span>
                    </div>
                  </>
                )}
              </div>

              <div className="boleta-footer text-center mt-4 border-t border-dashed border-gray-400 pt-3 text-xs">
                <p>¡Gracias por su compra!</p>
                <p className="text-gray-600">AMASANDERIA DULCEPAN</p>
              </div>
            </div>

            <div className="flex gap-3 mt-4">
              <button
                onClick={() => {
                  setMostrarBoletaImpresion(false);
                  setDatosBoleta(null);
                }}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 font-medium rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cerrar
              </button>
              <button
                onClick={ejecutarImpresion}
                className="flex-1 px-4 py-2 bg-indigo-600 text-white font-bold rounded-lg hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                </svg>
                Imprimir
              </button>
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
