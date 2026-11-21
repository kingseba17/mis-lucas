// Inicio: el resumen visual del mes.
import {
  estado, categoria, opcCuotas, setConfig, pendientes, suscripciones, marcarRecurrente, actualizarGasto,
} from '../datos.js';
import { gustosPorEvaluar, balanceGustos } from '../ideas.js';
import { diasSinRespaldo } from '../respaldo.js';
import { clp, fechaLocalISO, nombreMes, sumarMesesClave, etiquetaDia } from '../formato.js';
import {
  compararMesAnterior, porCategoria, agruparTop, serieMensual, topComercios,
  gustosVsNecesarios, gastosHormiga, UMBRAL_HORMIGA,
} from '../calculos.js';
import {
  presupuestosDelMes, detectarRecurrentes, totalSuscripciones, resumenMes,
  tocaResumen, tocaRevisionSemanal, metodo503020, cuotasActivas,
} from '../analisis.js';
import { cuotasPorMes } from '../cuotas.js';
import { COLOR_OTRAS, TIPO_SUGERIDO } from '../categorias.js';
import { dona, columnas, barraPartes, ranking, activarTooltips } from '../graficos.js';
import { esc, avisoEjemplo, toast, horasTxt } from '../ui.js';
import { sinQueFue } from './revisar.js';

const ancho = (v, total) => `${Math.max(2, Math.min(100, total > 0 ? (v / total) * 100 : 0))}%`;

// ---------- Avisos de arriba ----------
function avisos(hoy, mes, opc) {
  const html = [];

  const mesResumen = tocaResumen(hoy, estado.config.resumenVisto);
  if (mesResumen) {
    const r = resumenMes(estado.gastos, mesResumen, opc);
    if (r.total > 0) {
      const top = categoria(r.topCategoria?.categoriaId);
      html.push(`<div class="aviso-card">
        <h2>📅 Tu mes de ${esc(nombreMes(mesResumen, false))}</h2>
        <p>Gastaste <b class="num">${clp(r.total)}</b>${r.porcentaje !== null ? ` (${r.porcentaje > 0 ? '↑' : '↓'} ${Math.abs(r.porcentaje)}% vs. el mes anterior)` : ''}. Lo más alto fue ${esc(top?.icono || '')} ${esc(top?.nombre || '—')}.</p>
        <div class="botones">
          <a class="boton primario" href="#resumen?mes=${mesResumen}">Ver resumen</a>
          <button type="button" class="boton" data-cerrar="resumenVisto" data-valor="${mesResumen}">Listo</button>
        </div>
      </div>`);
    }
  }

  if (tocaRevisionSemanal(hoy, estado.config.revisionSemanal)) {
    const nPend = pendientes().length;
    const nSin = sinQueFue().length;
    if (nPend + nSin > 0) {
      html.push(`<div class="aviso-card">
        <h2>🧹 Revisa 2 minutos</h2>
        <p>Es domingo: ${[nPend && `${nPend} por revisar`, nSin && `${nSin} sin “¿qué fue?”`].filter(Boolean).join(' y ')}.</p>
        <div class="botones">
          <a class="boton primario" href="#revisar" data-cerrar-link="revisionSemanal" data-valor="${hoy.slice(0, 10)}">Revisar ahora</a>
          <button type="button" class="boton" data-cerrar="revisionSemanal" data-valor="${hoy.slice(0, 10)}">Ahora no</button>
        </div>
      </div>`);
    }
  }

  // Respaldo: recordar si pasaron más de 30 días (y no lo pospusiste esta semana).
  const dias = diasSinRespaldo(estado.gastos, estado.config.ultimoRespaldo);
  const pospuesto = estado.config.respaldoPospuesto && (Date.now() - new Date(estado.config.respaldoPospuesto)) < 7 * 86400000;
  if (dias !== null && dias >= 30 && !pospuesto) {
    html.push(`<div class="aviso-card">
      <h2>💾 ${estado.config.ultimoRespaldo ? `Hace ${dias} días que no respaldas` : 'Haz tu primer respaldo'}</h2>
      <p>Tus datos viven solo en este dispositivo. Si borras la app de la pantalla de inicio, se borran tus gastos.</p>
      <div class="botones">
        <a class="boton primario" href="#respaldo">Respaldar ahora</a>
        <button type="button" class="boton" data-cerrar="respaldoPospuesto" data-valor="${new Date().toISOString()}">En unos días</button>
      </div>
    </div>`);
  }

  // ¿Valió la pena? Un gusto a la vez, desde el día siguiente.
  const porEvaluar = gustosPorEvaluar(estado.gastos, hoy);
  if (porEvaluar.length) {
    const g = porEvaluar[0];
    const cat = categoria(g.categoriaId);
    html.push(`<div class="aviso-card">
      <h2>🤔 ¿Valió la pena?</h2>
      <p>${esc(etiquetaDia(g.fecha))}: <b>${esc(g.queFue || g.comercio || cat?.nombre || 'un gusto')}</b>${g.queFue && g.comercio ? ` en ${esc(g.comercio)}` : ''} · <b class="num">${clp(g.monto)}</b>${porEvaluar.length > 1 ? ` <span class="texto-2">(${porEvaluar.length - 1} más)</span>` : ''}</p>
      <div class="botones">
        <button type="button" class="boton" data-valio="${esc(g.id)}" data-valor="true">👍 Sí</button>
        <button type="button" class="boton" data-valio="${esc(g.id)}" data-valor="false">👎 No</button>
        <button type="button" class="boton" data-valio="${esc(g.id)}" data-valor="omitido" style="color:var(--texto-2)">Saltar</button>
      </div>
    </div>`);
  }

  const nuevos = detectarRecurrentes(estado.gastos, mes).filter((r) => !estado.recurrentes.has(r.comercioNorm)).slice(0, 1);
  for (const r of nuevos) {
    html.push(`<div class="aviso-card">
      <h2>🔁 ¿${esc(r.comercio)} es una suscripción?</h2>
      <p>Se repite cada mes por cerca de <b class="num">${clp(r.monto)}</b> (${r.meses} meses seguidos).</p>
      <div class="botones">
        <button type="button" class="boton primario" data-recurrente="${esc(r.comercioNorm)}" data-estado="suscripcion">Sí, es suscripción</button>
        <button type="button" class="boton" data-recurrente="${esc(r.comercioNorm)}" data-estado="descartado">No</button>
      </div>
    </div>`);
  }
  return { html: html.join(''), nuevos };
}

// ---------- Tarjetas ----------
function tarjetaPresupuestos(mes, opc, dia) {
  const lista = presupuestosDelMes(estado.gastos, estado.categorias, mes, opc, dia);
  if (!lista.length) return '';
  const fila = (p) => {
    const estadoTxt = p.nivel === 'excedido'
      ? `🔴 Te pasaste por <b class="num">${clp(-p.queda)}</b>`
      : p.nivel === 'alerta'
        ? `⚠️ Vas en ${p.porcentaje}% · quedan <b class="num">${clp(p.queda)}</b>`
        : `Quedan <b class="num">${clp(p.queda)}</b> · ${p.porcentaje}%`;
    return `<a class="medidor ${p.nivel}" href="#movimientos?mes=${mes}&cat=${encodeURIComponent(p.categoria.id)}" style="display:block">
      <span class="linea"><span>${esc(p.categoria.icono)} ${esc(p.categoria.nombre)}</span><span class="num"><b>${clp(p.gastado)}</b> <span class="texto-2">de ${clp(p.limite)}</span></span></span>
      <span class="pista" style="display:block"><span class="relleno" style="width:${ancho(p.gastado, p.limite)}"></span></span>
      <span class="estado">${estadoTxt}</span>
    </a>`;
  };
  return `<div class="tarjeta"><h2>Presupuestos</h2>${lista.map(fila).join('')}</div>`;
}

function tarjeta503020(mes, opc, dia) {
  const sueldo = estado.config.sueldo;
  if (!sueldo || estado.config.metodo503020 === false) return '';
  const r = metodo503020(estado.gastos, mes, sueldo, TIPO_SUGERIDO, opc, dia);
  const fila = (nombre, x, metaPct, esAhorro) => {
    const bien = esAhorro ? x.monto >= x.meta : x.monto <= x.meta;
    const casi = !esAhorro && x.monto > x.meta * 0.8;
    const nivel = bien ? (casi ? 'alerta' : 'ok') : (esAhorro ? 'alerta' : 'excedido');
    const txt = esAhorro
      ? (x.monto >= 0 ? `Te quedan <b class="num">${clp(x.monto)}</b> (${x.porcentaje}%) · meta ${clp(x.meta)}` : `🔴 Gastaste <b class="num">${clp(-x.monto)}</b> más que tu sueldo`)
      : `${x.porcentaje}% del sueldo · meta ${metaPct}% (${clp(x.meta)})${bien ? '' : ' · 🔴 sobre la meta'}`;
    return `<div class="medidor ${nivel}">
      <span class="linea"><span>${nombre}</span><b class="num">${clp(Math.max(0, x.monto))}</b></span>
      <span class="pista" style="display:block"><span class="relleno" style="width:${ancho(Math.max(0, x.monto), x.meta)}"></span></span>
      <span class="estado">${txt}</span>
    </div>`;
  };
  return `<div class="tarjeta">
    <h2>50 / 30 / 20</h2>
    <p class="sub">Con tu sueldo de <b class="num">${clp(sueldo)}</b>, este mes hasta hoy:</p>
    ${fila('🏠 Necesidades', r.necesidades, 50)}
    ${fila('✨ Gustos', r.gustos, 30)}
    ${fila('🐷 Ahorro', r.ahorro, 20, true)}
    ${r.sinMarcar ? `<p class="texto-2" style="font-size:13px;margin-top:6px">${clp(r.sinMarcar)} sin marcar se clasificaron según su categoría.</p>` : ''}
  </div>`;
}

function tarjetaValio(mes) {
  const b = balanceGustos(estado.gastos, mes);
  if (!b.no.length && !b.si.length) return '';
  return `<div class="tarjeta">
    <div class="tarjeta-cab"><h2>👎 No valieron la pena</h2><b class="num">${clp(b.totalNo)}</b></div>
    ${b.no.length
      ? `<ul class="lista-simple">${b.no.slice(0, 3).map((g) => `<li><span>${esc(g.queFue || g.comercio || 'Gusto')}</span><span class="num">${clp(g.monto)}</span></li>`).join('')}</ul>`
      : '<p class="texto-2">Todos los gustos que evaluaste valieron la pena. 🙌</p>'}
    <p class="texto-2" style="font-size:13px;margin-top:6px">👍 ${b.si.length} sí valieron (${clp(b.totalSi)}) · <a href="#valio?mes=${mes}" style="color:var(--acento);font-weight:600">Ver todo</a></p>
  </div>`;
}

function tarjetaSuscripciones() {
  const { lista, total } = totalSuscripciones(suscripciones(), estado.gastos);
  if (!lista.length) return '';
  return `<div class="tarjeta">
    <div class="tarjeta-cab"><h2>🔁 Suscripciones</h2><b class="num">${clp(total)}/mes</b></div>
    <ul class="lista-simple">${lista.map((s) => `<li><span>${esc(s.comercio)}</span><span class="num">${clp(s.monto)}</span></li>`).join('')}</ul>
    <p class="texto-2" style="font-size:13px;margin-top:6px">Al año: <b class="num">${clp(total * 12)}</b>. Edítalas en Ajustes.</p>
  </div>`;
}

function tarjetaCuotas(mes, opc) {
  const proximas = cuotasPorMes(estado.gastos, sumarMesesClave(mes, 1), 6, opc);
  const total = proximas.reduce((s, x) => s + x.monto, 0);
  const activas = cuotasActivas(estado.gastos, mes, opc);
  if (!total && !activas.length) return '<div class="tarjeta"><h2>Cuotas que vienen</h2><p class="texto-2">No tienes cuotas pendientes. 🎉</p></div>';
  return `<div class="tarjeta">
    <h2>Cuotas que vienen</h2>
    <p class="sub">Ya tienes comprometidos <b class="num">${clp(total)}</b> en los próximos 6 meses.</p>
    ${columnas(proximas.map((x) => ({ mes: x.mes, total: x.monto })), { destacar: proximas[0].mes, etiquetar: [proximas[0].mes], titulo: 'Cuotas por mes' })}
    <ul class="lista-simple" style="margin-top:8px">${activas.map((x) => `
      <li><span>${esc(x.gasto.queFue || x.gasto.comercio || 'Compra')}
        <span class="det">${x.actual ? `cuota ${x.actual.numero} de ${x.actual.total} · ` : ''}${x.restantes ? `faltan ${x.restantes} · termina en ${esc(nombreMes(x.ultima.mes))}` : 'última cuota este mes'}</span></span>
        <span class="num" style="text-align:right">${clp(x.actual?.monto ?? x.ultima.monto)}/mes<span class="det">debes ${clp(x.montoRestante)}</span></span></li>`).join('')}</ul>
  </div>`;
}

export function render(cont) {
  activarTooltips();
  const hoy = fechaLocalISO();
  const opc = opcCuotas();
  const c = compararMesAnterior(estado.gastos, hoy, opc);
  const mes = c.mes;
  const mesPasado = nombreMes(c.anteriorMes, false);
  const { html: htmlAvisos, nuevos } = avisos(hoy, mes, opc);

  // ---------- Encabezado ----------
  let comparacion = `Sin gastos en ${mesPasado} para comparar.`;
  if (c.porcentaje !== null) {
    const sube = c.diferencia > 0;
    comparacion = c.diferencia === 0
      ? `Igual que ${mesPasado} a esta altura.`
      : `<b class="${sube ? 'sube' : 'baja'}">${sube ? '↑' : '↓'} ${Math.abs(c.porcentaje)}%</b> vs. ${mesPasado} al día ${c.dia} (${clp(c.anterior)})`;
  }

  // ---------- Categorías ----------
  const cats = porCategoria(estado.gastos, mes, opc, c.dia);
  const top = cats[0] ? categoria(cats[0].categoriaId) : null;
  const itemsDona = agruparTop(cats, 5).map((x) => {
    if (x.otras) return { etiqueta: `Otras (${x.incluye})`, valor: x.total, color: COLOR_OTRAS, href: `#movimientos?mes=${mes}` };
    const cat = categoria(x.categoriaId);
    return {
      etiqueta: cat?.nombre || 'Sin categoría', icono: cat?.icono, valor: x.total, color: cat?.color || COLOR_OTRAS,
      href: `#movimientos?mes=${mes}&cat=${encodeURIComponent(x.categoriaId)}`,
    };
  });

  // ---------- Meses ----------
  const nMeses = estado.config.mesesGrafico === 12 ? 12 : 6;
  // El mes actual se muestra "hasta hoy", igual que el número grande de arriba.
  const serie = serieMensual(estado.gastos, mes, nMeses, opc).map((x) => (x.mes === mes ? { ...x, total: c.actual } : x));
  const conGasto = serie.filter((x) => x.total > 0 && x.mes !== mes);
  const promedio = conGasto.length ? Math.round(conGasto.reduce((s, x) => s + x.total, 0) / conGasto.length) : 0;

  // ---------- Gustos, hormiga, comercios ----------
  const gn = gustosVsNecesarios(estado.gastos, mes, opc, c.dia);
  const hormiga = gastosHormiga(estado.gastos, mes, UMBRAL_HORMIGA, c.dia);
  const comercios = topComercios(estado.gastos, mes, opc, 5, c.dia);

  cont.innerHTML = `
    <section class="pagina dashboard">
      ${avisoEjemplo()}
      <div class="hero">
        <p class="etq">Este mes llevas</p>
        <p class="grande">${clp(c.actual)}</p>
        <p class="comp">${comparacion}</p>
        ${horasTxt(c.actual) ? `<p class="comp">⏱ Equivale a ${horasTxt(c.actual)} de trabajo.</p>` : ''}
        ${top ? `<p class="comp">Lo más alto: ${esc(top.icono)} <b>${esc(top.nombre)}</b> · ${clp(cats[0].total)}</p>` : ''}
      </div>
      ${htmlAvisos}

      <div class="grid-2">
        ${tarjetaPresupuestos(mes, opc, c.dia)}

        <div class="tarjeta">
          <h2>¿En qué se va?</h2>
          ${cats.length
            ? dona(itemsDona, { centro: clp(c.actual), subcentro: nombreMes(mes, false) })
            : '<p class="texto-2">Aún no hay gastos este mes.</p>'}
        </div>

        <div class="tarjeta">
          <div class="tarjeta-cab">
            <h2>Mes a mes</h2>
            <div class="selector" role="group" aria-label="Meses a mostrar">
              <button type="button" data-meses="6" class="${nMeses === 6 ? 'sel' : ''}">6 meses</button>
              <button type="button" data-meses="12" class="${nMeses === 12 ? 'sel' : ''}">12 meses</button>
            </div>
          </div>
          ${promedio ? `<p class="sub">Promedio de los meses anteriores: <b class="num">${clp(promedio)}</b></p>` : ''}
          ${columnas(serie, { destacar: mes, etiquetar: [mes], titulo: 'Gasto por mes' })}
        </div>

        <div class="tarjeta">
          <h2>Gustos vs. necesarios</h2>
          ${barraPartes([
            { etiqueta: 'Necesarios', valor: gn.necesario, color: 'var(--serie-necesario)' },
            { etiqueta: 'Gustos', valor: gn.gusto, color: 'var(--serie-gusto)' },
            { etiqueta: 'Sin marcar', valor: gn.sinMarcar, color: 'var(--barra-suave)' },
          ])}
        </div>

        ${tarjeta503020(mes, opc, c.dia)}
        ${tarjetaValio(mes)}

        <div class="tarjeta tile">
          <span class="tile-ico" aria-hidden="true">🐜</span>
          <div>
            <h2 style="font-size:15px;margin-bottom:2px">Gastos hormiga</h2>
            ${hormiga.n
              ? `<p class="tile-valor">${clp(hormiga.total)}</p><p>Son ${clp(hormiga.total)} en ${hormiga.n} ${hormiga.n === 1 ? 'compra chica' : 'compras chicas'} (menos de ${clp(UMBRAL_HORMIGA)}).</p>`
              : `<p>Ninguna compra bajo ${clp(UMBRAL_HORMIGA)} este mes. 👏</p>`}
          </div>
        </div>

        <div class="tarjeta">
          <h2>Top 5 comercios</h2>
          ${comercios.length
            ? ranking(comercios.map((x) => ({ etiqueta: x.comercio, valor: x.total, detalle: `${x.n} ${x.n === 1 ? 'compra' : 'compras'}` })))
            : '<p class="texto-2">Cuando anotes el comercio de tus gastos, aparecerán aquí.</p>'}
        </div>

        ${tarjetaSuscripciones()}
        ${tarjetaCuotas(mes, opc)}
      </div>
    </section>`;

  // ---------- Acciones ----------
  cont.querySelectorAll('[data-meses]').forEach((b) => b.addEventListener('click', async () => {
    await setConfig('mesesGrafico', Number(b.dataset.meses));
    render(cont);
  }));
  cont.querySelectorAll('[data-cerrar]').forEach((b) => b.addEventListener('click', async () => {
    await setConfig(b.dataset.cerrar, b.dataset.valor);
    render(cont);
  }));
  cont.querySelectorAll('[data-cerrar-link]').forEach((a) => a.addEventListener('click', () => {
    setConfig(a.dataset.cerrarLink, a.dataset.valor);
  }));
  cont.querySelectorAll('[data-valio]').forEach((b) => b.addEventListener('click', async () => {
    const v = b.dataset.valor;
    await actualizarGasto(b.dataset.valio, { valioLaPena: v === 'true' ? true : v === 'false' ? false : 'omitido' });
    if (v !== 'omitido') toast(v === 'true' ? '👍 Anotado' : '👎 Anotado. Lo verás en “No valieron la pena”.');
    render(cont);
  }));
  cont.querySelectorAll('[data-recurrente]').forEach((b) => b.addEventListener('click', async () => {
    const r = nuevos.find((x) => x.comercioNorm === b.dataset.recurrente);
    await marcarRecurrente(r, b.dataset.estado);
    toast(b.dataset.estado === 'suscripcion' ? `${r.comercio} agregada a suscripciones` : 'Ok, no te pregunto más por ese');
    render(cont);
  }));
}
