use rusqlite::{Connection, Result};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Usuario {
    pub id: Option<i64>,
    pub nombre: String,
    pub apellido_pat: String,
    pub apellido_mat: String,
    pub rut: String,
    pub correo: String,
    pub rol: String, // "administrador" o "cajero"
    #[serde(skip_serializing)]
    pub contrasena_hash: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Categoria {
    pub id: Option<i64>,
    pub nombre: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Subcategoria {
    pub id: Option<i64>,
    pub nombre: String,
    pub categoria_id: i64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Producto {
    pub id: Option<i64>,
    pub nombre: String,
    pub descripcion: String,
    pub precio: f64,
    pub stock: i32,
    pub stock_minimo: i32,
    pub codigo_barra: Option<String>,
    pub serial: Option<String>,
    pub categoria_id: Option<i64>,
    pub subcategoria_id: Option<i64>,
    pub es_granel: bool,
}

#[derive(Debug, Serialize, Deserialize)]
#[allow(dead_code)]
pub struct Venta {
    pub id: Option<i64>,
    pub total: f64,
    pub metodo_pago: String,
    pub usuario_id: Option<i64>,
    pub fecha_creacion: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ItemVenta {
    pub id: Option<i64>,
    pub venta_id: i64,
    pub producto_id: i64,
    pub cantidad: i32,
    pub precio_unitario: f64,
    pub subtotal: f64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct VentaFalsa {
    pub id: Option<i64>,
    pub total: f64,
    pub usuario_id: i64,
    pub usuario_nombre: Option<String>,
    pub motivo: Option<String>,
    pub cantidad_items: i32,
    pub fecha_creacion: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ItemVentaFalsa {
    pub id: Option<i64>,
    pub venta_falsa_id: i64,
    pub producto_id: i64,
    pub cantidad: i32,
    pub precio_unitario: f64,
    pub subtotal: f64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct VentaDetallada {
    pub id: i64,
    pub total: f64,
    pub metodo_pago: String,
    pub usuario_id: Option<i64>,
    pub usuario_nombre: Option<String>,
    pub fecha_creacion: String,
    pub items: Vec<ItemVentaDetallado>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ItemVentaDetallado {
    pub producto_id: i64,
    pub producto_nombre: String,
    pub cantidad: i32,
    pub precio_unitario: f64,
    pub subtotal: f64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Turno {
    pub id: Option<i64>,
    pub usuario_id: i64,
    pub usuario_nombre: Option<String>,
    pub monto_inicial: f64,
    pub monto_final: Option<f64>,
    pub monto_esperado: Option<f64>,
    pub diferencia: Option<f64>,
    pub total_efectivo: Option<f64>,
    pub total_tarjeta: Option<f64>,
    pub total_ventas: Option<i64>,
    pub total_retiros: Option<f64>,
    pub estado: String, // "abierto" o "cerrado"
    pub observaciones: Option<String>,
    pub fecha_apertura: String,
    pub fecha_cierre: Option<String>,
}

pub struct BaseDatos {
    conn: Connection,
}

impl BaseDatos {
    pub fn new(ruta_db: PathBuf) -> Result<Self> {
        let conn = Connection::open(ruta_db)?;
        Ok(BaseDatos { conn })
    }

    pub fn inicializar(&self) -> Result<()> {
        // Tabla de usuarios
        self.conn.execute(
            "CREATE TABLE IF NOT EXISTS usuarios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nombre TEXT NOT NULL,
                apellido_pat TEXT NOT NULL,
                apellido_mat TEXT NOT NULL,
                rut TEXT UNIQUE NOT NULL,
                correo TEXT UNIQUE NOT NULL,
                contrasena_hash TEXT NOT NULL,
                rol TEXT NOT NULL DEFAULT 'cajero',
                fecha_creacion TEXT NOT NULL
            )",
            [],
        )?;

        // Migración: Agregar columna rol si no existe
        let _ = self.conn.execute(
            "ALTER TABLE usuarios ADD COLUMN rol TEXT NOT NULL DEFAULT 'cajero'",
            [],
        );

        // Tabla de categorías
        self.conn.execute(
            "CREATE TABLE IF NOT EXISTS categorias (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nombre TEXT UNIQUE NOT NULL
            )",
            [],
        )?;

        // Tabla de subcategorías
        self.conn.execute(
            "CREATE TABLE IF NOT EXISTS subcategorias (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nombre TEXT NOT NULL,
                categoria_id INTEGER NOT NULL,
                FOREIGN KEY(categoria_id) REFERENCES categorias(id) ON DELETE CASCADE
            )",
            [],
        )?;

        // Tabla de productos
        self.conn.execute(
            "CREATE TABLE IF NOT EXISTS productos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nombre TEXT NOT NULL,
                descripcion TEXT NOT NULL,
                precio REAL NOT NULL,
                stock INTEGER NOT NULL,
                stock_minimo INTEGER NOT NULL DEFAULT 5,
                codigo_barra TEXT,
                serial TEXT,
                categoria_id INTEGER,
                subcategoria_id INTEGER,
                FOREIGN KEY(categoria_id) REFERENCES categorias(id),
                FOREIGN KEY(subcategoria_id) REFERENCES subcategorias(id)
            )",
            [],
        )?;

        // Migración: Agregar columna stock_minimo si no existe
        let _ = self.conn.execute(
            "ALTER TABLE productos ADD COLUMN stock_minimo INTEGER NOT NULL DEFAULT 5",
            [],
        );

        // Migración: Agregar columna es_granel si no existe
        let _ = self.conn.execute(
            "ALTER TABLE productos ADD COLUMN es_granel INTEGER NOT NULL DEFAULT 0",
            [],
        );

        // Tabla de ventas
        self.conn.execute(
            "CREATE TABLE IF NOT EXISTS ventas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                total REAL NOT NULL,
                metodo_pago TEXT NOT NULL,
                usuario_id INTEGER,
                fecha_creacion TEXT NOT NULL,
                FOREIGN KEY(usuario_id) REFERENCES usuarios(id)
            )",
            [],
        )?;

        // Migración: Agregar columna usuario_id si no existe
        let _ = self.conn.execute(
            "ALTER TABLE ventas ADD COLUMN usuario_id INTEGER",
            [],
        );

        // Tabla de items de venta
        self.conn.execute(
            "CREATE TABLE IF NOT EXISTS items_venta (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                venta_id INTEGER NOT NULL,
                producto_id INTEGER NOT NULL,
                cantidad INTEGER NOT NULL,
                precio_unitario REAL NOT NULL,
                subtotal REAL NOT NULL,
                FOREIGN KEY(venta_id) REFERENCES ventas(id),
                FOREIGN KEY(producto_id) REFERENCES productos(id)
            )",
            [],
        )?;

        // Tabla de ventas falsas
        self.conn.execute(
            "CREATE TABLE IF NOT EXISTS ventas_falsas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                total REAL NOT NULL,
                usuario_id INTEGER NOT NULL,
                motivo TEXT,
                fecha_creacion TEXT NOT NULL,
                FOREIGN KEY(usuario_id) REFERENCES usuarios(id)
            )",
            [],
        )?;

        // Tabla de items de venta falsa
        self.conn.execute(
            "CREATE TABLE IF NOT EXISTS items_venta_falsa (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                venta_falsa_id INTEGER NOT NULL,
                producto_id INTEGER NOT NULL,
                cantidad INTEGER NOT NULL,
                precio_unitario REAL NOT NULL,
                subtotal REAL NOT NULL,
                FOREIGN KEY(venta_falsa_id) REFERENCES ventas_falsas(id),
                FOREIGN KEY(producto_id) REFERENCES productos(id)
            )",
            [],
        )?;

        // Tabla de turnos (apertura y cierre de caja)
        self.conn.execute(
            "CREATE TABLE IF NOT EXISTS turnos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                usuario_id INTEGER NOT NULL,
                monto_inicial REAL NOT NULL,
                monto_final REAL,
                monto_esperado REAL,
                diferencia REAL,
                total_efectivo REAL,
                total_tarjeta REAL,
                total_ventas INTEGER,
                total_retiros REAL,
                estado TEXT NOT NULL DEFAULT 'abierto',
                observaciones TEXT,
                fecha_apertura TEXT NOT NULL,
                fecha_cierre TEXT,
                FOREIGN KEY(usuario_id) REFERENCES usuarios(id)
            )",
            [],
        )?;

        // Tabla de configuración
        self.conn.execute(
            "CREATE TABLE IF NOT EXISTS configuracion (
                clave TEXT PRIMARY KEY,
                valor TEXT NOT NULL
            )",
            [],
        )?;

        // Inicializar contraseña de retiros vacía si no existe
        let _ = self.conn.execute(
            "INSERT OR IGNORE INTO configuracion (clave, valor) VALUES ('contrasena_retiros', '')",
            [],
        );

        Ok(())
    }

    // Operaciones de usuarios
    pub fn crear_usuario(
        &self,
        nombre: &str,
        apellido_pat: &str,
        apellido_mat: &str,
        rut: &str,
        correo: &str,
        contrasena_hash: &str,
        rol: &str,
    ) -> Result<i64> {
        let fecha_creacion = chrono::Local::now().format("%Y-%m-%d %H:%M:%S ").to_string();
        
        self.conn.execute(
            "INSERT INTO usuarios (nombre, apellido_pat, apellido_mat, rut, correo, contrasena_hash, rol, fecha_creacion) 
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
            [nombre, apellido_pat, apellido_mat, rut, correo, contrasena_hash, rol, &fecha_creacion],
        )?;
        Ok(self.conn.last_insert_rowid())
    }

    pub fn buscar_usuario_por_correo(&self, correo: &str) -> Result<Option<Usuario>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, nombre, apellido_pat, apellido_mat, rut, correo, rol, contrasena_hash 
             FROM usuarios WHERE correo = ?1"
        )?;

        let mut rows = stmt.query([correo])?;
        
        if let Some(row) = rows.next()? {
            Ok(Some(Usuario {
                id: Some(row.get(0)?),
                nombre: row.get(1)?,
                apellido_pat: row.get(2)?,
                apellido_mat: row.get(3)?,
                rut: row.get(4)?,
                correo: row.get(5)?,
                rol: row.get(6)?,
                contrasena_hash: Some(row.get(7)?),
            }))
        } else {
            Ok(None)
        }
    }

    pub fn buscar_usuario_por_rut(&self, rut: &str) -> Result<Option<Usuario>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, nombre, apellido_pat, apellido_mat, rut, correo, rol, contrasena_hash 
             FROM usuarios WHERE rut = ?1"
        )?;

        let mut rows = stmt.query([rut])?;
        
        if let Some(row) = rows.next()? {
            Ok(Some(Usuario {
                id: Some(row.get(0)?),
                nombre: row.get(1)?,
                apellido_pat: row.get(2)?,
                apellido_mat: row.get(3)?,
                rut: row.get(4)?,
                correo: row.get(5)?,
                rol: row.get(6)?,
                contrasena_hash: Some(row.get(7)?),
            }))
        } else {
            Ok(None)
        }
    }

    pub fn buscar_usuario_por_id(&self, id: i64) -> Result<Option<Usuario>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, nombre, apellido_pat, apellido_mat, rut, correo, rol, contrasena_hash 
             FROM usuarios WHERE id = ?1"
        )?;

        let mut rows = stmt.query([id])?;
        
        if let Some(row) = rows.next()? {
            Ok(Some(Usuario {
                id: Some(row.get(0)?),
                nombre: row.get(1)?,
                apellido_pat: row.get(2)?,
                apellido_mat: row.get(3)?,
                rut: row.get(4)?,
                correo: row.get(5)?,
                rol: row.get(6)?,
                contrasena_hash: Some(row.get(7)?),
            }))
        } else {
            Ok(None)
        }
    }

    pub fn obtener_todos_usuarios(&self) -> Result<Vec<Usuario>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, nombre, apellido_pat, apellido_mat, rut, correo, rol FROM usuarios"
        )?;
        
        let usuarios = stmt.query_map([], |row| {
            Ok(Usuario {
                id: Some(row.get(0)?),
                nombre: row.get(1)?,
                apellido_pat: row.get(2)?,
                apellido_mat: row.get(3)?,
                rut: row.get(4)?,
                correo: row.get(5)?,
                rol: row.get(6)?,
                contrasena_hash: None, // No devolvemos el hash por seguridad
            })
        })?;

        usuarios.collect()
    }

    // Operaciones de categorías
    pub fn crear_categoria(&self, nombre: &str) -> Result<i64> {
        self.conn.execute(
            "INSERT INTO categorias (nombre) VALUES (?1)",
            [nombre],
        )?;
        Ok(self.conn.last_insert_rowid())
    }

    pub fn obtener_categorias(&self) -> Result<Vec<Categoria>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, nombre FROM categorias ORDER BY nombre"
        )?;
        
        let categorias = stmt.query_map([], |row| {
            Ok(Categoria {
                id: Some(row.get(0)?),
                nombre: row.get(1)?,
            })
        })?;

        categorias.collect()
    }

    pub fn crear_subcategoria(&self, nombre: &str, categoria_id: i64) -> Result<i64> {
        self.conn.execute(
            "INSERT INTO subcategorias (nombre, categoria_id) VALUES (?1, ?2)",
            [&nombre.to_string(), &categoria_id.to_string()],
        )?;
        Ok(self.conn.last_insert_rowid())
    }

    pub fn obtener_subcategorias(&self, categoria_id: i64) -> Result<Vec<Subcategoria>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, nombre, categoria_id FROM subcategorias WHERE categoria_id = ?1 ORDER BY nombre"
        )?;
        
        let subcategorias = stmt.query_map([categoria_id], |row| {
            Ok(Subcategoria {
                id: Some(row.get(0)?),
                nombre: row.get(1)?,
                categoria_id: row.get(2)?,
            })
        })?;

        subcategorias.collect()
    }

    pub fn crear_usuario_admin_predeterminado(&self, contrasena_hash: &str) -> Result<()> {
        // Verificar si ya existe el admin
        if let Ok(Some(usuario)) = self.buscar_usuario_por_correo("admin@zenpos.cl") {
            // Si existe pero no tiene rol de administrador, actualizarlo
            if usuario.rol != "administrador" {
                self.conn.execute(
                    "UPDATE usuarios SET rol = 'administrador' WHERE correo = 'admin@zenpos.cl'",
                    [],
                )?;
            }
            return Ok(()); // Ya existe con rol correcto
        }

        // Crear el usuario admin predeterminado
        self.crear_usuario(
            "Administrador",
            "Sistema",
            "ZenPOS",
            "11111111-1",
            "admin@zenpos.cl",
            contrasena_hash,
            "administrador",
        )?;
        
        Ok(())
    }

    pub fn actualizar_usuario(
        &self,
        id: i64,
        nombre: &str,
        apellido_pat: &str,
        apellido_mat: &str,
        rut: &str,
        correo: &str,
    ) -> Result<()> {
        // Verificar si el usuario actual es admin@zenpos.cl
        let mut stmt = self.conn.prepare("SELECT correo FROM usuarios WHERE id = ?1")?;
        let correo_actual: String = stmt.query_row([id], |row| row.get(0))?;
        
        // Si es la cuenta admin@zenpos.cl, solo permitir actualizar RUT
        if correo_actual == "admin@zenpos.cl" {
            self.conn.execute(
                "UPDATE usuarios SET rut = ?1 WHERE id = ?2",
                [rut, &id.to_string()],
            )?;
        } else {
            self.conn.execute(
                "UPDATE usuarios SET nombre = ?1, apellido_pat = ?2, apellido_mat = ?3, 
                 rut = ?4, correo = ?5 WHERE id = ?6",
                [nombre, apellido_pat, apellido_mat, rut, correo, &id.to_string()],
            )?;
        }
        Ok(())
    }

    pub fn actualizar_contrasena(&self, id: i64, nueva_contrasena_hash: &str) -> Result<()> {
        self.conn.execute(
            "UPDATE usuarios SET contrasena_hash = ?1 WHERE id = ?2",
            [nueva_contrasena_hash, &id.to_string()],
        )?;
        Ok(())
    }

    // Operaciones de productos
    pub fn agregar_producto(&self, producto: &Producto) -> Result<i64> {
        self.conn.execute(
            "INSERT INTO productos (nombre, descripcion, precio, stock, stock_minimo, codigo_barra, serial, categoria_id, subcategoria_id, es_granel) 
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
            rusqlite::params![
                &producto.nombre,
                &producto.descripcion,
                producto.precio,
                producto.stock,
                producto.stock_minimo,
                &producto.codigo_barra,
                &producto.serial,
                producto.categoria_id,
                producto.subcategoria_id,
                if producto.es_granel { 1 } else { 0 },
            ],
        )?;
        Ok(self.conn.last_insert_rowid())
    }

    pub fn obtener_productos(&self) -> Result<Vec<Producto>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, nombre, descripcion, precio, stock, stock_minimo, codigo_barra, serial, categoria_id, subcategoria_id, es_granel FROM productos"
        )?;
        
        let productos = stmt.query_map([], |row| {
            let es_granel_int: i32 = row.get(10).unwrap_or(0);
            Ok(Producto {
                id: Some(row.get(0)?),
                nombre: row.get(1)?,
                descripcion: row.get(2)?,
                precio: row.get(3)?,
                stock: row.get(4)?,
                stock_minimo: row.get(5).unwrap_or(5),
                codigo_barra: row.get(6).ok(),
                serial: row.get(7).ok(),
                categoria_id: row.get(8).ok(),
                subcategoria_id: row.get(9).ok(),
                es_granel: es_granel_int == 1,
            })
        })?;

        productos.collect()
    }

    pub fn actualizar_producto(&self, producto: &Producto) -> Result<()> {
        self.conn.execute(
            "UPDATE productos SET nombre = ?1, descripcion = ?2, precio = ?3, 
             stock = ?4, stock_minimo = ?5, codigo_barra = ?6, serial = ?7, categoria_id = ?8, subcategoria_id = ?9, es_granel = ?10 WHERE id = ?11",
            rusqlite::params![
                &producto.nombre,
                &producto.descripcion,
                producto.precio,
                producto.stock,
                producto.stock_minimo,
                &producto.codigo_barra,
                &producto.serial,
                producto.categoria_id,
                producto.subcategoria_id,
                if producto.es_granel { 1 } else { 0 },
                producto.id.unwrap(),
            ],
        )?;
        Ok(())
    }

    pub fn eliminar_producto(&self, id: i64) -> Result<()> {
        self.conn.execute("DELETE FROM productos WHERE id = ?1", [id])?;
        Ok(())
    }

    // Operaciones de ventas
    pub fn crear_venta(&self, total: f64, metodo_pago: &str, usuario_id: Option<i64>) -> Result<i64> {
        let ahora = chrono::Local::now().format("%Y-%m-%d %H:%M:%S").to_string();
        
        self.conn.execute(
            "INSERT INTO ventas (total, metodo_pago, usuario_id, fecha_creacion) VALUES (?1, ?2, ?3, ?4)",
            [
                &total.to_string(), 
                metodo_pago, 
                &usuario_id.map(|id| id.to_string()).unwrap_or_default(), 
                &ahora
            ],
        )?;
        Ok(self.conn.last_insert_rowid())
    }

    pub fn agregar_item_venta(&self, item: &ItemVenta) -> Result<()> {
        self.conn.execute(
            "INSERT INTO items_venta (venta_id, producto_id, cantidad, precio_unitario, subtotal) 
             VALUES (?1, ?2, ?3, ?4, ?5)",
            [
                &item.venta_id.to_string(),
                &item.producto_id.to_string(),
                &item.cantidad.to_string(),
                &item.precio_unitario.to_string(),
                &item.subtotal.to_string(),
            ],
        )?;
        Ok(())
    }

    #[allow(dead_code)]
    pub fn obtener_ventas(&self) -> Result<Vec<Venta>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, total, metodo_pago, usuario_id, fecha_creacion FROM ventas ORDER BY fecha_creacion DESC "
        )?;
        
        let ventas = stmt.query_map([], |row| {
            Ok(Venta {
                id: Some(row.get(0)?),
                total: row.get(1)?,
                metodo_pago: row.get(2)?,
                usuario_id: row.get(3).ok(),
                fecha_creacion: row.get(4)?,
            })
        })?;

        ventas.collect()
    }

    pub fn actualizar_stock(&self, producto_id: i64, cantidad_vendida: i32) -> Result<()> {
        self.conn.execute(
            "UPDATE productos SET stock = stock - ?1 WHERE id = ?2",
            [&cantidad_vendida.to_string(), &producto_id.to_string()],
        )?;
        Ok(())
    }

    // Operaciones de ventas falsas
    pub fn crear_venta_falsa(&self, total: f64, usuario_id: i64, motivo: Option<&str>) -> Result<i64> {
        let ahora = chrono::Local::now().format("%Y-%m-%d %H:%M:%S").to_string();
        
        self.conn.execute(
            "INSERT INTO ventas_falsas (total, usuario_id, motivo, fecha_creacion) VALUES (?1, ?2, ?3, ?4)",
            [&total.to_string(), &usuario_id.to_string(), &motivo.unwrap_or("").to_string(), &ahora],
        )?;
        Ok(self.conn.last_insert_rowid())
    }

    pub fn agregar_item_venta_falsa(&self, item: &ItemVentaFalsa) -> Result<()> {
        self.conn.execute(
            "INSERT INTO items_venta_falsa (venta_falsa_id, producto_id, cantidad, precio_unitario, subtotal) 
             VALUES (?1, ?2, ?3, ?4, ?5)",
            [
                &item.venta_falsa_id.to_string(),
                &item.producto_id.to_string(),
                &item.cantidad.to_string(),
                &item.precio_unitario.to_string(),
                &item.subtotal.to_string(),
            ],
        )?;
        Ok(())
    }

    pub fn obtener_ventas_falsas(&self) -> Result<Vec<VentaFalsa>> {
        let mut stmt = self.conn.prepare(
            "SELECT vf.id, vf.total, vf.usuario_id, u.nombre || ' ' || u.apellido_pat as usuario_nombre, 
                    vf.motivo, 
                    COALESCE((SELECT SUM(cantidad) FROM items_venta_falsa WHERE venta_falsa_id = vf.id), 0) as cantidad_items,
                    vf.fecha_creacion 
             FROM ventas_falsas vf
             LEFT JOIN usuarios u ON vf.usuario_id = u.id
             ORDER BY vf.fecha_creacion DESC"
        )?;
        
        let ventas = stmt.query_map([], |row| {
            Ok(VentaFalsa {
                id: Some(row.get(0)?),
                total: row.get(1)?,
                usuario_id: row.get(2)?,
                usuario_nombre: row.get(3).ok(),
                motivo: row.get(4).ok(),
                cantidad_items: row.get(5)?,
                fecha_creacion: row.get(6)?,
            })
        })?;

        ventas.collect()
    }

    pub fn obtener_total_ventas_falsas_mes(&self, mes: i32, anio: i32) -> Result<f64> {
        let fecha_inicio = format!("{}-{:02}-01", anio, mes);
        let fecha_fin = if mes == 12 {
            format!("{}-01-01", anio + 1)
        } else {
            format!("{}-{:02}-01", anio, mes + 1)
        };

        let mut stmt = self.conn.prepare(
            "SELECT COALESCE(SUM(total), 0) FROM ventas_falsas 
             WHERE fecha_creacion >= ?1 AND fecha_creacion < ?2"
        )?;
        
        let total: f64 = stmt.query_row([&fecha_inicio, &fecha_fin], |row| row.get(0))?;
        Ok(total)
    }

    pub fn obtener_total_ventas_falsas_anio(&self, anio: i32) -> Result<f64> {
        let fecha_inicio = format!("{}-01-01", anio);
        let fecha_fin = format!("{}-01-01", anio + 1);

        let mut stmt = self.conn.prepare(
            "SELECT COALESCE(SUM(total), 0) FROM ventas_falsas 
             WHERE fecha_creacion >= ?1 AND fecha_creacion < ?2"
        )?;
        
        let total: f64 = stmt.query_row([&fecha_inicio, &fecha_fin], |row| row.get(0))?;
        Ok(total)
    }

    // Funciones para Dashboard
    pub fn obtener_ventas_del_dia(&self) -> Result<f64> {
        let fecha_inicio = chrono::Local::now().format("%Y-%m-%d 00:00:00").to_string();
        let fecha_fin = chrono::Local::now().format("%Y-%m-%d 23:59:59").to_string();

        let mut stmt = self.conn.prepare(
            "SELECT COALESCE(SUM(total), 0) FROM ventas 
             WHERE fecha_creacion >= ?1 AND fecha_creacion <= ?2"
        )?;
        
        let total: f64 = stmt.query_row([&fecha_inicio, &fecha_fin], |row| row.get(0))?;
        Ok(total)
    }

    pub fn obtener_numero_transacciones_del_dia(&self) -> Result<i64> {
        let fecha_inicio = chrono::Local::now().format("%Y-%m-%d 00:00:00").to_string();
        let fecha_fin = chrono::Local::now().format("%Y-%m-%d 23:59:59").to_string();

        let mut stmt = self.conn.prepare(
            "SELECT COUNT(*) FROM ventas 
             WHERE fecha_creacion >= ?1 AND fecha_creacion <= ?2"
        )?;
        
        let count: i64 = stmt.query_row([&fecha_inicio, &fecha_fin], |row| row.get(0))?;
        Ok(count)
    }

    pub fn obtener_total_productos(&self) -> Result<i64> {
        let mut stmt = self.conn.prepare("SELECT COUNT(*) FROM productos")?;
        let count: i64 = stmt.query_row([], |row| row.get(0))?;
        Ok(count)
    }

    pub fn obtener_productos_stock_bajo(&self) -> Result<Vec<Producto>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, nombre, descripcion, precio, stock, stock_minimo, codigo_barra, serial, categoria_id, subcategoria_id, es_granel 
             FROM productos 
             WHERE stock <= stock_minimo AND es_granel = 0
             ORDER BY stock ASC"
        )?;
        
        let productos = stmt.query_map([], |row| {
            let es_granel_int: i32 = row.get(10).unwrap_or(0);
            Ok(Producto {
                id: Some(row.get(0)?),
                nombre: row.get(1)?,
                descripcion: row.get(2)?,
                precio: row.get(3)?,
                stock: row.get(4)?,
                stock_minimo: row.get(5).unwrap_or(5),
                codigo_barra: row.get(6).ok(),
                serial: row.get(7).ok(),
                categoria_id: row.get(8).ok(),
                subcategoria_id: row.get(9).ok(),
                es_granel: es_granel_int == 1,
            })
        })?;

        productos.collect()
    }

    pub fn obtener_numero_productos_stock_bajo(&self) -> Result<i64> {
        let mut stmt = self.conn.prepare(
            "SELECT COUNT(*) FROM productos WHERE stock <= stock_minimo"
        )?;
        let count: i64 = stmt.query_row([], |row| row.get(0))?;
        Ok(count)
    }

    // Funciones para reportes de ventas
    pub fn obtener_ventas_detalladas(&self) -> Result<Vec<VentaDetallada>> {
        let mut stmt = self.conn.prepare(
            "SELECT v.id, v.total, v.metodo_pago, v.usuario_id, v.fecha_creacion,
                    u.nombre, u.apellido_pat
             FROM ventas v
             LEFT JOIN usuarios u ON v.usuario_id = u.id
             ORDER BY v.fecha_creacion DESC"
        )?;
        
        let ventas_iter = stmt.query_map([], |row| {
            Ok((
                row.get::<_, i64>(0)?,
                row.get::<_, f64>(1)?,
                row.get::<_, String>(2)?,
                row.get::<_, Option<i64>>(3)?,
                row.get::<_, String>(4)?,
                row.get::<_, Option<String>>(5)?,
                row.get::<_, Option<String>>(6)?,
            ))
        })?;

        let mut ventas = Vec::new();
        for venta_result in ventas_iter {
            let (id, total, metodo_pago, usuario_id, fecha_creacion, nombre, apellido) = venta_result?;
            
            let usuario_nombre = match (nombre, apellido) {
                (Some(n), Some(a)) => Some(format!("{} {}", n, a)),
                _ => None,
            };

            let items = self.obtener_items_venta(id)?;

            ventas.push(VentaDetallada {
                id,
                total,
                metodo_pago,
                usuario_id,
                usuario_nombre,
                fecha_creacion,
                items,
            });
        }

        Ok(ventas)
    }

    fn obtener_items_venta(&self, venta_id: i64) -> Result<Vec<ItemVentaDetallado>> {
        let mut stmt = self.conn.prepare(
            "SELECT iv.producto_id, p.nombre, iv.cantidad, iv.precio_unitario, iv.subtotal
             FROM items_venta iv
             JOIN productos p ON iv.producto_id = p.id
             WHERE iv.venta_id = ?1"
        )?;
        
        let items = stmt.query_map([venta_id], |row| {
            Ok(ItemVentaDetallado {
                producto_id: row.get(0)?,
                producto_nombre: row.get(1)?,
                cantidad: row.get(2)?,
                precio_unitario: row.get(3)?,
                subtotal: row.get(4)?,
            })
        })?;

        items.collect()
    }

    // Operaciones de turnos (apertura y cierre de caja)
    pub fn abrir_turno(&self, usuario_id: i64, monto_inicial: f64) -> Result<i64> {
        let fecha_apertura = chrono::Local::now().format("%Y-%m-%d %H:%M:%S").to_string();
        
        self.conn.execute(
            "INSERT INTO turnos (usuario_id, monto_inicial, estado, fecha_apertura)
             VALUES (?1, ?2, 'abierto', ?3)",
            [&usuario_id.to_string(), &monto_inicial.to_string(), &fecha_apertura],
        )?;

        Ok(self.conn.last_insert_rowid())
    }

    pub fn obtener_turno_activo(&self) -> Result<Option<Turno>> {
        let mut stmt = self.conn.prepare(
            "SELECT t.id, t.usuario_id, u.nombre || ' ' || u.apellido_pat as usuario_nombre,
                    t.monto_inicial, t.monto_final, t.monto_esperado, t.diferencia,
                    t.total_efectivo, t.total_tarjeta, t.total_ventas, t.total_retiros,
                    t.estado, t.observaciones, t.fecha_apertura, t.fecha_cierre
             FROM turnos t
             LEFT JOIN usuarios u ON t.usuario_id = u.id
             WHERE t.estado = 'abierto'
             ORDER BY t.fecha_apertura DESC
             LIMIT 1"
        )?;
        
        let turno_result = stmt.query_row([], |row| {
            Ok(Turno {
                id: Some(row.get(0)?),
                usuario_id: row.get(1)?,
                usuario_nombre: row.get(2).ok(),
                monto_inicial: row.get(3)?,
                monto_final: row.get(4).ok(),
                monto_esperado: row.get(5).ok(),
                diferencia: row.get(6).ok(),
                total_efectivo: row.get(7).ok(),
                total_tarjeta: row.get(8).ok(),
                total_ventas: row.get(9).ok(),
                total_retiros: row.get(10).ok(),
                estado: row.get(11)?,
                observaciones: row.get(12).ok(),
                fecha_apertura: row.get(13)?,
                fecha_cierre: row.get(14).ok(),
            })
        });

        match turno_result {
            Ok(mut turno) => {
                // Calcular totales en tiempo real para turnos abiertos
                if turno.estado == "abierto" {
                    let fecha_actual = chrono::Local::now().format("%Y-%m-%d %H:%M:%S").to_string();
                    
                    // Calcular totales de ventas del turno
                    let totales = self.conn.query_row(
                        "SELECT 
                            COALESCE(SUM(CASE WHEN metodo_pago = 'efectivo' THEN total ELSE 0 END), 0) as total_efectivo,
                            COALESCE(SUM(CASE WHEN metodo_pago = 'tarjeta' THEN total ELSE 0 END), 0) as total_tarjeta,
                            COUNT(*) as total_ventas
                         FROM ventas
                         WHERE fecha_creacion >= ?1 AND fecha_creacion <= ?2",
                        [&turno.fecha_apertura, &fecha_actual],
                        |row| Ok((row.get::<_, f64>(0)?, row.get::<_, f64>(1)?, row.get::<_, i64>(2)?))
                    ).unwrap_or((0.0, 0.0, 0));
                    
                    turno.total_efectivo = Some(totales.0);
                    turno.total_tarjeta = Some(totales.1);
                    turno.total_ventas = Some(totales.2);
                    
                    // Calcular total de retiros del turno
                    let total_retiros: f64 = self.conn.query_row(
                        "SELECT COALESCE(SUM(total), 0) FROM ventas_falsas
                         WHERE fecha_creacion >= ?1 AND fecha_creacion <= ?2",
                        [&turno.fecha_apertura, &fecha_actual],
                        |row| row.get(0)
                    ).unwrap_or(0.0);
                    
                    turno.total_retiros = Some(total_retiros);
                }
                
                Ok(Some(turno))
            },
            Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
            Err(e) => Err(e),
        }
    }

    pub fn cerrar_turno(&self, turno_id: i64, monto_final: f64, observaciones: Option<&str>) -> Result<()> {
        let fecha_cierre = chrono::Local::now().format("%Y-%m-%d %H:%M:%S").to_string();
        
        // Obtener datos del turno
        let turno = self.conn.query_row(
            "SELECT monto_inicial, fecha_apertura FROM turnos WHERE id = ?1",
            [turno_id],
            |row| Ok((row.get::<_, f64>(0)?, row.get::<_, String>(1)?))
        )?;
        
        let monto_inicial = turno.0;
        let fecha_apertura = turno.1;
        
        // Calcular totales de ventas del turno
        let totales = self.conn.query_row(
            "SELECT 
                COALESCE(SUM(CASE WHEN metodo_pago = 'efectivo' THEN total ELSE 0 END), 0) as total_efectivo,
                COALESCE(SUM(CASE WHEN metodo_pago = 'tarjeta' THEN total ELSE 0 END), 0) as total_tarjeta,
                COUNT(*) as total_ventas
             FROM ventas
             WHERE fecha_creacion >= ?1 AND fecha_creacion <= ?2",
            [&fecha_apertura, &fecha_cierre],
            |row| Ok((row.get::<_, f64>(0)?, row.get::<_, f64>(1)?, row.get::<_, i64>(2)?))
        )?;
        
        let total_efectivo = totales.0;
        let total_tarjeta = totales.1;
        let total_ventas = totales.2;
        
        // Calcular total de retiros del turno
        let total_retiros: f64 = self.conn.query_row(
            "SELECT COALESCE(SUM(total), 0) FROM ventas_falsas
             WHERE fecha_creacion >= ?1 AND fecha_creacion <= ?2",
            [&fecha_apertura, &fecha_cierre],
            |row| row.get(0)
        )?;
        
        // Calcular monto esperado y diferencia
        let monto_esperado = monto_inicial + total_efectivo - total_retiros;
        let diferencia = monto_final - monto_esperado;
        
        // Actualizar turno
        self.conn.execute(
            "UPDATE turnos SET 
                monto_final = ?1,
                monto_esperado = ?2,
                diferencia = ?3,
                total_efectivo = ?4,
                total_tarjeta = ?5,
                total_ventas = ?6,
                total_retiros = ?7,
                estado = 'cerrado',
                observaciones = ?8,
                fecha_cierre = ?9
             WHERE id = ?10",
            rusqlite::params![
                monto_final,
                monto_esperado,
                diferencia,
                total_efectivo,
                total_tarjeta,
                total_ventas,
                total_retiros,
                observaciones,
                fecha_cierre,
                turno_id
            ],
        )?;

        Ok(())
    }

    pub fn obtener_historial_turnos(&self) -> Result<Vec<Turno>> {
        let mut stmt = self.conn.prepare(
            "SELECT t.id, t.usuario_id, u.nombre || ' ' || u.apellido_pat as usuario_nombre,
                    t.monto_inicial, t.monto_final, t.monto_esperado, t.diferencia,
                    t.total_efectivo, t.total_tarjeta, t.total_ventas, t.total_retiros,
                    t.estado, t.observaciones, t.fecha_apertura, t.fecha_cierre
             FROM turnos t
             LEFT JOIN usuarios u ON t.usuario_id = u.id
             ORDER BY t.fecha_apertura DESC"
        )?;
        
        let turnos = stmt.query_map([], |row| {
            Ok(Turno {
                id: Some(row.get(0)?),
                usuario_id: row.get(1)?,
                usuario_nombre: row.get(2).ok(),
                monto_inicial: row.get(3)?,
                monto_final: row.get(4).ok(),
                monto_esperado: row.get(5).ok(),
                diferencia: row.get(6).ok(),
                total_efectivo: row.get(7).ok(),
                total_tarjeta: row.get(8).ok(),
                total_ventas: row.get(9).ok(),
                total_retiros: row.get(10).ok(),
                estado: row.get(11)?,
                observaciones: row.get(12).ok(),
                fecha_apertura: row.get(13)?,
                fecha_cierre: row.get(14).ok(),
            })
        })?;

        turnos.collect()
    }

    // Operaciones de configuración
    pub fn establecer_contrasena_retiros(&self, contrasena_hash: &str) -> Result<()> {
        self.conn.execute(
            "INSERT OR REPLACE INTO configuracion (clave, valor) VALUES ('contrasena_retiros', ?1)",
            [contrasena_hash],
        )?;
        Ok(())
    }

    pub fn obtener_contrasena_retiros(&self) -> Result<String> {
        let mut stmt = self.conn.prepare(
            "SELECT valor FROM configuracion WHERE clave = 'contrasena_retiros'"
        )?;
        
        let valor = stmt.query_row([], |row| row.get(0))?;
        Ok(valor)
    }
}
