// Ajustes: categorías, cuotas, datos de ejemplo y almacenamiento.
import {
  estado, guardarCategoria, moverCategoria, setConfig, nuevoId,
  hayEjemplo, cargarEjemplo, borrarEjemplo, categoria, suscripciones, quitarRecurrente,
} from '../datos.js';
import { clp, parseMonto } from '../formato.js';
import { totalSuscripciones } from '../analisis.js';
import { estaPersistido, pedirPersistencia } from '../db.js';
import { esc, toast, horasTxt, HORAS_MES_DEFECTO } from '../ui.js';

export function render(cont) {
  let editandoId = null;

  function filaCategoria(c, i, total) {
    if (c.id === editandoId) {
      return `<li data-id="${esc(c.id)}">
        <form class="editor-cat" data-form>
          <input type="text" name="icono" value="${esc(c.icono)}" maxlength="4" aria-label="Ícono (emoji)" style="text-align:center;font-size:22px">
          <input type="text" name="nombre" value="${esc(c.nombre)}" maxlength="40" aria-label="Nombre" required>
          <input type="color" name="color" value="${esc(c.color)}" aria-label="Color">
          <div class="acciones">
            <button type="button" class="boton" data-cancelar>Cancelar</button>
            <button type="submit" class="boton primario">Guardar</button>
          </div>
        </form>
      </li>`;
    }
    return `<li data-id="${esc(c.id)}" class="${c.oculta ? 'oculta' : ''}">
      <span class="ico" style="--c:${esc(c.color)}">${esc(c.icono)}</span>
      <button type="button" class="nombre" data-editar>${esc(c.nombre)}${c.oculta ? ' <span class="tag">oculta</span>' : ''}</button>
      <button type="button" class="mini" data-mover="-1" aria-label="Subir" ${i === 0 ? 'disabled' : ''}>↑</button>
      <button type="button" class="mini" data-mover="1" aria-label="Bajar" ${i === total - 1 ? 'disabled' : ''}>↓</button>
      <button type="button" class="mini" data-ocultar aria-label="${c.oculta ? 'Mostrar' : 'Ocultar'}">${c.oculta ? '🙈' : '👁️'}</button>
    </li>`;
  }

  function pintar() {
    const cats = estado.categorias;
    const nEjemplo = estado.gastos.filter((g) => g.esEjemplo).length;
    const subs = totalSuscripciones(suscripciones(), estado.gastos);
    const descartados = [...estado.recurrentes.values()].filter((r) => r.estado === 'descartado').length;
    cont.innerHTML = `
      <section class="pagina">
        <h1>Ajustes</h1>

        <div class="tarjeta">
          <h2>Categorías</h2>
          <p class="texto-2" style="font-size:14px;margin-bottom:6px">Toca un nombre para cambiarlo. Las ocultas no aparecen al agregar, pero sus gastos se mantienen.</p>
          <ul class="lista-cats">${cats.map((c, i) => filaCategoria(c, i, cats.length)).join('')}</ul>
          <button type="button" class="boton ancho" id="nuevaCat" style="margin-top:10px">+ Nueva categoría</button>
        </div>

        <div class="tarjeta" id="presupuestos">
          <h2>Presupuesto mensual</h2>
          <p class="texto-2" style="font-size:14px;margin-bottom:6px">Opcional. En Inicio verás una barra que se pone amarilla al 80% y roja al 100%. Déjalo vacío para no usar presupuesto.</p>
          ${cats.filter((c) => !c.oculta).map((c) => `
            <label class="ajuste">
              <span>${esc(c.icono)} ${esc(c.nombre)}${c.presupuestoEjemplo ? ' <span class="tag">ejemplo</span>' : ''}</span>
              <input type="text" inputmode="numeric" class="input-monto" data-presupuesto="${esc(c.id)}" value="${c.presupuesto ? esc(clp(c.presupuesto)) : ''}" placeholder="Sin límite" aria-label="Presupuesto de ${esc(c.nombre)}">
            </label>`).join('')}
        </div>

        <div class="tarjeta pila">
          <h2>Tu sueldo</h2>
          <p class="texto-2" style="font-size:14px">Sueldo líquido mensual. Se usa para el método 50/30/20 y solo se guarda en este dispositivo.</p>
          <label class="ajuste">
            <span>Sueldo líquido</span>
            <input type="text" inputmode="numeric" class="input-monto" id="sueldo" value="${estado.config.sueldo ? esc(clp(estado.config.sueldo)) : ''}" placeholder="$0">
          </label>
          <label class="ajuste">
            <span>Mostrar método 50/30/20</span>
            <input type="checkbox" id="metodo" class="interruptor" ${estado.config.metodo503020 !== false ? 'checked' : ''}>
          </label>
          <p class="texto-2" style="font-size:13px">50% necesidades · 30% gustos · 20% ahorro.</p>
          <label class="ajuste">
            <span>Horas que trabajas al mes</span>
            <input type="text" inputmode="numeric" id="horasMes" class="input-monto" style="width:90px !important" value="${estado.config.horasMes || HORAS_MES_DEFECTO}">
          </label>
          <label class="ajuste">
            <span>Mostrar precio en horas de trabajo</span>
            <input type="checkbox" id="mostrarHoras" class="interruptor" ${estado.config.mostrarHoras !== false ? 'checked' : ''}>
          </label>
          <p class="texto-2" style="font-size:13px">${estado.config.sueldo
            ? `Tu hora vale ${clp(Math.round(estado.config.sueldo / (estado.config.horasMes || HORAS_MES_DEFECTO)))}. Un café de $3.500 = ${horasTxt(3500) || '—'} de trabajo.`
            : 'Ingresa tu sueldo para ver cada gasto en horas de trabajo (por ejemplo, 45 horas a la semana ≈ 180 al mes).'}</p>
        </div>

        <div class="tarjeta pila">
          <h2>Suscripciones</h2>
          ${subs.lista.length
            ? `<p class="texto-2">Pagas <b class="num">${clp(subs.total)}</b> al mes en suscripciones.</p>
               <ul class="lista-cats">${subs.lista.map((s) => `
                 <li><span class="ico" style="--c:${esc(categoria(s.categoriaId)?.color || '#aaa')}">${esc(categoria(s.categoriaId)?.icono || '🔁')}</span>
                 <span class="nombre">${esc(s.comercio)}<br><span class="texto-2 num" style="font-size:13px">${clp(s.monto)} al mes</span></span>
                 <button type="button" class="boton" data-quitar-sub="${esc(s.comercioNorm)}">Quitar</button></li>`).join('')}</ul>`
            : '<p class="texto-2">Cuando un comercio se repita cada mes con un monto parecido, Inicio te preguntará si es una suscripción.</p>'}
          ${descartados ? `<button type="button" class="boton ancho" id="restablecer">Volver a preguntar por ${descartados} ${descartados === 1 ? 'descartado' : 'descartados'}</button>` : ''}
        </div>

        <div class="tarjeta pila">
          <h2>Apple Pay</h2>
          <p class="texto-2">Con un Atajo del iPhone, cada pago con Apple Pay abre la app con el monto y el comercio listos.</p>
          <a class="boton primario ancho" href="#guia">📖 Ver guía paso a paso</a>
          <a class="boton ancho" href="#nuevo?monto=12990&comercio=JUMBO%20LAS%20CONDES&tarjeta=Debito">🧪 Probar con un gasto de prueba</a>
          ${Object.keys(estado.config.tarjetas || {}).length ? `<p class="texto-2" style="font-size:14px">Tarjetas que ya reconoce: ${Object.entries(estado.config.tarjetas).map(([t, m]) => `${esc(t)} → ${m === 'debito' ? 'débito' : m === 'credito' ? 'crédito' : esc(m)}`).join(', ')}</p>` : ''}
        </div>

        <div class="tarjeta">
          <h2>Tarjeta de crédito</h2>
          <label class="ajuste">
            <span>Primera cuota</span>
            <select id="primeraCuota">
              <option value="mismo">En el mes de la compra</option>
              <option value="siguiente">Al mes siguiente</option>
            </select>
          </label>
        </div>

        <div class="tarjeta pila">
          <h2>Datos de ejemplo</h2>
          ${hayEjemplo()
            ? `<p class="texto-2">Hay ${nEjemplo} gastos de ejemplo cargados.</p><button type="button" class="boton peligro ancho" data-accion="borrar-ejemplo">Borrar datos de ejemplo</button>`
            : '<p class="texto-2">Carga 2 meses de gastos inventados para probar la app.</p><button type="button" class="boton ancho" id="cargarEjemplo">Cargar datos de ejemplo</button>'}
        </div>

        <div class="tarjeta pila">
          <h2>Tus datos</h2>
          <p class="texto-2">Todo se guarda solo en este dispositivo. Nada se sube a internet.</p>
          <a class="boton primario ancho" href="#respaldo">💾 Respaldo y exportar a Excel</a>
          <p id="persistencia" class="texto-2">Revisando almacenamiento…</p>
        </div>
      </section>`;

    cont.querySelector('#primeraCuota').value = estado.config.primeraCuota || 'mismo';
    estaPersistido().then((ok) => {
      const el = cont.querySelector('#persistencia');
      if (el) el.innerHTML = ok ? '🔒 Almacenamiento protegido: el navegador no borrará tus datos por falta de espacio.' : '⚠️ El navegador aún no protege tus datos. Se pedirá protección al guardar tu primer gasto.';
    });
  }

  cont.addEventListener('click', async (e) => {
    const li = e.target.closest('li[data-id]');
    const id = li?.dataset.id;
    if (e.target.closest('[data-editar]')) { editandoId = id; pintar(); cont.querySelector('[name=nombre]')?.focus(); }
    else if (e.target.closest('[data-cancelar]')) { editandoId = null; pintar(); }
    else if (e.target.closest('[data-mover]')) { await moverCategoria(id, Number(e.target.closest('[data-mover]').dataset.mover)); pintar(); }
    else if (e.target.closest('[data-ocultar]')) {
      const c = estado.categorias.find((x) => x.id === id);
      if (!c.oculta && estado.categorias.filter((x) => !x.oculta).length <= 1) { toast('Debe quedar al menos una visible'); return; }
      await guardarCategoria({ ...c, oculta: !c.oculta });
      pintar();
    }
    else if (e.target.closest('#nuevaCat')) {
      const c = { id: 'cat-' + nuevoId().slice(0, 8), nombre: 'Nueva categoría', icono: '⭐', color: '#C8B8A8', oculta: false };
      await guardarCategoria(c);
      editandoId = c.id;
      pintar();
      cont.querySelector('[name=nombre]')?.select();
    }
    else if (e.target.closest('[data-quitar-sub]')) {
      await quitarRecurrente(e.target.closest('[data-quitar-sub]').dataset.quitarSub);
      toast('Quitada de suscripciones');
      pintar();
    }
    else if (e.target.closest('#restablecer')) {
      for (const r of [...estado.recurrentes.values()].filter((x) => x.estado === 'descartado')) await quitarRecurrente(r.comercioNorm);
      toast('Listo, te volveré a preguntar');
      pintar();
    }
    else if (e.target.closest('#cargarEjemplo')) {
      await cargarEjemplo();
      window.dispatchEvent(new Event('datos-cambiaron'));
      toast('Datos de ejemplo cargados');
      pintar();
    }
  });

  cont.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const c = estado.categorias.find((x) => x.id === editandoId);
    await guardarCategoria({ ...c, nombre: f.get('nombre').trim() || c.nombre, icono: f.get('icono').trim() || c.icono, color: f.get('color') });
    editandoId = null;
    toast('Categoría guardada');
    pintar();
  });

  // Los montos se muestran con formato mientras escribes: 320000 → $320.000
  cont.addEventListener('input', (e) => {
    if (!e.target.classList.contains('input-monto') || e.target.id === 'horasMes') return;
    const n = parseMonto(e.target.value);
    e.target.value = n ? clp(n) : '';
  });

  cont.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.id === 'primeraCuota') {
      await setConfig('primeraCuota', t.value);
      toast('Listo');
    } else if (t.dataset.presupuesto) {
      const c = estado.categorias.find((x) => x.id === t.dataset.presupuesto);
      const n = parseMonto(t.value);
      const nueva = { ...c, presupuestoEjemplo: false };
      if (n) nueva.presupuesto = n; else delete nueva.presupuesto;
      await guardarCategoria(nueva);
      toast(n ? `Presupuesto de ${c.nombre}: ${clp(n)}` : `${c.nombre} sin presupuesto`);
    } else if (t.id === 'sueldo') {
      await setConfig('sueldo', parseMonto(t.value) || null);
      toast('Sueldo guardado');
      pintar();
    } else if (t.id === 'metodo') {
      await setConfig('metodo503020', t.checked);
    } else if (t.id === 'horasMes') {
      const h = Math.min(400, parseMonto(t.value));
      await setConfig('horasMes', h || null);
      toast(h ? `${h} horas al mes` : 'Horas por defecto');
      pintar();
    } else if (t.id === 'mostrarHoras') {
      await setConfig('mostrarHoras', t.checked);
    }
  });

  pintar();
  pedirPersistencia(); // no molesta: si el navegador no quiere, no pasa nada
}
