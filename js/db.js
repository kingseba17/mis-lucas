// IndexedDB: la "base de datos" que vive solo en tu dispositivo.
const NOMBRE = 'mislucas';
const VERSION = 1;
let conexion;

export function abrir() {
  if (!conexion) {
    conexion = new Promise((resolver, rechazar) => {
      const pedido = indexedDB.open(NOMBRE, VERSION);
      pedido.onupgradeneeded = () => {
        const db = pedido.result;
        if (!db.objectStoreNames.contains('gastos')) {
          const g = db.createObjectStore('gastos', { keyPath: 'id' });
          g.createIndex('fecha', 'fecha');
        }
        if (!db.objectStoreNames.contains('categorias')) db.createObjectStore('categorias', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('reglas')) db.createObjectStore('reglas', { keyPath: 'comercioNorm' });
        if (!db.objectStoreNames.contains('recurrentes')) db.createObjectStore('recurrentes', { keyPath: 'comercioNorm' });
        if (!db.objectStoreNames.contains('config')) db.createObjectStore('config', { keyPath: 'clave' });
      };
      // En iPhone, a veces la apertura nunca responde: después de 8 segundos se rinde y se reintenta.
      const espera = setTimeout(() => { conexion = null; rechazar(new Error('La base de datos no respondió')); }, 8000);
      pedido.onsuccess = () => {
        clearTimeout(espera);
        const db = pedido.result;
        // iOS cierra la conexión cuando la app pasa mucho rato en segundo plano: la próxima vez se reabre.
        db.onclose = () => { conexion = null; };
        db.onversionchange = () => { db.close(); conexion = null; };
        resolver(db);
      };
      pedido.onerror = () => { clearTimeout(espera); conexion = null; rechazar(pedido.error); };
      pedido.onblocked = () => console.warn('Base de datos bloqueada por otra pestaña');
    });
  }
  return conexion;
}

function ejecutar(db, almacen, modo, accion) {
  return new Promise((resolver, rechazar) => {
    const tx = db.transaction(almacen, modo); // si la conexión murió, esto lanza un error (y se reintenta)
    let resultado;
    const pedido = accion(tx.objectStore(almacen));
    if (pedido) pedido.onsuccess = () => { resultado = pedido.result; };
    tx.oncomplete = () => resolver(resultado);
    tx.onerror = () => rechazar(tx.error);
    tx.onabort = () => rechazar(tx.error || new Error('Transacción cancelada'));
  });
}

async function transaccion(almacen, modo, accion) {
  try {
    return await ejecutar(await abrir(), almacen, modo, accion);
  } catch (error) {
    // Conexión perdida (típico en iPhone al volver a la app): abre una nueva e intenta una vez más.
    console.warn('Reintentando con conexión nueva:', error);
    conexion = null;
    return ejecutar(await abrir(), almacen, modo, accion);
  }
}

export const todos = (almacen) => transaccion(almacen, 'readonly', (s) => s.getAll());
export const obtener = (almacen, clave) => transaccion(almacen, 'readonly', (s) => s.get(clave));
export const guardar = (almacen, obj) => transaccion(almacen, 'readwrite', (s) => s.put(obj));
export const borrar = (almacen, clave) => transaccion(almacen, 'readwrite', (s) => s.delete(clave));
export const guardarVarios = (almacen, lista) => transaccion(almacen, 'readwrite', (s) => { lista.forEach((o) => s.put(o)); });
export const borrarVarios = (almacen, claves) => transaccion(almacen, 'readwrite', (s) => { claves.forEach((k) => s.delete(k)); });

/** Pide al navegador que no borre los datos aunque falte espacio. */
export async function pedirPersistencia() {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
export async function estaPersistido() {
  try { return !!(await navigator.storage?.persisted?.()); } catch { return false; }
}
export const vaciar = (almacen) => transaccion(almacen, 'readwrite', (s) => s.clear());
