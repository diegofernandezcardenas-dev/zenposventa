import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import DashboardLayout from "../components/DashboardLayout";
import { 
  X, 
  Calendar, 
  DollarSign, 
  Clock, 
  CreditCard, 
  Coins, 
  ArrowDownCircle, 
  CheckCircle2, 
  AlertCircle,
  FileText,
  User,
  Eye,
  RefreshCw,
  Search
} from "lucide-react";

interface Turno {
  id: number;
  usuario_id: number;
  usuario_nombre: string | null;
  monto_inicial: number;
  monto_final: number | null;
  monto_esperado: number | null;
  diferencia: number | null;
  total_efectivo: number | null;
  total_tarjeta: number | null;
  total_ventas: number | null;
  total_retiros: number | null;
  estado: string;
  observaciones: string | null;
  fecha_apertura: string;
  fecha_cierre: string | null;
}

export default function HistorialTurnos() {
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const [cargando, setCargando] = useState(true);
  const [filtroEstado, setFiltroEstado] = useState<string>("todos");
  const [filtroCajero, setFiltroCajero] = useState<string>("");
  const [turnoSeleccionado, setTurnoSeleccionado] = useState<Turno | null>(null);

  useEffect(() => {
    cargarHistorial();
  }, []);

  const cargarHistorial = async () => {
    setCargando(true);
    try {
      const historial = await invoke<Turno[]>("obtener_historial_turnos");
      setTurnos(historial);
    } catch (error) {
      console.error("Error al cargar historial:", error);
      alert("Error al cargar el historial de turnos");
    } finally {
      setCargando(false);
    }
  };

  const formatearFecha = (fecha: string | null) => {
    if (!fecha) return "—";
    const date = new Date(fecha);
    return date.toLocaleString("es-CL", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const turnosFiltrados = turnos.filter((turno) => {
    const cumpleFiltroEstado =
      filtroEstado === "todos" || turno.estado === filtroEstado;
    const cumpleFiltroCajero =
      !filtroCajero ||
      (turno.usuario_nombre &&
        turno.usuario_nombre.toLowerCase().includes(filtroCajero.toLowerCase()));
    return cumpleFiltroEstado && cumpleFiltroCajero;
  });

  return (
    <DashboardLayout>
      <div className="p-6">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            📋 Historial de Turnos
          </h1>
          <p className="text-gray-600">
            Registro completo de aperturas y cierres de caja
          </p>
        </div>

        {/* Filtros */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Estado
              </label>
              <select
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
                className="w-full px-4 py-2 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              >
                <option value="todos">Todos los estados</option>
                <option value="abierto">Abiertos</option>
                <option value="cerrado">Cerrados</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Cajero
              </label>
              <input
                type="text"
                value={filtroCajero}
                onChange={(e) => setFiltroCajero(e.target.value)}
                placeholder="Buscar por nombre..."
                className="w-full px-4 py-2 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>

            <div className="flex items-end">
              <button
                onClick={cargarHistorial}
                className="w-full px-4 py-2 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Actualizar
              </button>
            </div>
          </div>

          <div className="mt-4 flex gap-4 text-sm">
            <div className="flex items-center gap-2">
              <span className="font-semibold">Total:</span>
              <span className="px-3 py-1 bg-gray-100 rounded-full">{turnosFiltrados.length}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-semibold">Abiertos:</span>
              <span className="px-3 py-1 bg-green-100 text-green-700 rounded-full">
                {turnosFiltrados.filter((t) => t.estado === "abierto").length}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-semibold">Cerrados:</span>
              <span className="px-3 py-1 bg-gray-100 rounded-full">
                {turnosFiltrados.filter((t) => t.estado === "cerrado").length}
              </span>
            </div>
          </div>
        </div>

        {/* Tabla */}
        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
          {cargando ? (
            <div className="p-8 text-center">
              <p className="text-gray-500">Cargando historial...</p>
            </div>
          ) : turnosFiltrados.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-gray-500">No hay turnos registrados</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white">
                  <tr>
                    <th className="px-6 py-4 text-left text-sm font-bold">Turno</th>
                    <th className="px-6 py-4 text-left text-sm font-bold">Cajero</th>
                    <th className="px-6 py-4 text-left text-sm font-bold">Apertura</th>
                    <th className="px-6 py-4 text-left text-sm font-bold">Cierre</th>
                    <th className="px-6 py-4 text-right text-sm font-bold">Monto Inicial</th>
                    <th className="px-6 py-4 text-right text-sm font-bold">Monto Final</th>
                    <th className="px-6 py-4 text-right text-sm font-bold">Diferencia</th>
                    <th className="px-6 py-4 text-center text-sm font-bold">Estado</th>
                    <th className="px-6 py-4 text-center text-sm font-bold">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {turnosFiltrados.map((turno) => (
                    <tr key={turno.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="font-bold text-indigo-600">#{turno.id}</span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center">
                            <span className="text-indigo-600 font-bold text-sm">
                              {turno.usuario_nombre?.charAt(0) || "?"}
                            </span>
                          </div>
                          <span className="font-medium">{turno.usuario_nombre || "Sin usuario"}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        {formatearFecha(turno.fecha_apertura)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        {formatearFecha(turno.fecha_cierre)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right font-semibold">
                        ${turno.monto_inicial.toLocaleString("es-CL")}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right font-semibold">
                        {turno.monto_final !== null
                          ? `$${turno.monto_final.toLocaleString("es-CL")}`
                          : "—"}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        {turno.diferencia !== null ? (
                          <span
                            className={`font-bold ${
                              turno.diferencia === 0
                                ? "text-green-600"
                                : turno.diferencia > 0
                                ? "text-yellow-600"
                                : "text-red-600"
                            }`}
                          >
                            {turno.diferencia === 0
                              ? "✓"
                              : turno.diferencia > 0
                              ? `+$${turno.diferencia.toLocaleString("es-CL")}`
                              : `-$${Math.abs(turno.diferencia).toLocaleString("es-CL")}`}
                          </span>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-bold ${
                            turno.estado === "abierto"
                              ? "bg-green-100 text-green-700"
                              : "bg-gray-100 text-gray-700"
                          }`}
                        >
                          {turno.estado === "abierto" ? "🟢 Abierto" : "🔒 Cerrado"}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <button
                          onClick={() => setTurnoSeleccionado(turno)}
                          className="px-4 py-2 bg-indigo-50 text-indigo-600 rounded-xl font-semibold hover:bg-indigo-100 hover:shadow-sm transition-all text-sm flex items-center justify-center gap-2 mx-auto"
                        >
                          <Eye size={16} />
                          Ver Detalles
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Estadísticas */}
        {turnosFiltrados.length > 0 && (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl p-6 border-2 border-green-200">
              <p className="text-sm text-gray-600 mb-1">Total Ventas</p>
              <p className="text-2xl font-bold text-green-600">
                {turnosFiltrados.reduce((sum, t) => sum + (t.total_ventas || 0), 0)}
              </p>
            </div>
            <div className="bg-gradient-to-br from-blue-50 to-cyan-50 rounded-xl p-6 border-2 border-blue-200">
              <p className="text-sm text-gray-600 mb-1">Total Efectivo</p>
              <p className="text-2xl font-bold text-blue-600">
                ${turnosFiltrados.reduce((sum, t) => sum + (t.total_efectivo || 0), 0).toLocaleString("es-CL")}
              </p>
            </div>
            <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-xl p-6 border-2 border-purple-200">
              <p className="text-sm text-gray-600 mb-1">Total Tarjeta</p>
              <p className="text-2xl font-bold text-purple-600">
                ${turnosFiltrados.reduce((sum, t) => sum + (t.total_tarjeta || 0), 0).toLocaleString("es-CL")}
              </p>
            </div>
            <div className="bg-gradient-to-br from-orange-50 to-red-50 rounded-xl p-6 border-2 border-orange-200">
              <p className="text-sm text-gray-600 mb-1">Total Retiros</p>
              <p className="text-2xl font-bold text-orange-600">
                ${turnosFiltrados.reduce((sum, t) => sum + (t.total_retiros || 0), 0).toLocaleString("es-CL")}
              </p>
            </div>
          </div>
        )}

        {/* Modal de Detalles del Turno */}
        {turnoSeleccionado && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
              {/* Modal Header */}
              <div className="bg-indigo-600 px-6 py-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="bg-white/20 p-2 rounded-lg backdrop-blur-sm">
                    <Clock className="text-white" size={24} />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white">Detalle de Turno #{turnoSeleccionado.id}</h2>
                    <p className="text-indigo-200 text-sm flex items-center gap-2 mt-1">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${
                        turnoSeleccionado.estado === "abierto" ? "bg-emerald-500/20 text-emerald-100" : "bg-slate-800/40 text-slate-200"
                      }`}>
                        {turnoSeleccionado.estado === "abierto" ? "🟢 En curso" : "🔒 Cerrado"}
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setTurnoSeleccionado(null)}
                  className="text-indigo-200 hover:text-white transition-colors bg-white/10 hover:bg-white/20 p-2 rounded-xl"
                >
                  <X size={24} />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 overflow-y-auto max-h-[70vh]">
                
                {/* Información General */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                  <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                    <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                       <User size={16} className="text-indigo-500"/> Responsable
                    </h3>
                    <p className="font-medium text-slate-700 text-lg">
                      {turnoSeleccionado.usuario_nombre || "Usuario no asignado"}
                    </p>
                  </div>
                  
                  <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                    <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                       <Calendar size={16} className="text-indigo-500"/> Tiempos
                    </h3>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between items-center">
                        <span className="text-slate-500">Apertura:</span>
                        <span className="font-medium text-slate-700">{formatearFecha(turnoSeleccionado.fecha_apertura)}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-500">Cierre:</span>
                        <span className="font-medium text-slate-700">{formatearFecha(turnoSeleccionado.fecha_cierre)}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Resumen Financiero */}
                <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4 border-b border-slate-100 pb-2">
                  Resumen Financiero
                </h3>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                  <div className="bg-white border text-center border-slate-200 rounded-xl p-4 shadow-sm">
                    <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-2 text-slate-600">
                      <DollarSign size={16} />
                    </div>
                    <p className="text-xs text-slate-500 mb-1">Monto Inicial</p>
                    <p className="font-bold text-slate-800 text-lg">${turnoSeleccionado.monto_inicial.toLocaleString("es-CL")}</p>
                  </div>
                  
                  <div className="bg-white border text-center border-slate-200 rounded-xl p-4 shadow-sm">
                    <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center mx-auto mb-2 text-blue-600">
                      <Coins size={16} />
                    </div>
                    <p className="text-xs text-slate-500 mb-1">Efectivo</p>
                    <p className="font-bold text-blue-700 text-lg">${(turnoSeleccionado.total_efectivo || 0).toLocaleString("es-CL")}</p>
                  </div>
                  
                  <div className="bg-white border text-center border-slate-200 rounded-xl p-4 shadow-sm">
                    <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center mx-auto mb-2 text-purple-600">
                      <CreditCard size={16} />
                    </div>
                    <p className="text-xs text-slate-500 mb-1">Tarjeta</p>
                    <p className="font-bold text-purple-700 text-lg">${(turnoSeleccionado.total_tarjeta || 0).toLocaleString("es-CL")}</p>
                  </div>

                  <div className="bg-white border text-center border-slate-200 rounded-xl p-4 shadow-sm">
                    <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-2 text-red-600">
                      <ArrowDownCircle size={16} />
                    </div>
                    <p className="text-xs text-slate-500 mb-1">Retiros</p>
                    <p className="font-bold text-red-600 text-lg">-${(turnoSeleccionado.total_retiros || 0).toLocaleString("es-CL")}</p>
                  </div>
                </div>

                {/* Cuadratura */}
                {turnoSeleccionado.estado === "cerrado" && turnoSeleccionado.monto_esperado !== null && (
                  <div className="bg-slate-50 rounded-xl p-5 border border-slate-200">
                    <h3 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2">
                      <FileText size={16} className="text-slate-500" /> Resultados del Cierre
                    </h3>
                    <div className="flex flex-col md:flex-row gap-4 md:items-center justify-between">
                      <div className="space-y-1">
                        <p className="text-sm text-slate-600">Monto Sistema: <span className="font-bold text-slate-800">${turnoSeleccionado.monto_esperado.toLocaleString("es-CL")}</span></p>
                        <p className="text-sm text-slate-600">Monto Declarado: <span className="font-bold text-slate-800">${(turnoSeleccionado.monto_final || 0).toLocaleString("es-CL")}</span></p>
                        <p className="text-xs text-slate-400 mt-2">({turnoSeleccionado.total_ventas || 0} transacciones en total)</p>
                      </div>
                      
                      <div className={`px-6 py-4 rounded-xl flex items-center gap-3 border ${
                        turnoSeleccionado.diferencia === 0
                          ? "bg-emerald-50 border-emerald-100 text-emerald-700"
                          : turnoSeleccionado.diferencia !== null && turnoSeleccionado.diferencia > 0
                          ? "bg-amber-50 border-amber-100 text-amber-700"
                          : "bg-red-50 border-red-100 text-red-700"
                      }`}>
                        {turnoSeleccionado.diferencia === 0 ? (
                          <CheckCircle2 size={32} className="text-emerald-500" />
                        ) : (
                          <AlertCircle size={32} className={turnoSeleccionado.diferencia !== null && turnoSeleccionado.diferencia > 0 ? "text-amber-500" : "text-red-500"} />
                        )}
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider mb-1">
                            {turnoSeleccionado.diferencia === 0 
                              ? "Caja Cuadrada" 
                              : turnoSeleccionado.diferencia !== null && turnoSeleccionado.diferencia > 0 
                              ? "Sobrante" 
                              : "Faltante"}
                          </p>
                          <p className="text-2xl font-black">
                            {turnoSeleccionado.diferencia === 0 
                              ? "$0" 
                              : turnoSeleccionado.diferencia !== null && turnoSeleccionado.diferencia > 0 
                              ? `+$${turnoSeleccionado.diferencia.toLocaleString("es-CL")}` 
                              : `-$${Math.abs(turnoSeleccionado.diferencia || 0).toLocaleString("es-CL")}`}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Observaciones */}
                {turnoSeleccionado.observaciones && (
                  <div className="mt-4 bg-amber-50/50 rounded-xl p-4 border border-amber-100">
                    <p className="text-sm font-bold text-amber-800 mb-2">Observaciones del Cajero:</p>
                    <p className="text-sm text-amber-700 whitespace-pre-wrap italic">
                      "{turnoSeleccionado.observaciones}"
                    </p>
                  </div>
                )}
              </div>
              
              {/* Modal Footer */}
              <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex justify-end">
                <button
                  onClick={() => setTurnoSeleccionado(null)}
                  className="px-6 py-2 bg-slate-200 text-slate-700 rounded-xl font-bold hover:bg-slate-300 transition-colors"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
