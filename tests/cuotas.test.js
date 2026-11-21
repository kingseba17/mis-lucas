import { test } from 'node:test';
import assert from 'node:assert/strict';
import { repartir, distribuir, cuotasPorMes, normalizarCuotas } from '../js/cuotas.js';
import { sumarMeses } from '../js/formato.js';

const compra = (extra) => ({ fecha: '2026-11-21T14:30', monto: 120000, medio: 'credito', cuotas: 6, ...extra });

test('$120.000 en 6 cuotas = 6 cuotas de $20.000', () => {
  assert.deepEqual(repartir(120000, 6), [20000, 20000, 20000, 20000, 20000, 20000]);
});

test('si no divide exacto, el resto va en la primera cuota y la suma cuadra', () => {
  const c = repartir(100000, 3);
  assert.deepEqual(c, [33334, 33333, 33333]);
  assert.equal(c.reduce((a, b) => a + b), 100000);
  const d = repartir(12990, 7);
  assert.equal(d.reduce((a, b) => a + b), 12990);
});

test('las cuotas se limitan entre 1 y 48', () => {
  assert.equal(normalizarCuotas(0), 1);
  assert.equal(normalizarCuotas(99), 48);
  assert.equal(normalizarCuotas('6'), 6);
  assert.equal(repartir(48000, 60).length, 48);
});

test('compra en 6 cuotas aparece en 6 meses seguidos, partiendo en el mes de la compra', () => {
  const partes = distribuir(compra());
  assert.deepEqual(partes.map((p) => p.mes), ['2026-11', '2026-12', '2027-01', '2027-02', '2027-03', '2027-04']);
  assert.ok(partes.every((p) => p.monto === 20000));
  assert.deepEqual(partes.map((p) => p.numero), [1, 2, 3, 4, 5, 6]);
});

test('con primera cuota "al mes siguiente" todo se corre un mes', () => {
  const partes = distribuir(compra(), { primeraCuota: 'siguiente' });
  assert.equal(partes[0].mes, '2026-12');
  assert.equal(partes[5].mes, '2027-05');
});

test('débito, efectivo o crédito en 1 cuota no se reparten', () => {
  assert.equal(distribuir(compra({ medio: 'debito' })).length, 1);
  assert.equal(distribuir(compra({ cuotas: 1 })).length, 1);
  assert.equal(distribuir(compra({ medio: 'debito' }))[0].monto, 120000);
});

test('una compra el 31 cae el último día de los meses cortos', () => {
  assert.equal(sumarMeses('2027-01-31T10:00', 1), '2027-02-28T10:00');
  assert.equal(sumarMeses('2028-01-31T10:00', 1), '2028-02-29T10:00');
  const partes = distribuir({ fecha: '2026-10-31T09:00', monto: 40000, medio: 'credito', cuotas: 4 });
  assert.deepEqual(partes.map((p) => p.fecha.slice(0, 10)), ['2026-10-31', '2026-11-30', '2026-12-31', '2027-01-31']);
});

test('cuotasPorMes suma lo comprometido en los próximos meses', () => {
  const gastos = [
    compra(),
    { fecha: '2026-10-05T10:00', monto: 90000, medio: 'credito', cuotas: 3 },
    { fecha: '2026-11-02T10:00', monto: 5000, medio: 'debito', cuotas: 1 },
  ];
  assert.deepEqual(cuotasPorMes(gastos, '2026-12', 6), [
    { mes: '2026-12', monto: 50000 },
    { mes: '2027-01', monto: 20000 },
    { mes: '2027-02', monto: 20000 },
    { mes: '2027-03', monto: 20000 },
    { mes: '2027-04', monto: 20000 },
    { mes: '2027-05', monto: 0 },
  ]);
});
