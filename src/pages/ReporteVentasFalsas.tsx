import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import DashboardLayout from "../components/DashboardLayout";
import { 
  Calendar, 
  DollarSign, 
  BarChart3, 
  FileBox, 
  Filter, 
  Search, 
  AlertCircle
} from "lucide-react";

interface VentaFalsa {
  id: number;
  total: number;
  usuario_id: number;
  usuario_nombre: string | null;
  motivo: string | null;
  cantidad_items: number;
  fecha_creacion: string;
}

export default function ReporteVentasFalsas() {
  const [ventasFalsas, setVentasFalsas] = useState<VentaFalsa[]>([]);
  const [totalMes, setTotalMes] = useState<number>(0);
  const [totalAnio, setTotalAnio] = useState<number>(0);
  const [cargando, setCargando] = useState(false);
  const [mesSeleccionado, setMesSeleccionado] = useState(new Date().getMonth() + 1);
  const [anioSeleccionado, setAnioSeleccionado] = useState(new Date().getFullYear());

  useEffect(() => {
    cargarDatos();
  }, [mesSeleccionado, anioSeleccionado]);

  const cargarDatos = async () => {
    setCargando(true);
    try {
      const ventas = await invoke<VentaFalsa[]>("obtener_ventas_falsas");
      setVentasFalsas(ventas);

      const totalM = await invoke<number>("obtener_total_ventas_falsas_mes", {
        mes: mesSeleccionado,
        anio: anioSeleccionado,
      });
      setTotalMes(totalM);

      const totalA = await invoke<number>("obtener_total_ventas_falsas_anio", {
        anio: anioSeleccionado,
      });
      setTotalAnio(totalA);
    } catch (error) {
      console.error("Error al cargar datos:", error);
    } finally {
      setCargando(false);
    }
  };

  const meses = [
    { valor: 1, nombre: "Enero" },
    { valor: 2, nombre: "Febrero" },
    { valor: 3, nombre: "Marzo" },
    { valor: 4, nombre: "Abril" },
    { valor: 5, nombre: "Mayo" },
    { valor: 6, nombre: "Junio" },
    { valor: 7, nombre: "Julio" },
    { valor: 8, nombre: "Agosto" },
    { valor: 9, nombre: "Septiembre" },
    { valor: 10, nombre: "Octubre" },
    { valor: 11, nombre: "Noviembre" },
    { valor: 12, nombre: "Diciembre" },
  ];

  const anios = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i);

  const formatearFecha = (fecha: string) => {
    const date = new Date(fecha);
    return date.toLocaleString("es-CL", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <DashboardLayout>
      <div className="p-4 md:p-6 max-w-[2000px] mx-auto">
        {/* Header */}
        <div className="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-800 flex items-center gap-3">
              <FileBox className="text-indigo-600" size={32} />
              Reporte de Retiros
            </h1>
            <p className="text-slate-500 mt-1 ml-11">Historial y estadísticas de productos retirados</p>
          </div>
        </div>

        {/* Estadísticas */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
          {/* Filtros */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
            <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
              <Filter className="text-slate-500" size={20} />
              Filtros
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Mes
                </label>
                <select
                  value={mesSeleccionado}
                  onChange={(e) => setMesSeleccionado(Number(e.target.value))}
                  className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all outline-none"
                >
                  {meses.map((mes) => (
                    <option key={mes.valor} value={mes.valor}>
                      {mes.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Año
                </label>
                <select
                  value={anioSeleccionado}
                  onChange={(e) => setAnioSeleccionado(Number(e.target.value))}
                  className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all outline-none"
                >
                  {anios.map((anio) => (
                    <option key={anio} value={anio}>
                      {anio}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Total del mes */}
          <div className="bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-2xl shadow-md p-6 text-white relative overflow-hidden">
            <div className="absolute top-0 right-0 -mt-4 -mr-4 w-24 h-24 bg-white opacity-10 rounded-full blur-xl"></div>
            <div className="relative z-10 flex items-start justify-between h-full">
              <div className="flex flex-col justify-between h-full">
                <div>
                  <p className="text-indigo-100 font-medium flex items-center gap-2">
                    <Calendar size={16} />
                    Total del Mes
                  </p>
                  <p className="text-3xl font-bold mt-2">
                    ${totalMes.toLocaleString("es-CL")}
                  </p>
                </div>
                <p className="text-sm text-indigo-200 mt-4">
                  {meses.find(m => m.valor === mesSeleccionado)?.nombre} {anioSeleccionado}
                </p>
              </div>
              <div className="bg-white/20 p-3 rounded-2xl backdrop-blur-sm">
                <DollarSign size={28} className="text-white" />
              </div>
            </div>
          </div>

          {/* Total del año */}
          <div className="bg-gradient-to-br from-violet-500 to-purple-600 rounded-2xl shadow-md p-6 text-white relative overflow-hidden">
            <div className="absolute top-0 right-0 -mt-4 -mr-4 w-24 h-24 bg-white opacity-10 rounded-full blur-xl"></div>
            <div className="relative z-10 flex items-start justify-between h-full">
              <div className="flex flex-col justify-between h-full">
                <div>
                  <p className="text-purple-100 font-medium flex items-center gap-2">
                    <BarChart3 size={16} />
                    Total del Año
                  </p>
                  <p className="text-3xl font-bold mt-2">
                    ${totalAnio.toLocaleString("es-CL")}
                  </p>
                </div>
                <p className="text-sm text-purple-200 mt-4">{anioSeleccionado}</p>
              </div>
              <div className="bg-white/20 p-3 rounded-2xl backdrop-blur-sm">
                <DollarSign size={28} className="text-white" />
              </div>
            </div>
          </div>
        </div>

        {/* Tabla de ventas falsas */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <Search size={20} className="text-slate-500" />
              Detalle de Retiros
            </h3>
          </div>
          
          {cargando ? (
            <div className="text-center py-16">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
              <p className="text-slate-500 mt-4 font-medium">Cargando reporte...</p>
            </div>
          ) : ventasFalsas.length === 0 ? (
            <div className="text-center py-16">
              <div className="bg-slate-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                <AlertCircle size={32} className="text-slate-400" />
              </div>
              <p className="text-slate-600 font-medium text-lg">No hay retiros registrados</p>
              <p className="text-slate-400 mt-1">No se encontraron registros para este periodo</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px]">
                <thead className="bg-slate-100 text-slate-600">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-bold uppercase tracking-wider">ID</th>
                    <th className="px-6 py-4 text-left text-xs font-bold uppercase tracking-wider">Usuario</th>
                    <th className="px-6 py-4 text-left text-xs font-bold uppercase tracking-wider text-center">Cantidad</th>
                    <th className="px-6 py-4 text-left text-xs font-bold uppercase tracking-wider">Total</th>
                    <th className="px-6 py-4 text-left text-xs font-bold uppercase tracking-wider">Motivo</th>
                    <th className="px-6 py-4 text-left text-xs font-bold uppercase tracking-wider">Fecha y Hora</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ventasFalsas.map((venta) => (
                    <tr key={venta.id} className="hover:bg-indigo-50/50 transition-colors">
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800">
                          #{venta.id}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm font-medium text-slate-900">
                        {venta.usuario_nombre || "N/A"}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold bg-indigo-100 text-indigo-800">
                          {venta.cantidad_items} {venta.cantidad_items === 1 ? 'unidad' : 'unidades'}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-bold text-amber-600">
                        ${venta.total.toLocaleString("es-CL")}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-600">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-orange-100 text-orange-800 line-clamp-1 max-w-[200px]">
                            {venta.motivo || "-"}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-500">
                        {formatearFecha(venta.fecha_creacion)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
