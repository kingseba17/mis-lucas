import { test } from 'node:test';
import assert from 'node:assert/strict';
import { totalMes, totalHastaDia, totalesPorMes, compararMesAnterior, porCategoria } from '../js/calculos.js';
import { clp, parseMonto, normalizar } from '../js/formato.js';

const g = (fecha, monto, categoriaId = 'otros', extra = {}) => ({ fecha, monto, categoriaId, medio: 'debito', cuotas: 1, ...extra });

const gastos = [
  g('2026-10-03T10:00', 50000, 'alimentacion'),
  g('2026-10-15T20:00', 15000, 'comida-fuera'),
  g('2026-10-28T12:00', 30000, 'transporte'),
  g('2026-10-14T18:00', 120000, 'educacion', { medio: 'credito', cuotas: 6 }), // 20.000 al mes oct→mar
  g('2026-11-02T09:00', 40000, 'alimentacion'),
  g('2026-11-20T21:00', 12990, 'comida-fuera'),
  g('2026-11-25T10:00', 8000, 'transporte'),
];

test('total del mes incluye la cuota de compras anteriores', () => {
  assert.equal(totalMes(gastos, '2026-10'), 50000 + 15000 + 30000 + 20000);
  assert.equal(totalMes(gastos, '2026-11'), 40000 + 12990 + 8000 + 20000);
  assert.equal(totalMes(gastos, '2027-03'), 20000);
  assert.equal(totalMes(gastos, '2027-04'), 0);
});

test('totalesPorMes reparte cada cuota en su mes', () => {
  const t = totalesPorMes(gastos);
  assert.equal(t['2026-10'], 115000);
  assert.equal(t['2026-12'], 20000);
  assert.equal(Object.values(t).reduce((a, b) => a + b), gastos.reduce((s, x) => s + x.monto, 0));
});

test('total hasta un día cuenta solo hasta ese día', () => {
  assert.equal(totalHastaDia(gastos, '2026-11', 21), 40000 + 12990 + 20000); // la cuota cae el 14
  assert.equal(totalHastaDia(gastos, '2026-11', 13), 40000);
});

test('comparación con el mes pasado al mismo día', () => {
  const c = compararMesAnterior(gastos, '2026-11-21T12:00');
  assert.equal(c.actual, 72990);
  assert.equal(c.anterior, 50000 + 15000 + 20000); // hasta el 21 de octubre
  assert.equal(c.diferencia, 72990 - 85000);
  assert.equal(c.porcentaje, -14);
});

test('el 31 se compara contra el último día del mes anterior', () => {
  const c = compararMesAnterior([g('2026-11-30T10:00', 1000), g('2026-12-31T10:00', 2000)], '2026-12-31T23:00');
  assert.equal(c.anterior, 1000);
  assert.equal(c.porcentaje, 100);
});

test('sin gastos el mes pasado no hay porcentaje', () => {
  assert.equal(compararMesAnterior([g('2026-11-01T10:00', 1000)], '2026-11-21T10:00').porcentaje, null);
});

test('por categoría, de mayor a menor', () => {
  const c = porCategoria(gastos, '2026-11');
  assert.deepEqual(c.map((x) => x.categoriaId), ['alimentacion', 'educacion', 'comida-fuera', 'transporte']);
  assert.equal(c[0].total, 40000);
});

test('formato chileno de pesos', () => {
  assert.equal(clp(12990), '$12.990');
  assert.equal(clp(0), '$0');
  assert.equal(clp(1234567), '$1.234.567');
  assert.equal(clp(999), '$999');
});

test('leer montos como vienen de Wallet o escritos a mano', () => {
  assert.equal(parseMonto('$12.990'), 12990);
  assert.equal(parseMonto('CLP 12.990'), 12990);
  assert.equal(parseMonto('12.990,00'), 12990);
  assert.equal(parseMonto('$1.234.567'), 1234567);
  assert.equal(parseMonto('12990'), 12990);
  assert.equal(parseMonto(''), 0);
});

test('normalizar comercios', () => {
  assert.equal(normalizar('  JUMBO   Las Condes '), 'jumbo las condes');
  assert.equal(normalizar('Líder Exprés'), 'lider expres');
});

import { serieMensual, topComercios, gustosVsNecesarios, gastosHormiga, agruparTop } from '../js/calculos.js';

test('serie de los últimos meses, con ceros donde no hubo gastos', () => {
  const s = serieMensual(gastos, '2026-11', 4);
  assert.deepEqual(s.map((x) => x.mes), ['2026-08', '2026-09', '2026-10', '2026-11']);
  assert.deepEqual(s.map((x) => x.total), [0, 0, 115000, 80990]);
});

test('top de comercios junta mayúsculas y tildes, y cuenta solo la cuota del mes', () => {
  const lista = [
    g('2026-11-02T10:00', 40000, 'alimentacion', { comercio: 'JUMBO' }),
    g('2026-11-09T10:00', 30000, 'alimentacion', { comercio: 'Jumbo' }),
    g('2026-11-05T10:00', 9000, 'transporte', { comercio: 'Uber' }),
    g('2026-11-06T10:00', 120000, 'otros', { comercio: 'Falabella', medio: 'credito', cuotas: 6 }),
    g('2026-11-07T10:00', 5000, 'otros'),
  ];
  const top = topComercios(lista, '2026-11');
  assert.deepEqual(top.map((x) => [x.comercio, x.total, x.n]), [['Jumbo', 70000, 2], ['Falabella', 20000, 1], ['Uber', 9000, 1]]);
});

test('gustos vs necesarios', () => {
  const lista = [
    g('2026-11-02T10:00', 10000, 'x', { tipo: 'gusto' }),
    g('2026-11-03T10:00', 30000, 'x', { tipo: 'necesario' }),
    g('2026-11-04T10:00', 5000, 'x'),
  ];
  assert.deepEqual(gustosVsNecesarios(lista, '2026-11'), { gusto: 10000, necesario: 30000, sinMarcar: 5000 });
});

test('gastos hormiga: menores a $5.000, sin cuotas', () => {
  const lista = [
    g('2026-11-02T10:00', 2500), g('2026-11-03T10:00', 4990), g('2026-11-04T10:00', 5000),
    g('2026-10-30T10:00', 1000), g('2026-11-05T10:00', 4000, 'x', { medio: 'credito', cuotas: 2 }),
  ];
  assert.deepEqual(gastosHormiga(lista, '2026-11'), { total: 7490, n: 2 });
});

test('agruparTop junta el resto en "otras"', () => {
  const lista = [6, 5, 4, 3, 2, 1].map((t, i) => ({ categoriaId: 'c' + i, total: t, n: 1 }));
  const r = agruparTop(lista, 3);
  assert.equal(r.length, 4);
  assert.deepEqual(r[3], { categoriaId: 'otras', otras: true, total: 6, n: 3, incluye: 3 });
  assert.equal(agruparTop(lista.slice(0, 4), 3).length, 4); // con 1 sobrante no vale la pena agrupar
});
