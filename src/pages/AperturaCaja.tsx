import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout";
import { useAuth } from "../context/AuthContext";

interface Turno {
  id: number;
  usuario_id: number;
  usuario_nombre: string | null;
  monto_inicial: number;
  estado: string;
  fecha_apertura: string;
}

export default function AperturaCaja() {
  const { usuario } = useAuth();
  const navigate = useNavigate();
  const [montoInicial, setMontoInicial] = useState("");
  const [cargando, setCargando] = useState(false);
  const [turnoActivo, setTurnoActivo] = useState<Turno | null>(null);
  const [verificando, setVerificando] = useState(true);

  useEffect(() => {
    verificarTurnoActivo();
  }, []);

  const verificarTurnoActivo = async () => {
    try {
      const turno = await invoke<Turno | null>("obtener_turno_activo");
      setTurnoActivo(turno);
    } catch (error) {
      console.error("Error al verificar turno activo:", error);
    } finally {
      setVerificando(false);
    }
  };

  const handleAbrirCaja = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!montoInicial || parseFloat(montoInicial) < 0) {
      alert("Debe ingresar un monto inicial válido");
      return;
    }

    setCargando(true);

    try {
      await invoke("abrir_caja", {
        usuarioId: usuario?.id,
        montoInicial: parseFloat(montoInicial),
      });

      alert("Caja abierta exitosamente");
      navigate("/ventas");
    } catch (error) {
      alert(`Error al abrir caja: ${error}`);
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
          <p className="text-gray-500">Verificando estado de caja...</p>
        </div>
      </DashboardLayout>
    );
  }

  if (turnoActivo) {
    return (
      <DashboardLayout>
        <div className="max-w-2xl mx-auto p-6">
          <div className="bg-yellow-50 border-2 border-yellow-400 rounded-xl p-8 text-center">
            <div className="mb-4">
              <span className="text-6xl">⚠️</span>
            </div>
            <h2 className="text-2xl font-bold text-yellow-800 mb-4">
              Ya existe una caja abierta
            </h2>
            <div className="bg-white rounded-lg p-6 mb-6 text-left">
              <div className="space-y-2">
                <p className="text-gray-700">
                  <span className="font-semibold">Turno #:</span> {turnoActivo.id}
                </p>
                <p className="text-gray-700">
                  <span className="font-semibold">Cajero:</span> {turnoActivo.usuario_nombre}
                </p>
                <p className="text-gray-700">
                  <span className="font-semibold">Monto Inicial:</span> ${turnoActivo.monto_inicial.toLocaleString("es-CL")}
                </p>
                <p className="text-gray-700">
                  <span className="font-semibold">Apertura:</span> {formatearFecha(turnoActivo.fecha_apertura)}
                </p>
              </div>
            </div>
            <p className="text-yellow-700 mb-6">
              Debe cerrar la caja actual antes de abrir una nueva.
            </p>
            <div className="flex gap-4 justify-center">
              <button
                onClick={() => navigate("/cierre-caja")}
                className="px-6 py-3 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700 transition-colors"
              >
                Ir a Cerrar Caja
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

  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto p-6">
        <div className="bg-white rounded-xl shadow-lg p-8">
          <div className="text-center mb-8">
            <div className="mb-4">
              <span className="text-6xl">🔓</span>
            </div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              Apertura de Caja
            </h1>
            <p className="text-gray-600">
              Ingrese el monto inicial con el que comienza el turno
            </p>
          </div>

          <form onSubmit={handleAbrirCaja} className="space-y-6">
            <div className="bg-gradient-to-br from-indigo-50 to-blue-50 rounded-xl p-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Cajero
                  </label>
                  <div className="px-4 py-3 bg-white border-2 border-gray-300 rounded-xl text-gray-700">
                    {usuario?.nombre} {usuario?.apellido_pat}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Monto Inicial (CLP) <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-3.5 text-gray-500 font-medium text-lg">
                      $
                    </span>
                    <input
                      type="number"
                      required
                      min="0"
                      step="1"
                      value={montoInicial}
                      onChange={(e) => setMontoInicial(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-lg font-semibold"
                      placeholder="0"
                      autoFocus
                    />
                  </div>
                  <p className="mt-2 text-xs text-gray-500">
                    Este es el dinero en efectivo con el que inicia el turno
                  </p>
                </div>
              </div>
            </div>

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
                className="flex-1 px-6 py-3 bg-gradient-to-r from-green-600 to-green-700 text-white rounded-xl font-semibold hover:from-green-700 hover:to-green-800 transition-all shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {cargando ? (
                  <>
                    <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Abriendo...
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 11V7a4 4 0 118 0m-4 8v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2z" />
                    </svg>
                    Abrir Caja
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
