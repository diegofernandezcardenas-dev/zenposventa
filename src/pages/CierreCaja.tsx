import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout";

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
  fecha_apertura: string;
}

export default function CierreCaja() {
  const navigate = useNavigate();
  const [turnoActivo, setTurnoActivo] = useState<Turno | null>(null);
  const [montoContado, setMontoContado] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [cargando, setCargando] = useState(false);
  const [verificando, setVerificando] = useState(true);

  useEffect(() => {
    cargarTurnoActivo();
  }, []);

  const cargarTurnoActivo = async () => {
    try {
      const turno = await invoke<Turno | null>("obtener_turno_activo");
      setTurnoActivo(turno);
    } catch (error) {
      console.error("Error al cargar turno activo:", error);
    } finally {
      setVerificando(false);
    }
  };

  const calcularMontoEsperado = () => {
    if (!turnoActivo) return 0;
    const efectivo = turnoActivo.total_efectivo || 0;
    const retiros = turnoActivo.total_retiros || 0;
    return turnoActivo.monto_inicial + efectivo - retiros;
  };

  const calcularDiferencia = () => {
    const contado = parseFloat(montoContado) || 0;
    return contado - calcularMontoEsperado();
  };

  const handleCerrarCaja = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!montoContado || parseFloat(montoContado) < 0) {
      alert("Debe ingresar el monto contado físicamente");
      return;
    }

    const diferencia = calcularDiferencia();
    const mensaje = diferencia === 0 
      ? "La caja cuadra perfectamente. ¿Desea cerrar la caja?"
      : diferencia > 0
      ? `Hay un sobrante de $${Math.abs(diferencia).toLocaleString("es-CL")}. ¿Desea cerrar la caja?`
      : `Hay un faltante de $${Math.abs(diferencia).toLocaleString("es-CL")}. ¿Desea cerrar la caja?`;

    if (!window.confirm(mensaje)) return;

    setCargando(true);

    try {
      await invoke("cerrar_caja", {
        turnoId: turnoActivo?.id,
        montoFinal: parseFloat(montoContado),
        observaciones: observaciones || null,
      });

      alert("Caja cerrada exitosamente");

      navigate("/dashboard");
    } catch (error) {
      alert(`Error al cerrar caja: ${error}`);
    } finally {
      setCargando(false);
    }
  };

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

  if (verificando) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-96">
          <p className="text-gray-500">Cargando información del turno...</p>
        </div>
      </DashboardLayout>
    );
  }

  if (!turnoActivo) {
    return (
      <DashboardLayout>
        <div className="max-w-2xl mx-auto p-6">
          <div className="bg-red-50 border-2 border-red-400 rounded-xl p-8 text-center">
            <div className="mb-4">
              <span className="text-6xl">❌</span>
            </div>
            <h2 className="text-2xl font-bold text-red-800 mb-4">
              No hay caja abierta
            </h2>
            <p className="text-red-700 mb-6">
              Debe abrir una caja antes de poder cerrarla.
            </p>
            <div className="flex gap-4 justify-center">
              <button
                onClick={() => navigate("/apertura-caja")}
                className="px-6 py-3 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-700 transition-colors"
              >
                Abrir Caja
              </button>
              <button
                onClick={() => navigate("/dashboard")}
                className="px-6 py-3 bg-gray-300 text-gray-700 font-semibold rounded-lg hover:bg-gray-400 transition-colors"
              >
                Volver al Dashboard
              </button>
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const montoEsperado = calcularMontoEsperado();
  const diferencia = calcularDiferencia();

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto p-6">
        <div className="bg-white rounded-xl shadow-lg p-8">
          <div className="text-center mb-8">
            <div className="mb-4">
              <span className="text-6xl">🔒</span>
            </div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              Cierre de Caja
            </h1>
            <p className="text-gray-600">
              Turno #{turnoActivo.id} - {turnoActivo.usuario_nombre}
            </p>
          </div>

          <form onSubmit={handleCerrarCaja} className="space-y-6">
            {/* Resumen del turno */}
            <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Resumen del Turno</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-600">Apertura</p>
                  <p className="font-semibold text-gray-900">{formatearFecha(turnoActivo.fecha_apertura)}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Monto Inicial</p>
                  <p className="font-semibold text-gray-900">${turnoActivo.monto_inicial.toLocaleString("es-CL")}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Ventas en Efectivo</p>
                  <p className="font-semibold text-green-600">${(turnoActivo.total_efectivo || 0).toLocaleString("es-CL")}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Ventas en Tarjeta</p>
                  <p className="font-semibold text-blue-600">${(turnoActivo.total_tarjeta || 0).toLocaleString("es-CL")}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Total Retiros</p>
                  <p className="font-semibold text-red-600">${(turnoActivo.total_retiros || 0).toLocaleString("es-CL")}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Total Transacciones</p>
                  <p className="font-semibold text-gray-900">{turnoActivo.total_ventas || 0}</p>
                </div>
              </div>
            </div>

            {/* Monto esperado */}
            <div className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-xl p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Cálculo de Efectivo</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Monto Inicial:</span>
                  <span className="font-semibold">${turnoActivo.monto_inicial.toLocaleString("es-CL")}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">+ Ventas en Efectivo:</span>
                  <span className="font-semibold text-green-600">+${(turnoActivo.total_efectivo || 0).toLocaleString("es-CL")}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">- Retiros:</span>
                  <span className="font-semibold text-red-600">-${(turnoActivo.total_retiros || 0).toLocaleString("es-CL")}</span>
                </div>
                <div className="border-t-2 border-gray-300 pt-2 flex justify-between">
                  <span className="font-bold text-gray-900">Efectivo Esperado:</span>
                  <span className="font-bold text-xl text-indigo-600">${montoEsperado.toLocaleString("es-CL")}</span>
                </div>
              </div>
            </div>

            {/* Monto contado */}
            <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Cierre de Efectivo</h3>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Monto Contado Físicamente (CLP) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-3.5 text-gray-500 font-medium text-lg">$</span>
                  <input
                    type="number"
                    required
                    min="0"
                    step="1"
                    value={montoContado}
                    onChange={(e) => setMontoContado(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-lg font-semibold"
                    placeholder="0"
                    autoFocus
                  />
                </div>
              </div>

              {/* Diferencia */}
              {montoContado && (
                <div className="mt-4 p-4 rounded-lg bg-white border-2 border-gray-200">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-gray-900">Diferencia:</span>
                    <span className={`font-bold text-2xl ${
                      diferencia === 0 ? "text-green-600" :
                      diferencia > 0 ? "text-yellow-600" :
                      "text-red-600"
                    }`}>
                      {diferencia === 0 ? "✓ CUADRA" :
                       diferencia > 0 ? `+$${diferencia.toLocaleString("es-CL")}` :
                       `-$${Math.abs(diferencia).toLocaleString("es-CL")}`}
                    </span>
                  </div>
                  {diferencia !== 0 && (
                    <p className="text-sm text-gray-600 mt-2 text-center">
                      {diferencia > 0 ? "Sobrante de efectivo" : "Faltante de efectivo"}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Observaciones */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Observaciones (Opcional)
              </label>
              <textarea
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all resize-none"
                rows={3}
                placeholder="Ingrese cualquier observación o nota sobre el cierre..."
              />
            </div>

            {/* Botones */}
            <div className="flex gap-4">
              <button
                type="button"
                onClick={() => navigate("/dashboard")}
                className="flex-1 px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-xl font-semibold hover:bg-gray-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={cargando}
                className="flex-1 px-6 py-3 bg-gradient-to-r from-red-600 to-red-700 text-white rounded-xl font-semibold hover:from-red-700 hover:to-red-800 transition-all shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {cargando ? (
                  <>
                    <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Cerrando...
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                    Cerrar Caja
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
}
