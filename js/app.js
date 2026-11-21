// Arranque y navegación. Cada pantalla vive en una ruta del # de la URL:
// #agregar (la primera), #inicio, #movimientos, #revisar, #ajustes, #editar/<id>
import { cargarTodo, borrarEjemplo, cargarEjemplo, setConfig, estado, crearPendiente } from './datos.js';
import { pedirPersistencia } from './db.js';
import { toast } from './ui.js';
import { leerCaptura, capturaDesdeTexto } from './captura.js';
import * as guia from './pantallas/guia.js';
import * as resumen from './pantallas/resumen.js';
import * as valio from './pantallas/valio.js';
import * as respaldo from './pantallas/respaldo.js';
import * as agregar from './pantallas/agregar.js';
import * as inicio from './pantallas/inicio.js';
import * as movimientos from './pantallas/movimientos.js';
import * as revisar from './pantallas/revisar.js';
import * as ajustes from './pantallas/ajustes.js';

const RUTAS = { agregar, inicio, movimientos, revisar, ajustes, guia, resumen, valio, respaldo, editar: agregar };
const vista = document.getElementById('vista');
let limpiar = null;

function leerRuta() {
  const crudo = location.hash.slice(1) || 'agregar';
  const i = crudo.indexOf('?');
  const camino = i >= 0 ? crudo.slice(0, i) : crudo;
  const consulta = i >= 0 ? crudo.slice(i + 1) : '';
  const [nombre, ...resto] = camino.split('/');
  return { nombre: RUTAS[nombre] ? nombre : 'agregar', param: decodeURIComponent(resto.join('/')), query: new URLSearchParams(consulta) };
}

/**
 * Link de Apple Pay: #nuevo?monto=…&comercio=…&tarjeta=…
 * Guarda el gasto como "por revisar" y abre el formulario para completarlo.
 * Después borra los datos del link (replaceState) para que recargar no lo duplique.
 */
async function procesarLinkNuevo(query) {
  const captura = leerCaptura(query);
  if (!captura) {
    history.replaceState(null, '', '#agregar');
    toast('El link no trae un monto válido');
    return;
  }
  const g = await crearPendiente(captura);
  history.replaceState(null, '', `#editar/${encodeURIComponent(g.id)}?desde=applepay`);
}

async function mostrar() {
  if (location.hash.startsWith('#nuevo')) await procesarLinkNuevo(leerRuta(true).query);
  const { nombre, param, query } = leerRuta();
  limpiar?.();
  limpiar = null;
  // Contenedor nuevo en cada pantalla: así no se acumulan eventos de la anterior.
  const cont = document.createElement('div');
  vista.replaceChildren(cont);
  limpiar = RUTAS[nombre].render(cont, { param, query }) || null;
  const activa = nombre === 'editar' ? (query.get('desde') === 'applepay' ? 'revisar' : 'movimientos') : nombre === 'guia' || nombre === 'respaldo' ? 'ajustes' : nombre === 'resumen' || nombre === 'valio' ? 'inicio' : nombre;
  document.querySelectorAll('.barra a').forEach((a) => a.classList.toggle('activo', a.dataset.ruta === activa));
  actualizarGlobo();
  window.scrollTo(0, 0);
}

function actualizarGlobo() {
  const n = revisar.pendientes().length;
  const globo = document.getElementById('globoRevisar');
  globo.hidden = !n;
  globo.textContent = n;
}

// Botones que aparecen en varias pantallas
document.addEventListener('click', async (e) => {
  if (e.target.closest('[data-accion="pegar"]')) {
    // Plan B: el Atajo dejó el link en el portapapeles. iPhone muestra un globo "Pegar" para autorizar.
    let texto = '';
    try {
      texto = await navigator.clipboard.readText();
    } catch {
      toast('No pude leer el portapapeles. Toca "Pegar" cuando el iPhone lo pregunte.');
      return;
    }
    const captura = capturaDesdeTexto(texto);
    if (!captura) { toast('No encontré un gasto copiado por el Atajo'); return; }
    const g = await crearPendiente(captura);
    location.hash = `#editar/${encodeURIComponent(g.id)}?desde=applepay`;
    return;
  }
  if (e.target.closest('[data-accion="borrar-ejemplo"]')) {
    if (!confirm('¿Borrar todos los datos de ejemplo? Tus gastos reales no se tocan.')) return;
    const n = await borrarEjemplo();
    toast(`Borré ${n} gastos de ejemplo`);
    mostrar();
  }
});

window.addEventListener('hashchange', mostrar);
window.addEventListener('datos-cambiaron', () => {
  actualizarGlobo();
  if (estado.gastos.some((g) => !g.esEjemplo)) pedirPersistencia();
});

async function iniciar() {
  try {
    await cargarTodo();
    // La primera vez carga datos de ejemplo para que veas cómo se ve todo.
    if (!estado.config.ejemploOfrecido) {
      await cargarEjemplo();
      await setConfig('ejemploOfrecido', true);
    }
    mostrar();
  } catch (err) {
    console.error(err);
    vista.innerHTML = `<p class="vacio-msg">No pude abrir la base de datos de este navegador.<br>Si estás en modo privado, ábrela en una ventana normal.</p>`;
  }
}

iniciar();

// Modo sin internet (service worker). En el computador de desarrollo no se activa, para ver los cambios al tiro.
// (Para probarlo en el computador, abre http://localhost:5173/?sw)
const esLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
if ('serviceWorker' in navigator && (!esLocal || new URLSearchParams(location.search).has('sw'))) {
  navigator.serviceWorker.register('sw.js').catch((err) => console.warn('Sin modo offline:', err));
}
