// "Tu mes de octubre": el resumen de un mes cerrado.
import { estado, categoria, opcCuotas, setConfig } from '../datos.js';
import { clp, fechaLocalISO, nombreMes, mesAnterior, sumarMesesClave, etiquetaDia } from '../formato.js';
import { porCategoria, topComercios, gastosHormiga } from '../calculos.js';
import { resumenMes } from '../analisis.js';
import { esc } from '../ui.js';

export function render(cont, { query }) {
  const actual = fechaLocalISO().slice(0, 7);
  const mes = /^\d{4}-\d{2}$/.test(query.get('mes') || '') ? query.get('mes') : mesAnterior(actual);
  const opc = opcCuotas();
  const r = resumenMes(estado.gastos, mes, opc);
  const cats = porCategoria(estado.gastos, mes, opc).slice(0, 5);
  const comercios = topComercios(estado.gastos, mes, opc, 3);
  const hormiga = gastosHormiga(estado.gastos, mes);
  const top = categoria(r.topCategoria?.categoriaId);
  const nombre = nombreMes(mes, false);
  const anteriorNombre = nombreMes(mesAnterior(mes), false);

  let comparacion = `Sin gastos en ${anteriorNombre} para comparar.`;
  if (r.porcentaje !== null) {
    comparacion = r.diferencia === 0
      ? `Igual que ${anteriorNombre}.`
      : `<b class="${r.diferencia > 0 ? 'sube' : 'baja'}">${r.diferencia > 0 ? '↑' : '↓'} ${Math.abs(r.porcentaje)}%</b> vs. ${anteriorNombre} (${r.diferencia > 0 ? '+' : '−'}${clp(Math.abs(r.diferencia))})`;
  }

  cont.innerHTML = `
    <section class="pagina">
      <header class="cab-mes">
        <a class="flecha" href="#resumen?mes=${sumarMesesClave(mes, -1)}" aria-label="Mes anterior">‹</a>
        <div class="centro"><h1 style="text-transform:none">Tu mes de ${esc(nombre)}</h1><p class="total">${esc(mes.slice(0, 4))}</p></div>
        ${mes < actual ? `<a class="flecha" href="#resumen?mes=${sumarMesesClave(mes, 1)}" aria-label="Mes siguiente">›</a>` : '<span style="width:44px"></span>'}
      </header>

      ${r.total ? `
      <div class="resumen-hero">
        <p class="texto-2">Gastaste</p>
        <p class="grande num">${clp(r.total)}</p>
        <p class="hero"><span class="comp">${comparacion}</span></p>
      </div>

      <div class="datos-grid">
        <div class="dato"><p class="etq">Lo más alto</p><p class="val">${esc(top?.icono || '')} ${clp(r.topCategoria?.total || 0)}</p><p class="det">${esc(top?.nombre || '—')}</p></div>
        <div class="dato"><p class="etq">Tu mayor gasto</p><p class="val">${clp(r.mayorGasto?.monto || 0)}</p><p class="det">${esc(r.mayorGasto ? (r.mayorGasto.queFue || r.mayorGasto.comercio || categoria(r.mayorGasto.categoriaId)?.nombre || '') : '—')}${r.mayorGasto ? ' · ' + esc(etiquetaDia(r.mayorGasto.fecha).toLowerCase()) : ''}</p></div>
        <div class="dato"><p class="etq">Compras</p><p class="val num">${r.nCompras}</p><p class="det">${clp(Math.round(r.total / Math.max(1, r.nCompras)))} en promedio</p></div>
        <div class="dato"><p class="etq">En gustos</p><p class="val">${clp(r.gustos)}</p><p class="det">${Math.round((r.gustos / r.total) * 100)}% del mes</p></div>
        <div class="dato"><p class="etq">🐜 Gastos hormiga</p><p class="val">${clp(hormiga.total)}</p><p class="det">${hormiga.n} compras chicas</p></div>
        <div class="dato"><p class="etq">Por día</p><p class="val">${clp(Math.round(r.total / Number(mes === actual ? fechaLocalISO().slice(8, 10) : new Date(+mes.slice(0, 4), +mes.slice(5, 7), 0).getDate())))}</p><p class="det">promedio diario</p></div>
      </div>

      <div class="tarjeta">
        <h2>Tus categorías</h2>
        <ul class="lista-simple">${cats.map((x) => { const c = categoria(x.categoriaId); return `<li><span>${esc(c?.icono || '❔')} ${esc(c?.nombre || 'Sin categoría')}</span><span class="num">${clp(x.total)}</span></li>`; }).join('')}</ul>
      </div>

      ${comercios.length ? `<div class="tarjeta"><h2>Donde más fuiste</h2><ul class="lista-simple">${comercios.map((x) => `<li><span>${esc(x.comercio)}<span class="det">${x.n} ${x.n === 1 ? 'compra' : 'compras'}</span></span><span class="num">${clp(x.total)}</span></li>`).join('')}</ul></div>` : ''}

      <a class="boton ancho" href="#movimientos?mes=${mes}">Ver todos los gastos de ${esc(nombre)}</a>`
      : `<p class="vacio-msg">No hay gastos en ${esc(nombre)}.</p>`}
    </section>`;

  if (estado.config.resumenVisto !== mes && mes === mesAnterior(actual)) setConfig('resumenVisto', mes);
}
