// Lista de gastos del mes, agrupados por día.
import { estado, categoria, opcCuotas } from '../datos.js';
import { clp, fechaLocalISO, etiquetaDia, nombreMes, sumarMesesClave } from '../formato.js';
import { usaCuotas, distribuir } from '../cuotas.js';
import { totalMes } from '../calculos.js';
import { esc, filaGasto, avisoEjemplo } from '../ui.js';
import { buscarGastos } from '../ideas.js';

export function render(cont, { query }) {
  const mes = /^\d{4}-\d{2}$/.test(query.get('mes') || '') ? query.get('mes') : fechaLocalISO().slice(0, 7);
  const catId = query.get('cat');
  const cat = catId ? categoria(catId) : null;
  const filtrar = (g) => !catId || g.categoriaId === catId;
  const opc = opcCuotas();
  const gastosFiltrados = estado.gastos.filter(filtrar);

  const delMes = gastosFiltrados.filter((g) => g.fecha.startsWith(mes)).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const cuotasAnteriores = gastosFiltrados
    .filter((g) => usaCuotas(g) && !g.fecha.startsWith(mes))
    .map((g) => ({ g, parte: distribuir(g, opc).find((p) => p.mes === mes) }))
    .filter((x) => x.parte)
    .sort((a, b) => b.parte.fecha.localeCompare(a.parte.fecha));

  const total = totalMes(gastosFiltrados, mes, opc);
  const enlace = (m) => `#movimientos?mes=${m}${catId ? `&cat=${encodeURIComponent(catId)}` : ''}`;

  // Agrupar por día
  const dias = new Map();
  for (const g of delMes) {
    const d = g.fecha.slice(0, 10);
    if (!dias.has(d)) dias.set(d, []);
    dias.get(d).push(g);
  }
  const montoEnMes = (g) => distribuir(g, opc).find((p) => p.mes === mes)?.monto ?? 0;

  const grupos = [...dias.entries()].map(([dia, lista]) => `
    <div class="grupo">
      <h3><span>${esc(etiquetaDia(dia + 'T00:00'))}</span><span class="num">${clp(lista.reduce((s, g) => s + montoEnMes(g), 0))}</span></h3>
      <div class="lista">${lista.map((g) => filaGasto(g, categoria(g.categoriaId), usaCuotas(g) ? { nota: `${g.cuotas} cuotas · ${clp(montoEnMes(g))} este mes` } : {})).join('')}</div>
    </div>`).join('');

  const seccionCuotas = cuotasAnteriores.length ? `
    <div class="grupo">
      <h3><span>Cuotas de compras anteriores</span><span class="num">${clp(cuotasAnteriores.reduce((s, x) => s + x.parte.monto, 0))}</span></h3>
      <div class="lista">${cuotasAnteriores.map(({ g, parte }) => filaGasto(g, categoria(g.categoriaId), {
        monto: parte.monto, sub: `cuota ${parte.numero} de ${parte.total}`, nota: `total ${clp(g.monto)}`,
      })).join('')}</div>
    </div>` : '';

  cont.innerHTML = `
    <section class="pagina">
      <div class="buscador">
        <input type="search" id="buscar" placeholder="🔍 ¿Cuándo compré…?" autocomplete="off" enterkeyhint="search" value="${esc(query.get('q') || '')}" aria-label="Buscar gastos">
      </div>
      <div id="resultados"></div>
      <div id="vistaMes">
        <header class="cab-mes">
          <a class="flecha" href="${enlace(sumarMesesClave(mes, -1))}" aria-label="Mes anterior">‹</a>
          <div class="centro">
            <h1>${esc(nombreMes(mes))}</h1>
            <p class="total num">${clp(total)} · ${delMes.length} ${delMes.length === 1 ? 'gasto' : 'gastos'}</p>
          </div>
          <a class="flecha" href="${enlace(sumarMesesClave(mes, 1))}" aria-label="Mes siguiente">›</a>
        </header>
        ${cat ? `<div><a class="chip sel" href="#movimientos?mes=${mes}">${esc(cat.icono)} ${esc(cat.nombre)} ✕</a></div>` : ''}
        ${avisoEjemplo()}
        ${!catId && mes < fechaLocalISO().slice(0, 7) && delMes.length ? `<a class="boton ancho" href="#resumen?mes=${mes}">📅 Ver el resumen de ${esc(nombreMes(mes, false))}</a>` : ''}
        ${grupos || seccionCuotas ? grupos + seccionCuotas : '<p class="vacio-msg">No hay gastos este mes.<br>Toca <b>+</b> para agregar uno.</p>'}
      </div>
    </section>`;

  // ---------- Buscador: "¿cuándo compré…?" en todos los meses ----------
  const entrada = cont.querySelector('#buscar');
  const resultados = cont.querySelector('#resultados');
  const vistaMes = cont.querySelector('#vistaMes');
  let espera;

  function buscar() {
    const texto = entrada.value.trim();
    // Guarda la búsqueda en la dirección (sin recargar) para que "Volver" desde un gasto la conserve.
    const params = new URLSearchParams(query);
    if (texto) params.set('q', texto); else params.delete('q');
    history.replaceState(null, '', `#movimientos${params.toString() ? '?' + params : ''}`);

    if (texto.length < 2) {
      resultados.innerHTML = texto ? '<p class="texto-2">Escribe al menos 2 letras.</p>' : '';
      vistaMes.hidden = !!texto;
      return;
    }
    vistaMes.hidden = true;
    const encontrados = buscarGastos(estado.gastos, texto, (id) => categoria(id)?.nombre || '');
    if (!encontrados.length) {
      resultados.innerHTML = `<p class="vacio-msg">No encontré “${esc(texto)}”.<br>Prueba con otra palabra del comercio o de “¿qué fue?”.</p>`;
      return;
    }
    const porMes = new Map();
    for (const g of encontrados) {
      const m = g.fecha.slice(0, 7);
      if (!porMes.has(m)) porMes.set(m, []);
      porMes.get(m).push(g);
    }
    const suma = encontrados.reduce((s, g) => s + g.monto, 0);
    const ultima = encontrados[0];
    resultados.innerHTML = `
      <p class="texto-2" style="margin:2px 4px 0">Encontré <b>${encontrados.length}</b> ${encontrados.length === 1 ? 'gasto' : 'gastos'} · <b class="num">${clp(suma)}</b> en total. La última vez: <b>${esc(etiquetaDia(ultima.fecha).toLowerCase())}</b>${ultima.fecha.slice(0, 7) !== fechaLocalISO().slice(0, 7) ? ` de ${esc(nombreMes(ultima.fecha.slice(0, 7)))}` : ''}.</p>
      ${[...porMes.entries()].map(([m, lista]) => `
        <div class="grupo">
          <h3><span>${esc(nombreMes(m))}</span><span class="num">${clp(lista.reduce((s, g) => s + g.monto, 0))}</span></h3>
          <div class="lista">${lista.map((g) => filaGasto(g, categoria(g.categoriaId), { sub: etiquetaDia(g.fecha) })).join('')}</div>
        </div>`).join('')}`;
  }

  entrada.addEventListener('input', () => { clearTimeout(espera); espera = setTimeout(buscar, 120); });
  entrada.addEventListener('keydown', (e) => { if (e.key === 'Enter') entrada.blur(); });
  if (entrada.value) buscar();
}
