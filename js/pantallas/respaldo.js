// Respaldo y exportar: CSV para Excel, respaldo .json completo e importar.
import { estado, setConfig, restaurar } from '../datos.js';
import { clp, aFecha, etiquetaDia, fechaLocalISO } from '../formato.js';
import { aCSV, crearRespaldo, validarRespaldo, combinar, diasSinRespaldo, nombreArchivo } from '../respaldo.js';
import { esc, toast } from '../ui.js';

/**
 * Entrega un archivo al usuario. En el iPhone abre el menú Compartir
 * ("Guardar en Archivos", AirDrop, Mail…); en el computador lo descarga.
 * Devuelve false si el usuario canceló.
 */
async function entregarArchivo(nombre, contenido, tipo) {
  const blob = new Blob([contenido], { type: tipo });
  const archivo = new File([blob], nombre, { type: tipo });
  const esTactil = matchMedia('(pointer: coarse)').matches;
  if (esTactil && navigator.canShare?.({ files: [archivo] })) {
    try {
      await navigator.share({ files: [archivo], title: nombre });
      return true;
    } catch (e) {
      if (e.name === 'AbortError') return false;
      // si falla compartir, se intenta la descarga normal
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return true;
}

export function render(cont) {
  let pendiente = null; // respaldo leído, esperando confirmación

  function pintar() {
    const dias = diasSinRespaldo(estado.gastos, estado.config.ultimoRespaldo);
    const ultimo = estado.config.ultimoRespaldo
      ? `Último respaldo: <b>${esc(etiquetaDia(fechaLocalISO(new Date(estado.config.ultimoRespaldo))).toLowerCase())}</b>${dias ? ` (hace ${dias} ${dias === 1 ? 'día' : 'días'})` : ''}.`
      : 'Todavía no has hecho ningún respaldo.';
    const reales = estado.gastos.filter((g) => !g.esEjemplo).length;

    cont.innerHTML = `
      <section class="pagina">
        <a href="#ajustes" class="texto-2">‹ Ajustes</a>
        <h1>Respaldo</h1>

        <div class="aviso" style="align-items:flex-start"><span>⚠️</span><p>Tus datos viven <b>solo en este dispositivo</b>. Si borras Mis Lucas de la pantalla de inicio (o borras los datos de Safari), <b>se borran tus gastos</b>. Un respaldo es tu seguro: guárdalo en Archivos o iCloud Drive.</p></div>

        <div class="tarjeta pila">
          <h2>💾 Respaldo completo</h2>
          <p class="texto-2">${ultimo}</p>
          <p class="texto-2" style="font-size:14px">Incluye ${estado.gastos.length} gastos${reales !== estado.gastos.length ? ` (${reales} tuyos)` : ''}, tus categorías, presupuestos, reglas de comercios, suscripciones y ajustes.</p>
          <button type="button" class="boton primario ancho" id="respaldar">Descargar respaldo (.json)</button>
        </div>

        <div class="tarjeta pila">
          <h2>📊 Exportar a Excel</h2>
          <p class="texto-2" style="font-size:14px">Un archivo CSV con fecha, monto, categoría, comercio, qué fue, medio de pago y cuotas. Se abre con Excel, Numbers o Google Sheets.</p>
          <button type="button" class="boton ancho" id="csvTodo">Exportar todos los gastos</button>
          <button type="button" class="boton ancho" id="csvMes">Exportar solo este mes</button>
        </div>

        <div class="tarjeta pila">
          <h2>📥 Importar respaldo</h2>
          ${pendiente ? `
            <p>Este respaldo trae:</p>
            <ul class="lista-simple">
              <li><span>Gastos</span><b class="num">${pendiente.resumen.gastos}${pendiente.resumen.ejemplo ? ` <span class="texto-2">(${pendiente.resumen.ejemplo} de ejemplo)</span>` : ''}</b></li>
              <li><span>Desde – hasta</span><span>${pendiente.resumen.desde ? esc(aFecha(pendiente.resumen.desde).toLocaleDateString('es-CL')) + ' – ' + esc(aFecha(pendiente.resumen.hasta).toLocaleDateString('es-CL')) : '—'}</span></li>
              <li><span>Suma de gastos</span><b class="num">${clp(pendiente.resumen.total)}</b></li>
              <li><span>Categorías · reglas · suscripciones</span><span>${pendiente.resumen.categorias} · ${pendiente.resumen.reglas} · ${pendiente.resumen.suscripciones}</span></li>
              ${pendiente.resumen.creado ? `<li><span>Creado</span><span>${esc(new Date(pendiente.resumen.creado).toLocaleString('es-CL'))}</span></li>` : ''}
            </ul>
            <label class="ajuste"><span><b>Agregar lo que falte</b><br><span class="texto-2" style="font-size:13px">Mantiene lo que tienes y suma lo nuevo.</span></span><input type="radio" name="modo" value="combinar" checked></label>
            <label class="ajuste"><span><b>Reemplazar todo</b><br><span class="texto-2" style="font-size:13px">Deja la app exactamente como el respaldo.</span></span><input type="radio" name="modo" value="reemplazar"></label>
            <div class="botones" style="display:flex;gap:8px">
              <button type="button" class="boton" id="cancelar" style="flex:1">Cancelar</button>
              <button type="button" class="boton primario" id="confirmar" style="flex:1">Importar</button>
            </div>`
          : `<p class="texto-2" style="font-size:14px">Elige un archivo <code>mis-lucas-respaldo-….json</code>. Antes de cambiar nada te mostraré qué trae.</p>
            <label class="boton ancho">Elegir archivo…<input type="file" id="archivo" accept=".json,application/json" hidden></label>`}
        </div>
      </section>`;
  }

  cont.addEventListener('click', async (e) => {
    const id = e.target.closest('button')?.id;
    if (id === 'respaldar') {
      const datos = crearRespaldo(estado);
      const ok = await entregarArchivo(nombreArchivo('json'), JSON.stringify(datos, null, 1), 'application/json');
      if (ok) {
        await setConfig('ultimoRespaldo', new Date().toISOString());
        toast('Respaldo listo 💾');
        pintar();
      }
    } else if (id === 'csvTodo' || id === 'csvMes') {
      const mes = fechaLocalISO().slice(0, 7);
      const gastos = id === 'csvMes' ? estado.gastos.filter((g) => g.fecha.startsWith(mes)) : estado.gastos;
      if (!gastos.length) { toast('No hay gastos para exportar'); return; }
      const ok = await entregarArchivo(nombreArchivo('csv'), aCSV(gastos, estado.categorias), 'text/csv;charset=utf-8');
      if (ok) toast(`Exportados ${gastos.length} gastos`);
    } else if (id === 'cancelar') {
      pendiente = null;
      pintar();
    } else if (id === 'confirmar') {
      const modo = cont.querySelector('[name=modo]:checked').value;
      if (modo === 'reemplazar' && !confirm('¿Reemplazar todos tus datos por los del respaldo? Lo que no esté en el respaldo se perderá.')) return;
      const actual = {
        gastos: estado.gastos, categorias: estado.categorias, reglas: [...estado.reglas.values()],
        recurrentes: [...estado.recurrentes.values()], config: estado.config,
      };
      const nuevo = combinar(actual, pendiente.datos, modo);
      await restaurar(nuevo);
      window.dispatchEvent(new Event('datos-cambiaron'));
      toast(modo === 'reemplazar' ? 'Respaldo restaurado' : `Listo: ahora tienes ${estado.gastos.length} gastos`);
      pendiente = null;
      pintar();
    }
  });

  cont.addEventListener('change', async (e) => {
    if (e.target.id !== 'archivo' || !e.target.files[0]) return;
    let datos;
    try {
      datos = JSON.parse(await e.target.files[0].text());
    } catch {
      toast('No pude leer el archivo: no es un .json válido');
      return;
    }
    const v = validarRespaldo(datos);
    if (!v.ok) { toast(v.error); return; }
    pendiente = { datos, resumen: v.resumen };
    pintar();
  });

  pintar();
}
