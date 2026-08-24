import { useState, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { save } from "@tauri-apps/plugin-dialog";
import { writeFile } from "@tauri-apps/plugin-fs";
import DashboardLayout from "../components/DashboardLayout";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

interface Usuario {
  id: number;
  nombre: string;
  apellido_pat: string;
  apellido_mat: string;
  correo: string;
  rol: string;
}

interface ItemVentaDetallado {
  producto_id: number;
  producto_nombre: string;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
}

interface VentaDetallada {
  id: number;
  total: number;
  metodo_pago: string;
  usuario_id: number | null;
  usuario_nombre: string | null;
  fecha_creacion: string;
  items: ItemVentaDetallado[];
}

export default function ReporteVentas() {
  const [ventas, setVentas] = useState<VentaDetallada[]>([]);
  const [ventasFiltradas, setVentasFiltradas] = useState<VentaDetallada[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [filtroMetodo, setFiltroMetodo] = useState("todos");
  const [filtroPeriodo, setFiltroPeriodo] = useState("todos");
  const [ventaExpandida, setVentaExpandida] = useState<number | null>(null);
  const [cargando, setCargando] = useState(true);
  const [mostrarBoletaModal, setMostrarBoletaModal] = useState(false);
  const [ventaSeleccionada, setVentaSeleccionada] = useState<VentaDetallada | null>(null);
  const boletaRef = useRef<HTMLDivElement>(null);
  
  // Estados para el modal de informe
  const [mostrarModalInforme, setMostrarModalInforme] = useState(false);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [usuarioSeleccionado, setUsuarioSeleccionado] = useState("todos");
  const [tipoPeriodo, setTipoPeriodo] = useState<"dia" | "semana" | "mes">("mes");
  const [fechaEspecifica, setFechaEspecifica] = useState(new Date().toISOString().split('T')[0]);
  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaFin, setFechaFin] = useState("");
  const [mesSeleccionado, setMesSeleccionado] = useState(new Date().getMonth() + 1);
  const [anioSeleccionado, setAnioSeleccionado] = useState(new Date().getFullYear());
  
  // Estados de paginación
  const [paginaActual, setPaginaActual] = useState(1);
  const ventasPorPagina = 10;

  useEffect(() => {
    cargarVentas();
    cargarUsuarios();
  }, []);

  useEffect(() => {
    filtrarVentas();
    setPaginaActual(1); // Reset a página 1 cuando cambian los filtros
  }, [ventas, busqueda, filtroMetodo, filtroPeriodo]);

  const cargarVentas = async () => {
    try {
      const lista = await invoke<VentaDetallada[]>("obtener_ventas_detalladas");
      setVentas(lista);
    } catch (error) {
      console.error("Error al cargar ventas:", error);
    } finally {
      setCargando(false);
    }
  };

  const cargarUsuarios = async () => {
    try {
      const lista = await invoke<Usuario[]>("obtener_usuarios");
      setUsuarios(lista);
    } catch (error) {
      console.error("Error al cargar usuarios:", error);
    }
  };

  const filtrarVentas = () => {
    let resultado = ventas;

    // Filtro por periodo
    if (filtroPeriodo !== "todos") {
      const ahora = new Date();
      resultado = resultado.filter((v) => {
        const fechaVenta = new Date(v.fecha_creacion);
        
        switch (filtroPeriodo) {
          case "dia":
            return (
              fechaVenta.getDate() === ahora.getDate() &&
              fechaVenta.getMonth() === ahora.getMonth() &&
              fechaVenta.getFullYear() === ahora.getFullYear()
            );
          case "semana":
            const inicioSemana = new Date(ahora);
            inicioSemana.setDate(ahora.getDate() - ahora.getDay());
            inicioSemana.setHours(0, 0, 0, 0);
            const finSemana = new Date(inicioSemana);
            finSemana.setDate(inicioSemana.getDate() + 6);
            finSemana.setHours(23, 59, 59, 999);
            return fechaVenta >= inicioSemana && fechaVenta <= finSemana;
          case "mes":
            return (
              fechaVenta.getMonth() === ahora.getMonth() &&
              fechaVenta.getFullYear() === ahora.getFullYear()
            );
          case "anio":
            return fechaVenta.getFullYear() === ahora.getFullYear();
          default:
            return true;
        }
      });
    }

    if (filtroMetodo !== "todos") {
      resultado = resultado.filter((v) => v.metodo_pago.toLowerCase() === filtroMetodo);
    }

    if (busqueda.trim()) {
      const termino = busqueda.toLowerCase();
      resultado = resultado.filter(
        (v) =>
          v.usuario_nombre?.toLowerCase().includes(termino) ||
          v.fecha_creacion.includes(termino) ||
          v.items.some((item) => item.producto_nombre.toLowerCase().includes(termino))
      );
    }

    setVentasFiltradas(resultado);
  };

  // Cálculos de paginación
  const indiceUltimaVenta = paginaActual * ventasPorPagina;
  const indicePrimeraVenta = indiceUltimaVenta - ventasPorPagina;
  const ventasPaginadas = ventasFiltradas.slice(indicePrimeraVenta, indiceUltimaVenta);
  const totalPaginas = Math.ceil(ventasFiltradas.length / ventasPorPagina);

  const cambiarPagina = (numeroPagina: number) => {
    setPaginaActual(numeroPagina);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const formatearPrecio = (precio: number) => {
    return new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: "CLP",
    }).format(precio);
  };

  const formatearFecha = (fecha: string) => {
    const date = new Date(fecha);
    return date.toLocaleDateString("es-CL", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const toggleExpandir = (id: number) => {
    setVentaExpandida(ventaExpandida === id ? null : id);
  };

  const verBoleta = (venta: VentaDetallada) => {
    setVentaSeleccionada(venta);
    setMostrarBoletaModal(true);
  };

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
      
      const doc = ventanaImpresion.contentWindow?.document;
      if (doc) {
        doc.open();
        doc.write(`<html><head><title>Boleta</title>${estilos}</head><body>${contenido}</body></html>`);
        doc.close();
        
        setTimeout(() => {
          ventanaImpresion.contentWindow?.print();
          setTimeout(() => {
            document.body.removeChild(ventanaImpresion);
          }, 100);
        }, 250);
      }
    }
  };

  const calcularTotalVentas = () => {
    return ventasFiltradas.reduce((sum, v) => sum + v.total, 0);
  };

  const generarInforme = async () => {
    console.log("Generando informe...");
    console.log("Usuario seleccionado:", usuarioSeleccionado);
    console.log("Tipo de período:", tipoPeriodo);
    console.log("Total de ventas:", ventas.length);

    // Filtrar ventas según el tipo de período
    const ventasInforme = ventas.filter((v) => {
      const fechaVenta = new Date(v.fecha_creacion);
      
      // Filtrar por usuario
      const coincideUsuario =
        usuarioSeleccionado === "todos" ||
        v.usuario_id?.toString() === usuarioSeleccionado;

      if (!coincideUsuario) return false;

      // Filtrar por período
      if (tipoPeriodo === "dia") {
        const fechaSeleccionada = new Date(fechaEspecifica + "T00:00:00");
        const ventaFecha = new Date(fechaVenta.getFullYear(), fechaVenta.getMonth(), fechaVenta.getDate());
        const seleccionadaFecha = new Date(fechaSeleccionada.getFullYear(), fechaSeleccionada.getMonth(), fechaSeleccionada.getDate());
        return ventaFecha.getTime() === seleccionadaFecha.getTime();
      } else if (tipoPeriodo === "semana") {
        const inicio = new Date(fechaInicio + "T00:00:00");
        const fin = new Date(fechaFin + "T23:59:59");
        return fechaVenta >= inicio && fechaVenta <= fin;
      } else if (tipoPeriodo === "mes") {
        const mesVenta = fechaVenta.getMonth() + 1;
        const anioVenta = fechaVenta.getFullYear();
        return mesVenta === mesSeleccionado && anioVenta === anioSeleccionado;
      }

      return false;
    });

    console.log("Ventas filtradas:", ventasInforme.length);

    if (ventasInforme.length === 0) {
      alert("No hay ventas para generar el informe con los filtros seleccionados");
      setMostrarModalInforme(false);
      return;
    }

    try {
      console.log("Creando PDF...");
      
      // Crear PDF
      const doc = new jsPDF();
      
      // Título
      doc.setFontSize(18);
      doc.setFont("helvetica", "bold");
      doc.text("INFORME DE VENTAS", 105, 20, { align: "center" });
      
      // Información del informe
      doc.setFontSize(11);
      doc.setFont("helvetica", "normal");
      
      // Generar descripción del período
      let descripcionPeriodo = "";
      if (tipoPeriodo === "dia") {
        const fecha = new Date(fechaEspecifica);
        descripcionPeriodo = `Dia: ${fecha.toLocaleDateString("es-CL", { 
          weekday: 'long', 
          year: 'numeric', 
          month: 'long', 
          day: 'numeric' 
        })}`;
      } else if (tipoPeriodo === "semana") {
        const inicio = new Date(fechaInicio);
        const fin = new Date(fechaFin);
        descripcionPeriodo = `Semana: ${inicio.toLocaleDateString("es-CL")} - ${fin.toLocaleDateString("es-CL")}`;
      } else if (tipoPeriodo === "mes") {
        const nombreMes = new Date(anioSeleccionado, mesSeleccionado - 1).toLocaleDateString("es-CL", { month: "long" });
        descripcionPeriodo = `Mes: ${nombreMes.charAt(0).toUpperCase() + nombreMes.slice(1)} ${anioSeleccionado}`;
      }
      
      doc.text(`Periodo: ${descripcionPeriodo}`, 14, 35);
      
      const usuarioObj = usuarios.find(u => u.id.toString() === usuarioSeleccionado);
      const usuarioNombre = usuarioSeleccionado === "todos" 
        ? "Todos los usuarios" 
        : usuarioObj ? `${usuarioObj.nombre} ${usuarioObj.apellido_pat}` : "Usuario no encontrado";
      
      doc.text(`Vendedor: ${usuarioNombre}`, 14, 42);
      doc.text(`Fecha de generacion: ${new Date().toLocaleDateString("es-CL")}`, 14, 49);

      // Estadísticas generales
      console.log("Métodos de pago en ventas:", ventasInforme.map(v => v.metodo_pago));
      
      const totalVentas = ventasInforme.reduce((sum, v) => sum + v.total, 0);
      const totalEfectivo = ventasInforme
        .filter(v => v.metodo_pago.toLowerCase() === "efectivo")
        .reduce((sum, v) => sum + v.total, 0);
      const totalTarjeta = ventasInforme
        .filter(v => v.metodo_pago.toLowerCase() === "tarjeta" || v.metodo_pago.toLowerCase() === "debito" || v.metodo_pago.toLowerCase() === "débito")
        .reduce((sum, v) => sum + v.total, 0);
      
      console.log("Total efectivo:", totalEfectivo);
      console.log("Total tarjeta:", totalTarjeta);
      console.log("Total ventas:", totalVentas);
      
      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.text("RESUMEN", 14, 60);
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.text(`Total de transacciones: ${ventasInforme.length}`, 14, 67);
      doc.text(`Monto total: ${formatearPrecio(totalVentas)}`, 14, 74);
      doc.text(`Total en efectivo: ${formatearPrecio(totalEfectivo)}`, 14, 81);
      doc.text(`Total en tarjeta: ${formatearPrecio(totalTarjeta)}`, 14, 88);

      console.log("Generando tabla...");

      // Tabla de ventas
      const tableData = ventasInforme.map((venta) => [
        `#${venta.id}`,
        new Date(venta.fecha_creacion).toLocaleDateString("es-CL"),
        venta.usuario_nombre || "Sin asignar",
        venta.metodo_pago,
        formatearPrecio(venta.total),
      ]);

      autoTable(doc, {
        startY: 95,
        head: [["ID", "Fecha", "Vendedor", "Metodo", "Total"]],
        body: tableData,
        theme: "striped",
        headStyles: { fillColor: [79, 70, 229] },
        styles: { fontSize: 9 },
      });

      console.log("Guardando PDF...");

      // Guardar PDF usando la API de Tauri
      let nombreArchivo = "";
      if (tipoPeriodo === "dia") {
        const fecha = new Date(fechaEspecifica).toLocaleDateString("es-CL").replace(/\//g, "-");
        nombreArchivo = `Informe_Ventas_${fecha}_${usuarioNombre.replace(/ /g, "_")}.pdf`;
      } else if (tipoPeriodo === "semana") {
        const inicio = new Date(fechaInicio).toLocaleDateString("es-CL").replace(/\//g, "-");
        const fin = new Date(fechaFin).toLocaleDateString("es-CL").replace(/\//g, "-");
        nombreArchivo = `Informe_Ventas_Semana_${inicio}_a_${fin}.pdf`;
      } else if (tipoPeriodo === "mes") {
        const nombreMes = new Date(anioSeleccionado, mesSeleccionado - 1).toLocaleDateString("es-CL", { month: "long" });
        nombreArchivo = `Informe_Ventas_${nombreMes}_${anioSeleccionado}_${usuarioNombre.replace(/ /g, "_")}.pdf`;
      }
      
      // Convertir el PDF a ArrayBuffer
      const pdfBlob = doc.output("arraybuffer");
      const pdfArray = new Uint8Array(pdfBlob);
      
      // Abrir diálogo para guardar archivo
      const filePath = await save({
        defaultPath: nombreArchivo,
        filters: [{
          name: "PDF",
          extensions: ["pdf"]
        }]
      });
      
      if (filePath) {
        await writeFile(filePath, pdfArray);
        console.log("PDF guardado exitosamente en:", filePath);
        alert("PDF generado exitosamente");
      }
      
      setMostrarModalInforme(false);
    } catch (error) {
      console.error("Error al generar PDF:", error);
      alert("Error al generar el PDF. Revisa la consola para más detalles.");
    }
  };

  return (
    <DashboardLayout>
      <div className="mb-6 flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Reporte de Ventas</h1>
          <p className="text-gray-600 mt-1">Historial completo de transacciones</p>
        </div>
        <button
          onClick={() => setMostrarModalInforme(true)}
          className="px-6 py-3 bg-gradient-to-r from-indigo-600 to-indigo-700 text-white font-semibold rounded-lg shadow-lg hover:from-indigo-700 hover:to-indigo-800 transition-all flex items-center gap-2"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          Generar Informe PDF
        </button>
      </div>

      {/* Filtros y estadísticas */}
      <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          {/* Búsqueda */}
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Buscar
            </label>
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por vendedor, producto o fecha..."
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>

          {/* Filtro por periodo */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Periodo
            </label>
            <select
              value={filtroPeriodo}
              onChange={(e) => setFiltroPeriodo(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            >
              <option value="todos">Todos</option>
              <option value="dia">Hoy</option>
              <option value="semana">Esta Semana</option>
              <option value="mes">Este Mes</option>
              <option value="anio">Este Año</option>
            </select>
          </div>

          {/* Filtro por método de pago */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Método de Pago
            </label>
            <select
              value={filtroMetodo}
              onChange={(e) => setFiltroMetodo(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            >
              <option value="todos">Todos</option>
              <option value="efectivo">Efectivo</option>
              <option value="tarjeta">Tarjeta</option>
            </select>
          </div>
        </div>

        {/* Estadísticas */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t">
          <div className="text-center">
            <p className="text-sm text-gray-600">Total de Ventas</p>
            <p className="text-2xl font-bold text-gray-900">{ventasFiltradas.length}</p>
          </div>
          <div className="text-center">
            <p className="text-sm text-gray-600">Monto Total</p>
            <p className="text-2xl font-bold text-green-600">
              {formatearPrecio(calcularTotalVentas())}
            </p>
          </div>
        </div>
      </div>

      {/* Tabla de ventas */}
      <div className="bg-white rounded-xl shadow-lg overflow-hidden">
        {cargando ? (
          <div className="p-8 text-center">
            <p className="text-gray-500">Cargando ventas...</p>
          </div>
        ) : ventasFiltradas.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-gray-500">No se encontraron ventas</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    ID
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Fecha
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Vendedor
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Método de Pago
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Total
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {ventasPaginadas.map((venta) => (
                  <>
                    <tr key={venta.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        #{venta.id}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {formatearFecha(venta.fecha_creacion)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {venta.usuario_nombre || "Sin asignar"}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                            venta.metodo_pago.toLowerCase() === "efectivo"
                              ? "bg-green-100 text-green-800"
                              : "bg-blue-100 text-blue-800"
                          }`}
                        >
                          {venta.metodo_pago}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-gray-900">
                        {formatearPrecio(venta.total)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center text-sm">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => toggleExpandir(venta.id)}
                            className="text-indigo-600 hover:text-indigo-900 font-medium"
                          >
                            {ventaExpandida === venta.id ? "Ocultar" : "Ver"} Detalle
                          </button>
                          <button
                            onClick={() => verBoleta(venta)}
                            className="px-3 py-1 bg-green-600 hover:bg-green-700 text-white text-xs font-medium rounded-lg transition-colors flex items-center gap-1"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                            </svg>
                            Boleta
                          </button>
                        </div>
                      </td>
                    </tr>
                    {ventaExpandida === venta.id && (
                      <tr>
                        <td colSpan={6} className="px-6 py-4 bg-gray-50">
                          <div className="space-y-2">
                            <h4 className="font-semibold text-gray-900 mb-3">
                              Productos Vendidos:
                            </h4>
                            <div className="bg-white rounded-lg p-4 shadow-sm">
                              <table className="min-w-full">
                                <thead>
                                  <tr className="border-b">
                                    <th className="text-left py-2 text-sm font-medium text-gray-700">
                                      Producto
                                    </th>
                                    <th className="text-center py-2 text-sm font-medium text-gray-700">
                                      Cantidad
                                    </th>
                                    <th className="text-right py-2 text-sm font-medium text-gray-700">
                                      Precio Unit.
                                    </th>
                                    <th className="text-right py-2 text-sm font-medium text-gray-700">
                                      Subtotal
                                    </th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {venta.items.map((item, idx) => (
                                    <tr key={idx} className="border-b last:border-0">
                                      <td className="py-2 text-sm text-gray-900">
                                        {item.producto_nombre}
                                      </td>
                                      <td className="py-2 text-sm text-center text-gray-600">
                                        {item.cantidad}
                                      </td>
                                      <td className="py-2 text-sm text-right text-gray-600">
                                        {formatearPrecio(item.precio_unitario)}
                                      </td>
                                      <td className="py-2 text-sm text-right font-medium text-gray-900">
                                        {formatearPrecio(item.subtotal)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                ))}
              </tbody>
            </table>
          </div>
        )}
        
        {/* Paginación */}
        {!cargando && totalPaginas > 1 && (
          <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
              <div className="flex-1 flex justify-between sm:hidden">
                <button
                  onClick={() => cambiarPagina(paginaActual - 1)}
                  disabled={paginaActual === 1}
                  className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Anterior
                </button>
                <button
                  onClick={() => cambiarPagina(paginaActual + 1)}
                  disabled={paginaActual === totalPaginas}
                  className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Siguiente
                </button>
              </div>
              <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm text-gray-700">
                    Mostrando <span className="font-medium">{indicePrimeraVenta + 1}</span> a{" "}
                    <span className="font-medium">{Math.min(indiceUltimaVenta, ventasFiltradas.length)}</span> de{" "}
                    <span className="font-medium">{ventasFiltradas.length}</span> resultados
                  </p>
                </div>
                <div>
                  <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                    <button
                      onClick={() => cambiarPagina(paginaActual - 1)}
                      disabled={paginaActual === 1}
                      className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <span className="sr-only">Anterior</span>
                      <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    </button>
                    
                    {[...Array(totalPaginas)].map((_, index) => {
                      const numeroPagina = index + 1;
                      // Mostrar solo algunas páginas alrededor de la actual
                      if (
                        numeroPagina === 1 ||
                        numeroPagina === totalPaginas ||
                        (numeroPagina >= paginaActual - 1 && numeroPagina <= paginaActual + 1)
                      ) {
                        return (
                          <button
                            key={numeroPagina}
                            onClick={() => cambiarPagina(numeroPagina)}
                            className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                              paginaActual === numeroPagina
                                ? "z-10 bg-indigo-50 border-indigo-500 text-indigo-600"
                                : "bg-white border-gray-300 text-gray-500 hover:bg-gray-50"
                            }`}
                          >
                            {numeroPagina}
                          </button>
                        );
                      } else if (
                        numeroPagina === paginaActual - 2 ||
                        numeroPagina === paginaActual + 2
                      ) {
                        return <span key={numeroPagina} className="relative inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-700">...</span>;
                      }
                      return null;
                    })}
                    
                    <button
                      onClick={() => cambiarPagina(paginaActual + 1)}
                      disabled={paginaActual === totalPaginas}
                      className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <span className="sr-only">Siguiente</span>
                      <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                      </svg>
                    </button>
                  </nav>
                </div>
              </div>
            </div>
        )}
      </div>

      {/* Modal de generación de informe */}
      {mostrarModalInforme && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl p-8 max-w-md w-full mx-4">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-gray-900">Generar Informe PDF</h2>
              <button
                onClick={() => setMostrarModalInforme(false)}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="space-y-4">
              {/* Selector de tipo de período */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Tipo de Periodo
                </label>
                <select
                  value={tipoPeriodo}
                  onChange={(e) => setTipoPeriodo(e.target.value as "dia" | "semana" | "mes")}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                >
                  <option value="dia">Dia especifico</option>
                  <option value="semana">Rango de fechas (semana)</option>
                  <option value="mes">Mes completo</option>
                </select>
              </div>

              {/* Campos condicionales según el tipo de período */}
              {tipoPeriodo === "dia" && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Fecha
                  </label>
                  <input
                    type="date"
                    value={fechaEspecifica}
                    onChange={(e) => setFechaEspecifica(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>
              )}

              {tipoPeriodo === "semana" && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Desde
                    </label>
                    <input
                      type="date"
                      value={fechaInicio}
                      onChange={(e) => setFechaInicio(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Hasta
                    </label>
                    <input
                      type="date"
                      value={fechaFin}
                      onChange={(e) => setFechaFin(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>
                </>
              )}

              {tipoPeriodo === "mes" && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Mes
                    </label>
                    <select
                      value={mesSeleccionado}
                      onChange={(e) => setMesSeleccionado(parseInt(e.target.value))}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    >
                      <option value={1}>Enero</option>
                      <option value={2}>Febrero</option>
                      <option value={3}>Marzo</option>
                      <option value={4}>Abril</option>
                      <option value={5}>Mayo</option>
                      <option value={6}>Junio</option>
                      <option value={7}>Julio</option>
                      <option value={8}>Agosto</option>
                      <option value={9}>Septiembre</option>
                      <option value={10}>Octubre</option>
                      <option value={11}>Noviembre</option>
                      <option value={12}>Diciembre</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Año
                    </label>
                    <select
                      value={anioSeleccionado}
                      onChange={(e) => setAnioSeleccionado(parseInt(e.target.value))}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    >
                      {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i).map((year) => (
                        <option key={year} value={year}>
                          {year}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              {/* Selector de usuario */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Vendedor
                </label>
                <select
                  value={usuarioSeleccionado}
                  onChange={(e) => setUsuarioSeleccionado(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                >
                  <option value="todos">Todos los vendedores</option>
                  {usuarios.map((usuario) => (
                    <option key={usuario.id} value={usuario.id}>
                      {usuario.nombre} {usuario.apellido_pat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Botones */}
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setMostrarModalInforme(false)}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 font-medium rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={generarInforme}
                className="flex-1 px-4 py-2 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 transition-colors"
              >
                Generar PDF
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de vista previa de boleta */}
      {mostrarBoletaModal && ventaSeleccionada && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl p-6 max-w-sm w-full mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold text-gray-900">Boleta - Venta #{ventaSeleccionada.id}</h2>
              <button
                onClick={() => {
                  setMostrarBoletaModal(false);
                  setVentaSeleccionada(null);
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
                <h1 className="text-xl font-bold">AMASANDERIA DULCEPAN</h1>
                <p className="text-xs text-gray-600">sistema pos para minimarket</p>
              </div>

              <div className="boleta-info text-xs mb-3 space-y-1">
                <div className="boleta-info-row flex justify-between">
                  <span>Boleta N°:</span>
                  <span className="font-bold">#{ventaSeleccionada.id}</span>
                </div>
                <div className="boleta-info-row flex justify-between">
                  <span>Fecha:</span>
                  <span>{formatearFecha(ventaSeleccionada.fecha_creacion)}</span>
                </div>
                <div className="boleta-info-row flex justify-between">
                  <span>Vendedor:</span>
                  <span>{ventaSeleccionada.usuario_nombre || "Sin asignar"}</span>
                </div>
                <div className="boleta-info-row flex justify-between">
                  <span>Método:</span>
                  <span>{ventaSeleccionada.metodo_pago === "efectivo" ? "Efectivo" : "Tarjeta"}</span>
                </div>
              </div>

              <div className="boleta-productos border-t border-b border-dashed border-gray-400 py-3 my-3">
                {ventaSeleccionada.items.map((item, index) => (
                  <div key={index} className="boleta-producto mb-2 text-xs">
                    <div className="boleta-producto-nombre font-bold">{item.producto_nombre}</div>
                    <div className="boleta-producto-detalle flex justify-between mt-1">
                      <span>{item.cantidad} x ${item.precio_unitario.toLocaleString("es-CL")}</span>
                      <span className="font-bold">${item.subtotal.toLocaleString("es-CL")}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="boleta-totales text-sm">
                <div className="boleta-total-row boleta-total-final flex justify-between font-bold text-base border-t-2 border-gray-800 pt-2 mt-2">
                  <span>TOTAL:</span>
                  <span>${ventaSeleccionada.total.toLocaleString("es-CL")}</span>
                </div>
              </div>

              <div className="boleta-footer text-center mt-4 border-t border-dashed border-gray-400 pt-3 text-xs">
                <p>¡Gracias por su compra!</p>
                <p className="text-gray-600">Amasanderia dulcepan</p>
              </div>
            </div>

            <div className="flex gap-3 mt-4">
              <button
                onClick={() => {
                  setMostrarBoletaModal(false);
                  setVentaSeleccionada(null);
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
    </DashboardLayout>
  );
}
