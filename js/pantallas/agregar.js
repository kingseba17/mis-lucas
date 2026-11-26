// Pantalla principal: registrar un gasto en segundos.
// Flujo rápido: monto en el teclado → toque en la categoría → Guardar.
import {
  estado, guardarGasto, borrarGasto, categoriasVisibles, categoria, setConfig,
  buscarReglas, buscarQueFue, reglaExacta, pendientes,
} from '../datos.js';
import { clp, fechaLocalISO, etiquetaFechaHora, MEDIOS } from '../formato.js';
import { repartir, MAX_CUOTAS } from '../cuotas.js';
import { esc, toast, sacudir, botonPegar, horasTxt } from '../ui.js';

const MAX_DIGITOS = 9;

function estadoInicial() {
  return {
    monto: 0, categoriaId: null, comercio: '', queFue: '',
    medio: estado.config.ultimoMedio || 'debito', cuotas: 1, tipo: null, fecha: null,
  };
}

export function render(cont, ctx = {}) {
  const editando = ctx.param ? estado.gastos.find((g) => g.id === ctx.param) : null;
  if (ctx.param && !editando) {
    cont.innerHTML = '<p class="vacio-msg">Ese gasto ya no existe.</p>';
    return;
  }
  let s = editando ? { ...editando } : estadoInicial();
  let categoriaTocada = !!editando; // si la elegiste a mano, las sugerencias no la cambian
  const pendiente = !!editando?.porRevisar; // llegó por Apple Pay y falta confirmarlo

  let cabecera = `<span></span>${botonPegar('pegar-mini')}`;
  if (pendiente) cabecera = `<a href="#revisar">‹ Por revisar</a><span>📲 Apple Pay${editando.tarjeta ? ' · ' + esc(editando.tarjeta) : ''}</span><span></span>`;
  else if (editando) cabecera = '<a href="#movimientos" data-volver>‹ Volver</a><span>Editar gasto</span><span></span>';

  cont.innerHTML = `
    <section class="agregar" id="agregar">
      <div class="agregar-cab">${cabecera}</div>
      <div class="monto-zona">
        <div class="monto vacio" id="monto" aria-live="polite">$0</div>
        <div class="monto-extra" id="montoExtra"></div>
      </div>
      <div class="agregar-scroll">
        <div class="cats" id="cats" role="radiogroup" aria-label="Categoría"></div>
        <div class="campo">
          <input type="text" id="queFue" placeholder="¿Qué fue?" autocomplete="off" enterkeyhint="done" maxlength="80">
          <div class="sug" id="sugQueFue" hidden></div>
        </div>
        <div class="fila-chips" id="medios" role="radiogroup" aria-label="Medio de pago">
          ${Object.entries(MEDIOS).map(([k, v]) => `<button type="button" class="chip" data-medio="${k}">${v}</button>`).join('')}
        </div>
        <div class="fila-chips">
          <label class="chip chip-select" id="cuotasChip">
            <span id="cuotasTxt">1 cuota</span> ▾
            <select id="cuotas" aria-label="Número de cuotas">
              ${Array.from({ length: MAX_CUOTAS }, (_, i) => `<option value="${i + 1}">${i + 1} ${i ? 'cuotas' : 'cuota'}</option>`).join('')}
            </select>
          </label>
          <button type="button" class="chip" data-tipo="necesario">✅ Necesario</button>
          <button type="button" class="chip" data-tipo="gusto">✨ Gusto</button>
          <label class="chip chip-fecha">
            🕒 <span id="fechaTxt">Ahora</span>
            <input type="datetime-local" id="fecha" aria-label="Fecha y hora">
          </label>
        </div>
        <div class="campo">
          <input type="text" id="comercio" placeholder="Comercio (opcional)" autocomplete="off" enterkeyhint="done" maxlength="60">
          <div class="sug" id="sugComercio" hidden></div>
        </div>
        ${editando && !pendiente ? `<div class="fila-chips" id="valio" hidden>
          <span class="texto-2" style="align-self:center;font-size:14px">¿Valió la pena?</span>
          <button type="button" class="chip" data-valio="true">👍 Sí</button>
          <button type="button" class="chip" data-valio="false">👎 No</button>
        </div>` : ''}
        ${editando ? `<button type="button" class="boton peligro ancho" id="borrar">${pendiente ? 'Descartar (no fue un gasto)' : 'Borrar este gasto'}</button>` : ''}
      </div>
      <div class="teclado" id="teclado">
        ${['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', '⌫'].map((k) => `<button type="button" data-tecla="${k}" aria-label="${k === '⌫' ? 'Borrar dígito' : k}">${k}</button>`).join('')}
      </div>
      <button type="button" class="guardar" id="guardar">${editando && !pendiente ? 'Guardar cambios' : 'Guardar'}</button>
    </section>`;

  const $ = (sel) => cont.querySelector(sel);
  const raiz = $('#agregar');
  const montoEl = $('#monto');
  const catsEl = $('#cats');
  const inQue = $('#queFue');
  const inCom = $('#comercio');
  const selCuotas = $('#cuotas');
  const inFecha = $('#fecha');

  // ---------- Pintar ----------
  function pintarMonto() {
    montoEl.textContent = clp(s.monto);
    montoEl.classList.toggle('vacio', !s.monto);
    let extra = '';
    if (s.medio === 'credito' && s.cuotas > 1 && s.monto) {
      const partes = repartir(s.monto, s.cuotas);
      extra = `${s.cuotas} cuotas de ${clp(partes[1])}${partes[0] !== partes[1] ? ` (la 1ª de ${clp(partes[0])})` : ''}`;
    }
    const horas = s.monto ? horasTxt(s.monto) : '';
    $('#montoExtra').textContent = [extra, horas && `= ${horas} de trabajo`].filter(Boolean).join(' · ');
  }

  function pintarCategorias() {
    const lista = categoriasVisibles();
    const actual = categoria(s.categoriaId);
    if (actual && actual.oculta) lista.push(actual);
    catsEl.innerHTML = lista.map((c) => `
      <button type="button" class="cat${c.id === s.categoriaId ? ' sel' : ''}" data-cat="${esc(c.id)}" style="--c:${esc(c.color)}" role="radio" aria-checked="${c.id === s.categoriaId}">
        <span class="emoji">${esc(c.icono)}</span><span class="nom">${esc(c.nombre)}</span>
      </button>`).join('');
  }

  function pintarOpciones() {
    cont.querySelectorAll('[data-medio]').forEach((b) => b.classList.toggle('sel', b.dataset.medio === s.medio));
    cont.querySelectorAll('[data-tipo]').forEach((b) => b.classList.toggle('sel', b.dataset.tipo === s.tipo));
    const valio = $('#valio');
    if (valio) {
      valio.hidden = s.tipo !== 'gusto';
      valio.querySelectorAll('[data-valio]').forEach((b) => b.classList.toggle('sel', String(s.valioLaPena) === b.dataset.valio));
    }
    $('#cuotasChip').hidden = s.medio !== 'credito';
    selCuotas.value = String(s.cuotas);
    $('#cuotasTxt').textContent = `${s.cuotas} ${s.cuotas > 1 ? 'cuotas' : 'cuota'}`;
    $('#fechaTxt').textContent = s.fecha ? etiquetaFechaHora(s.fecha) : 'Ahora';
    pintarMonto();
  }

  function pintarTodo() {
    inQue.value = s.queFue;
    inCom.value = s.comercio;
    pintarCategorias();
    pintarOpciones();
  }

  function elegirCategoria(id, aMano = true) {
    s.categoriaId = id;
    if (aMano) categoriaTocada = true;
    catsEl.querySelectorAll('.cat').forEach((b) => {
      const sel = b.dataset.cat === id;
      b.classList.toggle('sel', sel);
      b.setAttribute('aria-checked', sel);
    });
  }

  // ---------- Teclado ----------
  function tecla(k) {
    let t = s.monto ? String(s.monto) : '';
    if (k === '⌫') t = t.slice(0, -1);
    else if (k === '000') t = t ? t + '000' : '';
    else t += k;
    if (t.length > MAX_DIGITOS) { sacudir(montoEl); return; }
    s.monto = Number(t) || 0;
    pintarMonto();
  }
  $('#teclado').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tecla]');
    if (b) tecla(b.dataset.tecla);
  });
  // Mantener apretado ⌫ borra todo el monto.
  let apretado;
  const borrarTecla = $('[data-tecla="⌫"]');
  borrarTecla.addEventListener('pointerdown', () => { apretado = setTimeout(() => { s.monto = 0; pintarMonto(); }, 600); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => borrarTecla.addEventListener(ev, () => clearTimeout(apretado)));

  // Teclado físico en el computador.
  function alTeclado(e) {
    if (e.target.closest('input, select, textarea')) return;
    if (/^\d$/.test(e.key)) { tecla(e.key); e.preventDefault(); }
    else if (e.key === 'Backspace') { tecla('⌫'); e.preventDefault(); }
    else if (e.key === 'Enter') { guardar(); e.preventDefault(); }
  }
  document.addEventListener('keydown', alTeclado);

  // ---------- Categorías y opciones ----------
  catsEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cat]');
    if (b) elegirCategoria(b.dataset.cat);
  });
  $('#medios').addEventListener('click', (e) => {
    const b = e.target.closest('[data-medio]');
    if (!b) return;
    s.medio = b.dataset.medio;
    pintarOpciones();
  });
  cont.querySelectorAll('[data-tipo]').forEach((b) => b.addEventListener('click', () => {
    s.tipo = s.tipo === b.dataset.tipo ? null : b.dataset.tipo;
    pintarOpciones();
  }));
  $('#valio')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-valio]');
    if (!b) return;
    const v = b.dataset.valio === 'true';
    s.valioLaPena = s.valioLaPena === v ? null : v;
    pintarOpciones();
  });
  selCuotas.addEventListener('change', () => { s.cuotas = Number(selCuotas.value); pintarOpciones(); });
  inFecha.addEventListener('focus', () => { inFecha.value = s.fecha || fechaLocalISO(); });
  inFecha.addEventListener('click', () => { inFecha.value = s.fecha || fechaLocalISO(); });
  inFecha.addEventListener('change', () => { s.fecha = inFecha.value || null; pintarOpciones(); });

  // ---------- Texto y sugerencias ----------
  function mostrarSugerencias(caja, items) {
    if (!items.length) { caja.hidden = true; caja.innerHTML = ''; return; }
    caja.innerHTML = items.map((it, i) => {
      const c = categoria(it.categoriaId);
      return `<button type="button" data-i="${i}">
        <span class="ico" style="--c:${esc(c?.color || '#aaa')};width:32px;height:32px;font-size:16px">${esc(c?.icono || '❔')}</span>
        <span><span class="s-tit">${esc(it.titulo)}</span><br><span class="s-det">${esc(it.detalle)}</span></span>
      </button>`;
    }).join('');
    caja.hidden = false;
    caja.onpointerdown = (e) => e.preventDefault(); // que el input no pierda el foco antes del clic
    caja.onclick = (e) => {
      const b = e.target.closest('[data-i]');
      if (!b) return;
      items[Number(b.dataset.i)].elegir();
      caja.hidden = true;
    };
  }

  function desdeRegla(r) {
    return {
      categoriaId: r.categoriaId,
      titulo: r.comercio,
      detalle: [categoria(r.categoriaId)?.nombre, r.ultimoQueFue && `“${r.ultimoQueFue}”`].filter(Boolean).join(' · '),
      elegir: () => {
        s.comercio = r.comercio;
        if (r.ultimoQueFue) s.queFue = r.ultimoQueFue;
        inQue.value = s.queFue;
        inCom.value = s.comercio;
        elegirCategoria(r.categoriaId);
      },
    };
  }

  inQue.addEventListener('input', () => {
    s.queFue = inQue.value;
    // Puedes escribir el comercio aquí mismo: "Jumbo" sugiere Alimentación y lo último que compraste.
    const porComercio = buscarReglas(inQue.value, 2).map(desdeRegla);
    const porTexto = buscarQueFue(inQue.value, 4)
      .filter((q) => !porComercio.some((p) => p.titulo.toLowerCase() === q.queFue.toLowerCase()))
      .map((q) => ({
        categoriaId: q.categoriaId,
        titulo: q.queFue,
        detalle: [categoria(q.categoriaId)?.nombre, q.comercio].filter(Boolean).join(' · '),
        elegir: () => {
          s.queFue = q.queFue;
          inQue.value = q.queFue;
          if (q.comercio && !s.comercio) { s.comercio = q.comercio; inCom.value = q.comercio; }
          elegirCategoria(q.categoriaId);
        },
      }));
    mostrarSugerencias($('#sugQueFue'), [...porComercio, ...porTexto].slice(0, 4));
  });

  inCom.addEventListener('input', () => {
    s.comercio = inCom.value;
    mostrarSugerencias($('#sugComercio'), buscarReglas(inCom.value, 4).map(desdeRegla));
    const r = reglaExacta(inCom.value);
    if (r && !categoriaTocada) elegirCategoria(r.categoriaId, false);
  });

  // Al entrar a "¿Qué fue?" vacío, ofrece lo que pusiste la última vez en este comercio.
  inQue.addEventListener('focus', () => {
    if (inQue.value || !s.comercio) return;
    const r = reglaExacta(s.comercio);
    const anterior = s.sugerenciaQueFue || r?.ultimoQueFue;
    if (!anterior) return;
    mostrarSugerencias($('#sugQueFue'), [{
      categoriaId: r?.categoriaId || s.categoriaId,
      titulo: anterior,
      detalle: `La última vez en ${r?.comercio || s.comercio}`,
      elegir: () => {
        s.queFue = anterior;
        inQue.value = anterior;
        if (!s.categoriaId && r) elegirCategoria(r.categoriaId);
      },
    }]);
  });

  [inQue, inCom].forEach((inp) => {
    inp.addEventListener('focus', () => raiz.classList.add('escribiendo'));
    inp.addEventListener('blur', () => {
      setTimeout(() => {
        if (!cont.contains(document.activeElement) || !document.activeElement.matches('input[type=text]')) raiz.classList.remove('escribiendo');
        cont.querySelectorAll('.sug').forEach((x) => { x.hidden = true; });
      }, 120);
    });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); inp.blur(); }
    });
  });

  // ---------- Guardar ----------
  let guardando = false;
  async function guardar() {
    if (guardando) return; // evita guardar dos veces con un doble toque
    guardando = true;
    try {
      await guardarDeVerdad();
    } catch (error) {
      console.error(error);
      toast(`No pude guardar: ${error?.message || error}. Intenta de nuevo.`);
    } finally {
      guardando = false;
    }
  }

  async function guardarDeVerdad() {
    if (!s.monto) { sacudir(montoEl); toast('Escribe el monto'); return; }
    if (!s.categoriaId) { sacudir(catsEl); toast('Elige una categoría'); return; }
    const datos = {
      ...(editando || {}),
      fecha: s.fecha || fechaLocalISO(),
      monto: s.monto,
      categoriaId: s.categoriaId,
      comercio: s.comercio.trim(),
      queFue: s.queFue.trim(),
      medio: s.medio,
      cuotas: s.medio === 'credito' ? s.cuotas : 1,
      tipo: s.tipo,
      valioLaPena: s.tipo === 'gusto' ? (s.valioLaPena ?? null) : null,
      porRevisar: false,
    };
    const g = await guardarGasto(datos);
    await setConfig('ultimoMedio', s.medio);
    window.dispatchEvent(new Event('datos-cambiaron'));
    if (pendiente) {
      toast(`Guardado ${clp(g.monto)} · ${categoria(g.categoriaId)?.nombre || ''}`);
      location.hash = pendientes().length ? '#revisar' : '#agregar';
      return;
    }
    if (editando) {
      toast('Cambios guardados');
      location.hash = `#movimientos?mes=${g.fecha.slice(0, 7)}`;
      return;
    }
    toast(`Guardado ${clp(g.monto)} · ${categoria(g.categoriaId)?.nombre || ''}`, {
      accion: 'Deshacer',
      alAccion: async () => { await borrarGasto(g.id); window.dispatchEvent(new Event('datos-cambiaron')); toast('Listo, lo deshice'); },
    });
    s = estadoInicial();
    categoriaTocada = false;
    pintarTodo();
  }
  $('#guardar').addEventListener('click', guardar);

  $('#borrar')?.addEventListener('click', async () => {
    if (!confirm(pendiente ? '¿Descartar este gasto de Apple Pay?' : '¿Borrar este gasto? No se puede deshacer.')) return;
    await borrarGasto(editando.id);
    window.dispatchEvent(new Event('datos-cambiaron'));
    toast(pendiente ? 'Descartado' : 'Gasto borrado');
    location.hash = pendiente ? (pendientes().length ? '#revisar' : '#agregar') : `#movimientos?mes=${editando.fecha.slice(0, 7)}`;
  });

  // "Volver" regresa a donde estabas (por ejemplo, a tu búsqueda), si se puede.
  $('[data-volver]')?.addEventListener('click', (e) => {
    if (history.length > 1) { e.preventDefault(); history.back(); }
  });

  pintarTodo();
  // Desde Apple Pay: monto y comercio listos, el cursor queda en "¿Qué fue?".
  if (pendiente && ctx.query?.get('desde') === 'applepay') setTimeout(() => inQue.focus(), 60);
  return () => document.removeEventListener('keydown', alTeclado);
}
