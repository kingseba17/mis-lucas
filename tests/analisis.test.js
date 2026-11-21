import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  nivelPresupuesto, presupuestosDelMes, detectarRecurrentes, totalSuscripciones,
  resumenMes, tocaResumen, tocaRevisionSemanal, metodo503020, cuotasActivas,
} from '../js/analisis.js';

const g = (fecha, monto, categoriaId = 'otros', extra = {}) => ({
  fecha, monto, categoriaId, medio: 'debito', cuotas: 1, comercio: '', comercioNorm: '', ...extra,
});
const c = (comercio) => ({ comercio, comercioNorm: comercio.toLowerCase() });

test('presupuesto: verde bajo 80%, amarillo desde 80% y rojo desde 100%', () => {
  assert.equal(nivelPresupuesto(79000, 100000).nivel, 'ok');
  assert.equal(nivelPresupuesto(80000, 100000).nivel, 'alerta');
  assert.equal(nivelPresupuesto(99999, 100000).nivel, 'alerta');
  assert.equal(nivelPresupuesto(100000, 100000).nivel, 'excedido');
  assert.equal(nivelPresupuesto(130000, 100000).queda, -30000);
  assert.equal(nivelPresupuesto(5000, 0), null);
});

test('presupuestos del mes, del más apretado al más holgado', () => {
  const cats = [{ id: 'a', presupuesto: 100000 }, { id: 'b', presupuesto: 50000 }, { id: 'c' }];
  const gastos = [g('2026-11-02T10:00', 30000, 'a'), g('2026-11-03T10:00', 45000, 'b'), g('2026-11-03T10:00', 9000, 'c')];
  const r = presupuestosDelMes(gastos, cats, '2026-11');
  assert.deepEqual(r.map((x) => [x.categoria.id, x.nivel]), [['b', 'alerta'], ['a', 'ok']]);
});

test('detecta recurrentes: mismo comercio una vez al mes con monto parecido', () => {
  const gastos = [
    g('2026-09-05T06:00', 9490, 'suscripciones', c('Netflix')),
    g('2026-10-05T06:00', 9490, 'suscripciones', c('Netflix')),
    g('2026-11-05T06:00', 9990, 'suscripciones', c('Netflix')), // subió un poco: sigue contando
    g('2026-10-08T10:00', 30000, 'hogar', c('Enel')),
    g('2026-11-08T10:00', 34000, 'hogar', c('Enel')),
    g('2026-10-04T10:00', 60000, 'alimentacion', c('Jumbo')), // varias veces al mes: no
    g('2026-10-11T10:00', 55000, 'alimentacion', c('Jumbo')),
    g('2026-11-04T10:00', 58000, 'alimentacion', c('Jumbo')),
    g('2026-10-20T10:00', 15000, 'otros', c('Regalo')), // montos muy distintos: no
    g('2026-11-20T10:00', 80000, 'otros', c('Regalo')),
    g('2026-11-12T10:00', 6990, 'suscripciones', c('Spotify')), // un solo mes: todavía no
    g('2026-10-14T10:00', 120000, 'otros', { ...c('PC Factory'), medio: 'credito', cuotas: 6 }), // cuotas: no
    g('2026-11-14T10:00', 120000, 'otros', { ...c('PC Factory'), medio: 'credito', cuotas: 6 }),
  ];
  gastos.push(
    g('2026-10-06T18:00', 35000, 'transporte', c('Shell')), // bencina: monto parecido pero en días muy distintos
    g('2026-11-19T18:00', 36000, 'transporte', c('Shell')),
  );
  const r = detectarRecurrentes(gastos, '2026-11');
  // primero las de categoría Suscripciones
  assert.deepEqual(r.map((x) => [x.comercio, x.monto, x.meses]), [['Netflix', 9990, 3], ['Enel', 34000, 2]]);
});

test('total de suscripciones usa el último cobro', () => {
  const subs = [{ comercioNorm: 'netflix', comercio: 'Netflix', monto: 9490 }, { comercioNorm: 'spotify', comercio: 'Spotify', monto: 6990 }];
  const gastos = [g('2026-10-05T06:00', 9490, 's', c('Netflix')), g('2026-11-05T06:00', 9990, 's', c('Netflix'))];
  assert.equal(totalSuscripciones(subs, gastos).total, 9990 + 6990);
});

test('resumen del mes', () => {
  const gastos = [
    g('2026-09-10T10:00', 100000, 'alimentacion'),
    g('2026-10-03T10:00', 50000, 'alimentacion'),
    g('2026-10-15T20:00', 15000, 'comida-fuera', { tipo: 'gusto' }),
    g('2026-10-20T20:00', 90000, 'otros', { medio: 'credito', cuotas: 3 }),
  ];
  const r = resumenMes(gastos, '2026-10');
  assert.equal(r.total, 50000 + 15000 + 30000);
  assert.equal(r.anterior, 100000);
  assert.equal(r.porcentaje, -5);
  assert.equal(r.topCategoria.categoriaId, 'alimentacion');
  assert.equal(r.mayorGasto.monto, 90000);
  assert.equal(r.nCompras, 3);
  assert.equal(r.gustos, 15000);
});

test('el resumen aparece la primera semana del mes y se puede cerrar', () => {
  assert.equal(tocaResumen('2026-11-01T09:00', null), '2026-10');
  assert.equal(tocaResumen('2026-11-07T09:00', null), '2026-10');
  assert.equal(tocaResumen('2026-11-08T09:00', null), null);
  assert.equal(tocaResumen('2026-11-02T09:00', '2026-10'), null);
  assert.equal(tocaResumen('2027-01-01T09:00', null), '2026-12');
});

test('la revisión semanal es el domingo, una vez', () => {
  assert.equal(tocaRevisionSemanal('2026-11-22T10:00', null), true); // domingo
  assert.equal(tocaRevisionSemanal('2026-11-22T10:00', '2026-11-22'), false);
  assert.equal(tocaRevisionSemanal('2026-11-21T10:00', null), false); // sábado
});

test('50/30/20 con sueldo de $1.000.000', () => {
  const gastos = [
    g('2026-11-02T10:00', 300000, 'hogar', { tipo: 'necesario' }),
    g('2026-11-03T10:00', 100000, 'comida-fuera', { tipo: 'gusto' }),
    g('2026-11-04T10:00', 50000, 'entretenimiento'), // sin marcar → sugerido gusto
    g('2026-11-05T10:00', 40000, 'salud'), // sin marcar → necesario por defecto
  ];
  const r = metodo503020(gastos, '2026-11', 1000000, { entretenimiento: 'gusto' });
  assert.equal(r.necesidades.monto, 340000);
  assert.equal(r.necesidades.meta, 500000);
  assert.equal(r.gustos.monto, 150000);
  assert.equal(r.gustos.porcentaje, 15);
  assert.equal(r.ahorro.monto, 510000);
  assert.equal(r.ahorro.meta, 200000);
  assert.equal(r.sinMarcar, 90000);
});

test('cuotas activas: cuánto falta y cuándo termina', () => {
  const gastos = [g('2026-10-14T10:00', 120000, 'otros', { medio: 'credito', cuotas: 6 }), g('2026-11-01T10:00', 5000)];
  const [x] = cuotasActivas(gastos, '2026-11');
  assert.equal(x.actual.numero, 2);
  assert.equal(x.restantes, 4);
  assert.equal(x.montoRestante, 80000);
  assert.equal(x.ultima.mes, '2027-03');
  assert.equal(cuotasActivas(gastos, '2027-04').length, 0);
});
