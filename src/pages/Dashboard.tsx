import { useAuth } from "../context/AuthContext";
import DashboardLayout from "../components/DashboardLayout";
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useNavigate } from "react-router-dom";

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
}

interface Turno {
  id: number;
  usuario_nombre: string | null;
  fecha_apertura: string;
  estado: string;
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { usuario, isAdmin } = useAuth();
  const [ventasDelDia, setVentasDelDia] = useState(0);
  const [transaccionesDelDia, setTransaccionesDelDia] = useState(0);
  const [totalProductos, setTotalProductos] = useState(0);
  const [productosStockBajo, setProductosStockBajo] = useState<Producto[]>([]);
  const [numeroStockBajo, setNumeroStockBajo] = useState(0);
  const [turnoActivo, setTurnoActivo] = useState<Turno | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    cargarDatos();
  }, []);

  const cargarDatos = async () => {
    try {
      const [ventas, transacciones, productos, stockBajo, numStockBajo, turno] = await Promise.all([
        invoke<number>("obtener_ventas_del_dia"),
        invoke<number>("obtener_numero_transacciones_del_dia"),
        invoke<number>("obtener_total_productos"),
        invoke<Producto[]>("obtener_productos_stock_bajo"),
        invoke<number>("obtener_numero_productos_stock_bajo"),
        invoke<Turno | null>("obtener_turno_activo"),
      ]);

      setVentasDelDia(ventas);
      setTransaccionesDelDia(transacciones);
      setTotalProductos(productos);
      setProductosStockBajo(stockBajo);
      setNumeroStockBajo(numStockBajo);
      setTurnoActivo(turno);
    } catch (error) {
      console.error("Error al cargar datos del dashboard:", error);
    } finally {
      setCargando(false);
    }
  };

  const formatearPrecio = (precio: number) => {
    return new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: "CLP",
    }).format(precio);
  };

  return (
    <DashboardLayout>
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">
          ¡Bienvenido, {usuario?.nombre}!
        </h1>
        <p className="text-gray-600 mt-1">
          Panel de control - {isAdmin ? "Administrador" : "Cajero"}
        </p>
      </div>

      {/* Indicador de Estado de Caja */}
      <div className="mb-6">
        {turnoActivo ? (
          <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl shadow-lg p-6 border-2 border-green-300">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-full bg-green-500 flex items-center justify-center">
                  <span className="text-3xl">🟢</span>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900">Caja Abierta - Turno #{turnoActivo.id}</h3>
                  <p className="text-sm text-gray-600">
                    Cajero: <span className="font-semibold">{turnoActivo.usuario_nombre}</span> • 
                    Apertura: {new Date(turnoActivo.fecha_apertura).toLocaleString("es-CL")}
                  </p>
                </div>
              </div>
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
        ) : (
          <div className="bg-gradient-to-r from-red-50 to-orange-50 rounded-xl shadow-lg p-6 border-2 border-red-300">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-full bg-red-500 flex items-center justify-center">
                  <span className="text-3xl">🔴</span>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900">Caja Cerrada</h3>
                  <p className="text-sm text-gray-600">Debe abrir una caja para realizar ventas</p>
                </div>
              </div>
              <button
                onClick={() => navigate("/apertura-caja")}
                className="px-6 py-3 bg-gradient-to-r from-green-600 to-emerald-700 text-white rounded-xl font-semibold hover:from-green-700 hover:to-emerald-800 transition-all shadow-lg hover:shadow-xl flex items-center gap-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 11V7a4 4 0 118 0m-4 8v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2z" />
                </svg>
                Abrir Caja
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Tarjetas de estadísticas */}
      <div className="grid grid-cols-1 gap-6 mb-6 lg:grid-cols-4">
        <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl shadow-lg p-6 border-2 border-green-200">
          <div className="flex items-center">
            <div className="flex-shrink-0 bg-green-600 p-3 rounded-xl">
              <span className="text-3xl">💰</span>
            </div>
            <div className="flex-1 ml-4">
              <h2 className="text-sm font-medium text-gray-600">
                Ventas del Día
              </h2>
              <p className="text-2xl font-bold text-gray-900">
                {cargando ? "..." : formatearPrecio(ventasDelDia)}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl shadow-lg p-6 border-2 border-blue-200">
          <div className="flex items-center">
            <div className="flex-shrink-0 bg-blue-600 p-3 rounded-xl">
              <span className="text-3xl">🛒</span>
            </div>
            <div className="flex-1 ml-4">
              <h2 className="text-sm font-medium text-gray-600">
                Transacciones
              </h2>
              <p className="text-2xl font-bold text-gray-900">
                {cargando ? "..." : transaccionesDelDia}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-purple-50 to-violet-50 rounded-xl shadow-lg p-6 border-2 border-purple-200">
          <div className="flex items-center">
            <div className="flex-shrink-0 bg-purple-600 p-3 rounded-xl">
              <span className="text-3xl">📦</span>
            </div>
            <div className="flex-1 ml-4">
              <h2 className="text-sm font-medium text-gray-600">
                Productos
              </h2>
              <p className="text-2xl font-bold text-gray-900">
                {cargando ? "..." : totalProductos}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-xl shadow-lg p-6 border-2 border-amber-200">
          <div className="flex items-center">
            <div className="flex-shrink-0 bg-amber-600 p-3 rounded-xl">
              <span className="text-3xl">⚠️</span>
            </div>
            <div className="flex-1 ml-4">
              <h2 className="text-sm font-medium text-gray-600">
                Stock Bajo
              </h2>
              <p className="text-2xl font-bold text-gray-900">
                {cargando ? "..." : numeroStockBajo}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Sección de productos con stock bajo */}
      {isAdmin && productosStockBajo.length > 0 && (
        <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
          <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
            <span className="text-2xl">⚠️</span>
            Productos con Stock Bajo
          </h3>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Producto
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Stock Actual
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Stock Mínimo
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Estado
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {productosStockBajo.map((producto) => (
                  <tr key={producto.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">{producto.nombre}</div>
                      <div className="text-sm text-gray-500">{producto.descripcion}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`text-sm font-bold ${
                        producto.stock === 0 ? "text-red-600" : "text-amber-600"
                      }`}>
                        {producto.stock} unidades
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {producto.stock_minimo} unidades
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                        producto.stock === 0 
                          ? "bg-red-100 text-red-800" 
                          : "bg-amber-100 text-amber-800"
                      }`}>
                        {producto.stock === 0 ? "Sin Stock" : "Stock Bajo"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
