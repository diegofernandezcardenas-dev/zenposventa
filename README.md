# ZenPOS — Sistema de Punto de Venta

Aplicación de escritorio para gestión de ventas, inventario y caja, pensada para pequeños y medianos comercios. Desarrollada como aplicación nativa multiplataforma con **Tauri**, combinando un frontend en React/TypeScript con un backend en Rust para máximo rendimiento y una base de datos local SQLite (sin dependencia de servidores externos).

## Problema que resuelve

Muchos comercios pequeños operan con planillas manuales o sistemas de caja poco flexibles, sin trazabilidad clara de turnos, stock o retiros de mercadería. ZenPOS centraliza todo el flujo operativo diario: apertura y cierre de caja, ventas, control de stock y reportes, con control de acceso por rol.

## Funcionalidades principales

- **Gestión de ventas**: registro de ventas con carrito, soporte para productos a granel (por peso) y por unidad, múltiples métodos de pago.
- **Control de caja**: apertura y cierre de turno con monto inicial/final, historial de turnos por usuario.
- **Inventario**: administración de productos, categorías y subcategorías, con alertas automáticas de stock bajo.
- **Retiros controlados**: registro de retiros de mercadería/dinero fuera del flujo normal de venta, protegido por autenticación adicional y con motivo obligatorio, para mantener trazabilidad y evitar descuadres de caja.
- **Reportes**: reportes de ventas y de retiros exportables a PDF (con `jsPDF`), filtrables por método de pago, usuario y fecha.
- **Usuarios y roles**: dos roles (administrador y cajero) con acceso diferenciado a módulos sensibles (reportes, gestión de usuarios, retiros).
- **Dashboard**: resumen en tiempo real de ventas del día, transacciones, productos con stock bajo y turno activo.

## Stack técnico

| Capa | Tecnología |
|---|---|
| Frontend | React 19, TypeScript, React Router, Tailwind CSS |
| Backend / lógica nativa | Rust, vía comandos de Tauri (`#[tauri::command]`) |
| Base de datos | SQLite (acceso directo desde Rust) |
| Empaquetado | Tauri 2 (app de escritorio multiplataforma: Windows/macOS/Linux) |
| Exportación de reportes | jsPDF + jsPDF-AutoTable |

## Arquitectura

El frontend (React) nunca accede directamente a la base de datos: toda operación de datos pasa por comandos de Tauri implementados en Rust (`src-tauri/src/database.rs`), que expone funciones como `crear_venta`, `obtener_productos_stock_bajo`, `abrir_turno`, `cerrar_turno`, etc. Esto separa claramente la interfaz de usuario de la lógica de negocio y persistencia, y aprovecha Rust para las operaciones sobre la base de datos.

```
src/
├── pages/          # Vistas: Dashboard, Ventas, Productos, Reportes, Caja, Usuarios...
├── components/      # Componentes reutilizables (Sidebar, Navbar, rutas protegidas)
├── context/          # Contexto de autenticación y roles
src-tauri/
├── src/database.rs   # Lógica de acceso a datos y comandos expuestos al frontend
├── src/main.rs
```

## Cómo ejecutarlo localmente

Requisitos: Node.js, Rust y las dependencias del sistema para Tauri ([guía oficial](https://tauri.app/start/prerequisites/)).

```bash
npm install
npm run tauri dev
```

Para generar el instalador de escritorio:

```bash
npm run tauri build
```

## Estado del proyecto

Proyecto personal funcional, desarrollado de forma individual salvo por una contribución puntual de otro desarrollador en la configuración inicial. Próximas mejoras contempladas: sincronización en la nube y multi-sucursal.

---
Desarrollado por Diego Fernández y Hugo Aguilera.
