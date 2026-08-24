mod database;

use database::{BaseDatos, Producto, Usuario, ItemVentaFalsa, VentaDetallada, Turno};
use std::sync::Mutex;
use tauri::{Manager, State};

struct AppState {
    db: Mutex<BaseDatos>,
}

// Estructura para el registro de usuario
#[derive(serde::Deserialize)]
struct RegistroUsuario {
    nombre: String,
    apellido_pat: String,
    apellido_mat: String,
    rut: String,
    correo: String,
    contrasena: String,
    rol: String, // "administrador" o "cajero"
}

// Estructura para el login
#[derive(serde::Deserialize)]
struct LoginUsuario {
    correo: String,
    contrasena: String,
}

// Estructura para actualizar usuario
#[derive(serde::Deserialize)]
struct ActualizarUsuario {
    id: i64,
    nombre: String,
    apellido_pat: String,
    apellido_mat: String,
    rut: String,
    correo: String,
}

// Estructura para cambiar contraseña
#[derive(serde::Deserialize)]
struct CambiarContrasena {
    id: i64,
    contrasena_actual: String,
    contrasena_nueva: String,
}

// Comando simple de prueba
#[tauri::command]
fn saludar(nombre: &str) -> String {
    format!("¡Hola, {}! Bienvenido a ZenPOS", nombre)
}

// Comandos de autenticación
#[tauri::command]
fn registrar_usuario(datos: RegistroUsuario, state: State<AppState>) -> Result<String, String> {
    let db = state.db.lock().unwrap();
    
    // Verificar si el correo ya existe
    if let Ok(Some(_)) = db.buscar_usuario_por_correo(&datos.correo) {
        return Err("El correo ya está registrado".to_string());
    }
    
    // Verificar si el RUT ya existe
    if let Ok(Some(_)) = db.buscar_usuario_por_rut(&datos.rut) {
        return Err("El RUT ya está registrado".to_string());
    }
    
    // Hash de la contraseña
    let hash = bcrypt::hash(&datos.contrasena, bcrypt::DEFAULT_COST)
        .map_err(|e| format!("Error al encriptar contraseña: {}", e))?;
    
    // Crear usuario
    db.crear_usuario(
        &datos.nombre,
        &datos.apellido_pat,
        &datos.apellido_mat,
        &datos.rut,
        &datos.correo,
        &hash,
        &datos.rol,
    )
    .map_err(|e| format!("Error al crear usuario: {}", e))?;
    
    Ok("Usuario registrado exitosamente".to_string())
}

#[tauri::command]
fn iniciar_sesion(datos: LoginUsuario, state: State<AppState>) -> Result<Usuario, String> {
    let db = state.db.lock().unwrap();
    
    // Buscar usuario por correo
    let usuario = db
        .buscar_usuario_por_correo(&datos.correo)
        .map_err(|e| format!("Error al buscar usuario: {}", e))?
        .ok_or("Correo o contraseña incorrectos")?;
    
    // Verificar contraseña
    let hash = usuario.contrasena_hash.as_ref().unwrap();
    let valido = bcrypt::verify(&datos.contrasena, hash)
        .map_err(|e| format!("Error al verificar contraseña: {}", e))?;
    
    if !valido {
        return Err("Correo o contraseña incorrectos".to_string());
    }
    
    // Retornar usuario sin el hash de contraseña
    Ok(Usuario {
        id: usuario.id,
        nombre: usuario.nombre,
        apellido_pat: usuario.apellido_pat,
        apellido_mat: usuario.apellido_mat,
        rut: usuario.rut,
        correo: usuario.correo,
        rol: usuario.rol,
        contrasena_hash: None,
    })
}

#[tauri::command]
fn obtener_usuarios(state: State<AppState>) -> Result<Vec<Usuario>, String> {
    let db = state.db.lock().unwrap();
    db.obtener_todos_usuarios()
        .map_err(|e| format!("Error al obtener usuarios: {}", e))
}

#[tauri::command]
fn actualizar_usuario(datos: ActualizarUsuario, state: State<AppState>) -> Result<String, String> {
    let db = state.db.lock().unwrap();
    
    db.actualizar_usuario(
        datos.id,
        &datos.nombre,
        &datos.apellido_pat,
        &datos.apellido_mat,
        &datos.rut,
        &datos.correo,
    )
    .map_err(|e| format!("Error al actualizar usuario: {}", e))?;
    
    Ok("Usuario actualizado exitosamente".to_string())
}

#[tauri::command]
fn cambiar_contrasena(datos: CambiarContrasena, state: State<AppState>) -> Result<String, String> {
    let db = state.db.lock().unwrap();
    
    // Si se proporciona contraseña actual, verificarla (cambio de contraseña propio)
    // Si está vacía, asumir que es un admin cambiando contraseña de otro usuario
    if !datos.contrasena_actual.is_empty() {
        let usuario = db.buscar_usuario_por_id(datos.id)
            .map_err(|e| format!("Error al buscar usuario: {}", e))?
            .ok_or("Usuario no encontrado")?;
        
        if let Some(hash) = &usuario.contrasena_hash {
            let valido = bcrypt::verify(&datos.contrasena_actual, hash)
                .map_err(|e| format!("Error al verificar contraseña: {}", e))?;
            
            if !valido {
                return Err("La contraseña actual es incorrecta".to_string());
            }
        }
    }
    
    let nuevo_hash = bcrypt::hash(&datos.contrasena_nueva, bcrypt::DEFAULT_COST)
        .map_err(|e| format!("Error al encriptar contraseña: {}", e))?;
    
    db.actualizar_contrasena(datos.id, &nuevo_hash)
        .map_err(|e| format!("Error al actualizar contraseña: {}", e))?;
    
    Ok("Contraseña actualizada exitosamente".to_string())
}

#[tauri::command]
fn establecer_contrasena_retiros(contrasena: String, state: State<AppState>) -> Result<String, String> {
    let db = state.db.lock().unwrap();
    
    let hash = bcrypt::hash(&contrasena, bcrypt::DEFAULT_COST)
        .map_err(|e| format!("Error al encriptar contraseña: {}", e))?;
    
    db.establecer_contrasena_retiros(&hash)
        .map_err(|e| format!("Error al establecer contraseña de retiros: {}", e))?;
    
    Ok("Contraseña de retiros establecida exitosamente".to_string())
}

#[tauri::command]
fn verificar_contrasena_retiros(contrasena: String, state: State<AppState>) -> Result<bool, String> {
    let db = state.db.lock().unwrap();
    
    let hash = db.obtener_contrasena_retiros()
        .map_err(|e| format!("Error al obtener contraseña de retiros: {}", e))?;
    
    // Si no hay contraseña establecida, permitir acceso
    if hash.is_empty() {
        return Ok(true);
    }
    
    let valido = bcrypt::verify(&contrasena, &hash)
        .map_err(|e| format!("Error al verificar contraseña: {}", e))?;
    
    Ok(valido)
}

#[tauri::command]
fn obtener_productos(state: State<AppState>) -> Result<Vec<Producto>, String> {
    let db = state.db.lock().unwrap();
    db.obtener_productos()
        .map_err(|e| format!("Error al obtener productos: {}", e))
}

#[tauri::command]
fn agregar_producto(producto: Producto, state: State<AppState>) -> Result<i64, String> {
    let db = state.db.lock().unwrap();
    db.agregar_producto(&producto)
        .map_err(|e| format!("Error al agregar producto: {}", e))
}

#[tauri::command]
fn actualizar_producto(producto: Producto, state: State<AppState>) -> Result<String, String> {
    let db = state.db.lock().unwrap();
    db.actualizar_producto(&producto)
        .map_err(|e| format!("Error al actualizar producto: {}", e))?;
    Ok("Producto actualizado exitosamente".to_string())
}

#[tauri::command]
fn eliminar_producto(id: i64, state: State<AppState>) -> Result<String, String> {
    let db = state.db.lock().unwrap();
    db.eliminar_producto(id)
        .map_err(|e| format!("Error al eliminar producto: {}", e))?;
    Ok("Producto eliminado exitosamente".to_string())
}

#[tauri::command]
fn crear_categoria(nombre: String, state: State<AppState>) -> Result<i64, String> {
    let db = state.db.lock().unwrap();
    db.crear_categoria(&nombre)
        .map_err(|e| format!("Error al crear categoría: {}", e))
}

#[tauri::command]
fn obtener_categorias(state: State<AppState>) -> Result<Vec<database::Categoria>, String> {
    let db = state.db.lock().unwrap();
    db.obtener_categorias()
        .map_err(|e| format!("Error al obtener categorías: {}", e))
}

#[tauri::command]
fn crear_subcategoria(nombre: String, categoria_id: i64, state: State<AppState>) -> Result<i64, String> {
    let db = state.db.lock().unwrap();
    db.crear_subcategoria(&nombre, categoria_id)
        .map_err(|e| format!("Error al crear subcategoría: {}", e))
}

#[tauri::command]
fn obtener_subcategorias(categoria_id: i64, state: State<AppState>) -> Result<Vec<database::Subcategoria>, String> {
    let db = state.db.lock().unwrap();
    db.obtener_subcategorias(categoria_id)
        .map_err(|e| format!("Error al obtener subcategorías: {}", e))
}

// Comandos de ventas
#[tauri::command]
fn crear_venta(total: f64, metodo_pago: String, usuario_id: Option<i64>, state: State<AppState>) -> Result<i64, String> {
    let db = state.db.lock().unwrap();
    db.crear_venta(total, &metodo_pago, usuario_id)
        .map_err(|e| format!("Error al crear venta: {}", e))
}

#[tauri::command]
fn agregar_item_venta(item: database::ItemVenta, state: State<AppState>) -> Result<String, String> {
    let db = state.db.lock().unwrap();
    db.agregar_item_venta(&item)
        .map_err(|e| format!("Error al agregar item de venta: {}", e))?;
    Ok("Item agregado exitosamente".to_string())
}

#[tauri::command]
fn actualizar_stock(producto_id: i64, cantidad_vendida: i32, state: State<AppState>) -> Result<String, String> {
    let db = state.db.lock().unwrap();
    db.actualizar_stock(producto_id, cantidad_vendida)
        .map_err(|e| format!("Error al actualizar stock: {}", e))?;
    Ok("Stock actualizado exitosamente".to_string())
}

#[tauri::command]
fn crear_venta_falsa(total: f64, usuario_id: i64, motivo: Option<String>, state: State<AppState>) -> Result<i64, String> {
    let db = state.db.lock().unwrap();
    let id = db.crear_venta_falsa(total, usuario_id, motivo.as_deref())
        .map_err(|e| format!("Error al crear venta falsa: {}", e))?;
    Ok(id)
}

#[tauri::command]
fn agregar_item_venta_falsa(item: ItemVentaFalsa, state: State<AppState>) -> Result<String, String> {
    let db = state.db.lock().unwrap();
    db.agregar_item_venta_falsa(&item)
        .map_err(|e| format!("Error al agregar item de venta falsa: {}", e))?;
    Ok("Item agregado exitosamente".to_string())
}

#[tauri::command]
fn obtener_ventas_falsas(state: State<AppState>) -> Result<Vec<database::VentaFalsa>, String> {
    let db = state.db.lock().unwrap();
    let ventas = db.obtener_ventas_falsas()
        .map_err(|e| format!("Error al obtener ventas falsas: {}", e))?;
    Ok(ventas)
}

#[tauri::command]
fn obtener_total_ventas_falsas_mes(mes: i32, anio: i32, state: State<AppState>) -> Result<f64, String> {
    let db = state.db.lock().unwrap();
    let total = db.obtener_total_ventas_falsas_mes(mes, anio)
        .map_err(|e| format!("Error al obtener total de ventas falsas del mes: {}", e))?;
    Ok(total)
}

#[tauri::command]
fn obtener_total_ventas_falsas_anio(anio: i32, state: State<AppState>) -> Result<f64, String> {
    let db = state.db.lock().unwrap();
    let total = db.obtener_total_ventas_falsas_anio(anio)
        .map_err(|e| format!("Error al obtener total de ventas falsas del año: {}", e))?;
    Ok(total)
}

#[tauri::command]
fn obtener_ventas_del_dia(state: State<AppState>) -> Result<f64, String> {
    let db = state.db.lock().unwrap();
    let total = db.obtener_ventas_del_dia()
        .map_err(|e| format!("Error al obtener ventas del día: {}", e))?;
    Ok(total)
}

#[tauri::command]
fn obtener_numero_transacciones_del_dia(state: State<AppState>) -> Result<i64, String> {
    let db = state.db.lock().unwrap();
    let count = db.obtener_numero_transacciones_del_dia()
        .map_err(|e| format!("Error al obtener transacciones del día: {}", e))?;
    Ok(count)
}

#[tauri::command]
fn obtener_total_productos(state: State<AppState>) -> Result<i64, String> {
    let db = state.db.lock().unwrap();
    let count = db.obtener_total_productos()
        .map_err(|e| format!("Error al obtener total de productos: {}", e))?;
    Ok(count)
}

#[tauri::command]
fn obtener_productos_stock_bajo(state: State<AppState>) -> Result<Vec<Producto>, String> {
    let db = state.db.lock().unwrap();
    let productos = db.obtener_productos_stock_bajo()
        .map_err(|e| format!("Error al obtener productos con stock bajo: {}", e))?;
    Ok(productos)
}

#[tauri::command]
fn obtener_numero_productos_stock_bajo(state: State<AppState>) -> Result<i64, String> {
    let db = state.db.lock().unwrap();
    let count = db.obtener_numero_productos_stock_bajo()
        .map_err(|e| format!("Error al obtener número de productos con stock bajo: {}", e))?;
    Ok(count)
}

#[tauri::command]
fn obtener_ventas_detalladas(state: State<AppState>) -> Result<Vec<VentaDetallada>, String> {
    let db = state.db.lock().unwrap();
    let ventas = db.obtener_ventas_detalladas()
        .map_err(|e| format!("Error al obtener ventas detalladas: {}", e))?;
    Ok(ventas)
}

// Comandos de turnos (apertura y cierre de caja)
#[tauri::command]
fn abrir_caja(usuario_id: i64, monto_inicial: f64, state: State<AppState>) -> Result<i64, String> {
    let db = state.db.lock().unwrap();
    
    // Verificar que no haya un turno abierto
    if let Some(_) = db.obtener_turno_activo()
        .map_err(|e| format!("Error al verificar turno activo: {}", e))? {
        return Err("Ya existe un turno abierto. Debe cerrar el turno actual antes de abrir uno nuevo.".to_string());
    }
    
    let turno_id = db.abrir_turno(usuario_id, monto_inicial)
        .map_err(|e| format!("Error al abrir caja: {}", e))?;
    
    Ok(turno_id)
}

#[tauri::command]
fn obtener_turno_activo(state: State<AppState>) -> Result<Option<Turno>, String> {
    let db = state.db.lock().unwrap();
    let turno = db.obtener_turno_activo()
        .map_err(|e| format!("Error al obtener turno activo: {}", e))?;
    Ok(turno)
}

#[tauri::command]
fn cerrar_caja(turno_id: i64, monto_final: f64, observaciones: Option<String>, state: State<AppState>) -> Result<String, String> {
    let db = state.db.lock().unwrap();
    db.cerrar_turno(turno_id, monto_final, observaciones.as_deref())
        .map_err(|e| format!("Error al cerrar caja: {}", e))?;
    Ok("Caja cerrada exitosamente".to_string())
}

#[tauri::command]
fn obtener_historial_turnos(state: State<AppState>) -> Result<Vec<Turno>, String> {
    let db = state.db.lock().unwrap();
    let turnos = db.obtener_historial_turnos()
        .map_err(|e| format!("Error al obtener historial de turnos: {}", e))?;
    Ok(turnos)
}

// Comando para abrir gaveta NT-405 conectada a impresora por ethernet
#[tauri::command]
fn abrir_gaveta(ip_impresora: Option<String>, puerto: Option<u16>) -> Result<String, String> {
    use std::io::Write;
    use std::time::Duration;
    
    // Comando ESC/POS para abrir gaveta
    // ESC p m t1 t2 = 27 112 0 50 200
    // m=0 (pin 2), t1=50ms ON, t2=200ms OFF
    let comando: Vec<u8> = vec![0x1B, 0x70, 0x00, 0x32, 0xC8];
    
    // Si se proporciona IP, intentar conexión TCP
    if let Some(ip) = ip_impresora {
        use std::net::TcpStream;
        
        let puerto_tcp = puerto.unwrap_or(9100);
        let direccion = format!("{}:{}", ip, puerto_tcp);
        
        let mut stream = TcpStream::connect_timeout(
            &direccion.parse().map_err(|e| format!("Dirección inválida: {}", e))?,
            Duration::from_secs(3)
        ).map_err(|e| format!("Error al conectar a {}: {}", direccion, e))?;
        
        stream.set_write_timeout(Some(Duration::from_secs(2)))
            .map_err(|e| format!("Error al configurar timeout: {}", e))?;
        
        stream.write_all(&comando)
            .map_err(|e| format!("Error al enviar comando: {}", e))?;
        
        stream.flush()
            .map_err(|e| format!("Error al flush: {}", e))?;
        
        return Ok(format!("Gaveta abierta exitosamente en {}", direccion));
    }
    
    // Si no hay IP, enviar a impresora USB usando API RAW de Windows
    use std::process::Command;
    
    // Script PowerShell para enviar comando RAW a la impresora
    let ps_script = r#"
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

public class RawPrinter {
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    public struct DOCINFOW {
        [MarshalAs(UnmanagedType.LPWStr)] public string pDocName;
        [MarshalAs(UnmanagedType.LPWStr)] public string pOutputFile;
        [MarshalAs(UnmanagedType.LPWStr)] public string pDataType;
    }

    [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)]
    public static extern bool OpenPrinter(string pPrinterName, out IntPtr phPrinter, IntPtr pDefault);

    [DllImport("winspool.drv", SetLastError = true)]
    public static extern bool ClosePrinter(IntPtr hPrinter);

    [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)]
    public static extern bool StartDocPrinter(IntPtr hPrinter, int Level, ref DOCINFOW pDocInfo);

    [DllImport("winspool.drv", SetLastError = true)]
    public static extern bool EndDocPrinter(IntPtr hPrinter);

    [DllImport("winspool.drv", SetLastError = true)]
    public static extern bool StartPagePrinter(IntPtr hPrinter);

    [DllImport("winspool.drv", SetLastError = true)]
    public static extern bool EndPagePrinter(IntPtr hPrinter);

    [DllImport("winspool.drv", SetLastError = true)]
    public static extern bool WritePrinter(IntPtr hPrinter, byte[] pBytes, int dwCount, out int dwWritten);
}
"@

$printerName = "XP-80C"
$bytes = [byte[]]@(0x1B, 0x70, 0x00, 0x32, 0xC8)

$hPrinter = [IntPtr]::Zero
if ([RawPrinter]::OpenPrinter($printerName, [ref]$hPrinter, [IntPtr]::Zero)) {
    $docInfo = New-Object RawPrinter+DOCINFOW
    $docInfo.pDocName = "Cash Drawer"
    $docInfo.pDataType = "RAW"
    
    if ([RawPrinter]::StartDocPrinter($hPrinter, 1, [ref]$docInfo)) {
        [RawPrinter]::StartPagePrinter($hPrinter)
        $written = 0
        [RawPrinter]::WritePrinter($hPrinter, $bytes, $bytes.Length, [ref]$written)
        [RawPrinter]::EndPagePrinter($hPrinter)
        [RawPrinter]::EndDocPrinter($hPrinter)
        Write-Output "OK:$written"
    } else {
        Write-Output "ERROR:StartDoc"
    }
    [RawPrinter]::ClosePrinter($hPrinter)
} else {
    Write-Output "ERROR:OpenPrinter"
}
"#;

    let output = Command::new("powershell")
        .args(["-Command", ps_script])
        .output()
        .map_err(|e| format!("Error al ejecutar PowerShell: {}", e))?;
    
    let resultado = String::from_utf8_lossy(&output.stdout).trim().to_string();
    let error_out = String::from_utf8_lossy(&output.stderr).trim().to_string();
    
    if resultado.starts_with("OK:") {
        let bytes_escritos = resultado.replace("OK:", "");
        Ok(format!("Gaveta abierta exitosamente ({} bytes enviados)", bytes_escritos))
    } else if !error_out.is_empty() {
        Err(format!("Error: {}", error_out))
    } else {
        Err(format!("Error al abrir gaveta: {}", resultado))
    }
}

// Comando para probar conexión con impresora
#[tauri::command]
fn probar_conexion_impresora(ip_impresora: String, puerto: Option<u16>) -> Result<String, String> {
    use std::net::TcpStream;
    use std::time::Duration;
    
    let puerto_tcp = puerto.unwrap_or(9100);
    let direccion = format!("{}:{}", ip_impresora, puerto_tcp);
    
    TcpStream::connect_timeout(
        &direccion.parse().map_err(|e| format!("Dirección inválida: {}", e))?,
        Duration::from_secs(3)
    ).map_err(|e| format!("No se pudo conectar a {}: {}", direccion, e))?;
    
    Ok(format!("Conexión exitosa con impresora en {}", direccion))
}

// Estructura para item de boleta
#[derive(serde::Deserialize)]
struct ItemBoleta {
    nombre: String,
    cantidad: i32,
    precio: i64,
    subtotal: i64,
}

// Estructura para datos de la boleta
#[derive(serde::Deserialize)]
struct DatosBoleta {
    venta_id: i64,
    fecha: String,
    vendedor: String,
    metodo_pago: String,
    items: Vec<ItemBoleta>,
    total: i64,
    monto_pagado: Option<i64>,
    vuelto: Option<i64>,
}

// Comando para imprimir boleta directamente a la impresora térmica
#[tauri::command]
fn imprimir_boleta(datos: DatosBoleta, nombre_impresora: String) -> Result<String, String> {
    use std::process::Command;
    use std::io::Write;
    use std::fs::File;
    
    // Comandos ESC/POS
    let esc: u8 = 0x1B;
    let gs: u8 = 0x1D;
    
    let mut buffer: Vec<u8> = Vec::new();
    
    // Inicializar impresora
    buffer.extend_from_slice(&[esc, b'@']);
    
    // Aumentar densidad de impresión para mejor calidad
    buffer.extend_from_slice(&[gs, b'(', b'K', 2, 0, 50, 50]); // Ajustar densidad
    
    // Activar negrita para todo el documento (mejora legibilidad)
    buffer.extend_from_slice(&[esc, b'E', 1]);
    
    // Aumentar grosor de línea (si es compatible)
    buffer.extend_from_slice(&[esc, b'!', 0x10]); // Modo enfatizado
    
    // Centrar texto
    buffer.extend_from_slice(&[esc, b'a', 1]);
    
    // Texto grande para título
    buffer.extend_from_slice(&[gs, b'!', 0x11]); // Doble ancho y alto
    buffer.extend_from_slice(b"AMASANDERIA\n");
    buffer.extend_from_slice(b"DULCEPAN\n");
    
    // Tamaño normal
    buffer.extend_from_slice(&[gs, b'!', 0x00]);
    buffer.extend_from_slice(b"ANDREA ESTER DURAN CARDENAS\n");
    buffer.extend_from_slice(b"RUT: 16.036.266-9\n");
    buffer.extend_from_slice(b"--------------------------------\n");
    
    // Alinear a la izquierda
    buffer.extend_from_slice(&[esc, b'a', 0]);
    
    // Información de la boleta
    let info = format!(
        "Boleta N: #{}\nFecha: {}\nVendedor: {}\nMetodo: {}\n",
        datos.venta_id,
        datos.fecha,
        datos.vendedor,
        if datos.metodo_pago == "efectivo" { "Efectivo" } else { "Tarjeta" }
    );
    buffer.extend_from_slice(info.as_bytes());
    buffer.extend_from_slice(b"--------------------------------\n");
    
    // Productos
    for item in &datos.items {
        let linea_producto = format!("{}\n", item.nombre);
        buffer.extend_from_slice(linea_producto.as_bytes());
        
        let detalle = format!(
            "  {} x ${} = ${}\n",
            item.cantidad,
            format_precio(item.precio),
            format_precio(item.subtotal)
        );
        buffer.extend_from_slice(detalle.as_bytes());
    }
    
    buffer.extend_from_slice(b"--------------------------------\n");
    
    // Texto grande para total
    buffer.extend_from_slice(&[gs, b'!', 0x11]);
    let total_linea = format!("TOTAL: ${}\n", format_precio(datos.total));
    buffer.extend_from_slice(total_linea.as_bytes());
    
    // Tamaño normal
    buffer.extend_from_slice(&[gs, b'!', 0x00]);
    
    // Pagado y vuelto si aplica
    if let (Some(pagado), Some(vuelto)) = (datos.monto_pagado, datos.vuelto) {
        let pagado_linea = format!("Pagado: ${}\n", format_precio(pagado));
        let vuelto_linea = format!("Vuelto: ${}\n", format_precio(vuelto));
        buffer.extend_from_slice(pagado_linea.as_bytes());
        buffer.extend_from_slice(vuelto_linea.as_bytes());
    }
    
    buffer.extend_from_slice(b"--------------------------------\n");
    
    // Centrar para el pie
    buffer.extend_from_slice(&[esc, b'a', 1]);
    buffer.extend_from_slice(b"\nGracias por su compra!\n");
    buffer.extend_from_slice(b"AMASANDERIA DULCEPAN\n\n\n");
    
    // Desactivar negrita
    buffer.extend_from_slice(&[esc, b'E', 0]);
    
    // Cortar papel (parcial)
    buffer.extend_from_slice(&[gs, b'V', 66, 3]);
    
    // Guardar archivo temporal
    let temp_path = std::env::temp_dir().join("boleta_zenpos.prn");
    let mut file = File::create(&temp_path)
        .map_err(|e| format!("Error al crear archivo temporal: {}", e))?;
    file.write_all(&buffer)
        .map_err(|e| format!("Error al escribir archivo: {}", e))?;
    drop(file);
    
    // Usar el comando PRINT de Windows (cmd /c print)
    let output = Command::new("cmd")
        .args([
            "/C",
            "print",
            "/D:",
            &nombre_impresora,
            temp_path.to_str().unwrap()
        ])
        .output()
        .map_err(|e| format!("Error al ejecutar comando print: {}", e))?;
    
    // Limpiar archivo temporal después de un breve delay
    std::thread::sleep(std::time::Duration::from_millis(500));
    let _ = std::fs::remove_file(&temp_path);
    
    if output.status.success() {
        Ok("Boleta enviada a la impresora correctamente".to_string())
    } else {
        let error = String::from_utf8_lossy(&output.stderr);
        let stdout = String::from_utf8_lossy(&output.stdout);
        Err(format!("Error al imprimir. stderr: {} stdout: {}", error, stdout))
    }
}

// Función auxiliar para formatear precio
fn format_precio(precio: i64) -> String {
    let precio_str = precio.to_string();
    let mut resultado = String::new();
    let chars: Vec<char> = precio_str.chars().collect();
    
    for (i, c) in chars.iter().enumerate() {
        if i > 0 && (chars.len() - i) % 3 == 0 {
            resultado.push('.');
        }
        resultado.push(*c);
    }
    resultado
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            // Obtener el directorio de datos de la aplicación
            let app_data_dir = app.path().app_data_dir()
                .expect("Error al obtener directorio de datos de la aplicación");
            
            // Crear el directorio si no existe
            std::fs::create_dir_all(&app_data_dir)
                .expect("Error al crear directorio de datos");
            
            // Ruta de la base de datos: C:\Users\<usuario>\AppData\Roaming\com.zenpos.app\zenpos.db
            let db_path = app_data_dir.join("zenpos.db");
            
            let db = BaseDatos::new(db_path).expect("Error al crear la base de datos");
            db.inicializar().expect("Error al inicializar las tablas");

            // Crear usuario administrador predeterminado
            let admin_hash = bcrypt::hash("developer", bcrypt::DEFAULT_COST)
                .expect("Error al crear hash de contraseña del admin");
            db.crear_usuario_admin_predeterminado(&admin_hash)
                .expect("Error al crear usuario admin");

            // Guardar el estado de la base de datos
            app.manage(AppState {
                db: Mutex::new(db),
            });

            Ok(())
        })
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_shell::init())
        .invoke_handler(tauri::generate_handler![
            saludar,
            registrar_usuario,
            iniciar_sesion,
            obtener_usuarios,
            actualizar_usuario,
            cambiar_contrasena,
            obtener_productos,
            agregar_producto,
            actualizar_producto,
            eliminar_producto,
            crear_categoria,
            obtener_categorias,
            crear_subcategoria,
            obtener_subcategorias,
            crear_venta,
            agregar_item_venta,
            actualizar_stock,
            crear_venta_falsa,
            agregar_item_venta_falsa,
            obtener_ventas_falsas,
            obtener_total_ventas_falsas_mes,
            obtener_total_ventas_falsas_anio,
            obtener_ventas_del_dia,
            obtener_numero_transacciones_del_dia,
            obtener_total_productos,
            obtener_productos_stock_bajo,
            obtener_numero_productos_stock_bajo,
            obtener_ventas_detalladas,
            imprimir_boleta,
            abrir_caja,
            obtener_turno_activo,
            cerrar_caja,
            obtener_historial_turnos,
            abrir_gaveta,
            probar_conexion_impresora,
            establecer_contrasena_retiros,
            verificar_contrasena_retiros
        ])
        .run(tauri::generate_context!())
        .expect("error al ejecutar la aplicación tauri");
}
