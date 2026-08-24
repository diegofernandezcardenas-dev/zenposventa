import { invoke } from '@tauri-apps/api/core';
import { useState } from 'react';

export default function BotonGaveta() {
  const [modoRed, setModoRed] = useState(false);
  const [ipImpresora, setIpImpresora] = useState('192.168.1.12');
  const [puerto, setPuerto] = useState('9100');
  const [cargando, setCargando] = useState(false);
  const [mensaje, setMensaje] = useState('');

  const probarConexion = async () => {
    if (!modoRed) {
      setMensaje('Modo USB: no requiere prueba de conexión');
      return;
    }
    
    setCargando(true);
    setMensaje('');
    
    try {
      const resultado = await invoke<string>('probar_conexion_impresora', { 
        ipImpresora,
        puerto: parseInt(puerto) 
      });
      setMensaje(resultado);
    } catch (error) {
      setMensaje(`Error: ${error}`);
    } finally {
      setCargando(false);
    }
  };

  const abrirGaveta = async () => {
    setCargando(true);
    setMensaje('');
    
    try {
      const resultado = await invoke<string>('abrir_gaveta', 
        modoRed ? { 
          ipImpresora,
          puerto: parseInt(puerto) 
        } : {}
      );
      setMensaje(resultado);
    } catch (error) {
      setMensaje(`Error: ${error}`);
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 p-4 bg-white rounded-lg shadow">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-800">Control de Gaveta NT-405</h3>
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-600">Modo:</span>
          <button
            onClick={() => setModoRed(false)}
            className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
              !modoRed 
                ? 'bg-blue-600 text-white' 
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            USB
          </button>
          <button
            onClick={() => setModoRed(true)}
            className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
              modoRed 
                ? 'bg-blue-600 text-white' 
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            Red
          </button>
        </div>
      </div>
      
      {modoRed && (
        <div className="flex items-center gap-2">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              IP de la Impresora
            </label>
            <input
              type="text"
              value={ipImpresora}
              onChange={(e) => setIpImpresora(e.target.value)}
              placeholder="192.168.1.12"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={cargando}
            />
          </div>
          
          <div className="w-40">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Puerto
            </label>
            <select
              value={puerto}
              onChange={(e) => setPuerto(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={cargando}
            >
              <option value="9100">9100 (RAW)</option>
              <option value="9101">9101</option>
              <option value="9102">9102</option>
              <option value="515">515 (LPD)</option>
              <option value="631">631 (IPP)</option>
            </select>
          </div>
        </div>
      )}
      
      <div className="flex items-center gap-2">
        {modoRed && (
          <button
            onClick={probarConexion}
            disabled={cargando}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center gap-2"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.111 16.404a5.5 5.5 0 017.778 0M12 20h.01m-7.08-7.071c3.904-3.905 10.236-3.905 14.141 0M1.394 9.393c5.857-5.857 15.355-5.857 21.213 0" />
            </svg>
            Probar Conexión
          </button>
        )}
        
        <button
          onClick={abrirGaveta}
          disabled={cargando}
          className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {cargando ? (
            <>
              <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Abriendo...
            </>
          ) : (
            <>
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              Abrir Gaveta
            </>
          )}
        </button>
      </div>
      
      {mensaje && (
        <div className={`p-3 rounded-lg text-sm ${mensaje.includes('Error') || mensaje.includes('No se pudo') ? 'bg-red-100 text-red-700 border border-red-200' : 'bg-green-100 text-green-700 border border-green-200'}`}>
          {mensaje}
        </div>
      )}
      
      <div className="text-xs text-gray-500 border-t pt-2">
        <p className="font-medium mb-1">Configuración actual:</p>
        {modoRed ? (
          <ul className="list-disc list-inside space-y-1">
            <li>Modo: Red (TCP/IP directo a impresora)</li>
            <li>Puerto por defecto: 9100 (RAW)</li>
            <li>Asegúrate de que la impresora esté en la misma red</li>
          </ul>
        ) : (
          <ul className="list-disc list-inside space-y-1">
            <li>Modo: USB (Recomendado para XP-80C)</li>
            <li>Impresora: XP-80C por USB</li>
            <li>Gaveta: Conectada a la impresora por cable RJ45</li>
            <li>El comando se envía a través de la impresora USB</li>
          </ul>
        )}
      </div>
    </div>
  );
}
