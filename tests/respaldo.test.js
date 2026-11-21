import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aCSV, crearRespaldo, validarRespaldo, combinar, diasSinRespaldo, nombreArchivo } from '../js/respaldo.js';

const cats = [{ id: 'alimentacion', nombre: 'Alimentación (súper)' }, { id: 'otros', nombre: 'Otros' }];
const g = (id, fecha, monto, extra = {}) => ({ id, fecha, monto, categoriaId: 'alimentacion', comercio: '', queFue: '', medio: 'debito', cuotas: 1, tipo: null, valioLaPena: null, origen: 'manual', ...extra });

test('CSV para Excel: BOM, punto y coma, tildes y cuotas', () => {
  const csv = aCSV([
    g('b', '2026-11-21T14:30', 120000, { categoriaId: 'otros', comercio: 'Decathlon', queFue: 'Bicicleta', medio: 'credito', cuotas: 6, tipo: 'gusto', valioLaPena: true }),
    g('a', '2026-11-02T09:05', 12990, { comercio: 'Jumbo', queFue: 'Pan; leche y "huevos"', origen: 'applepay' }),
  ], cats);
  assert.ok(csv.startsWith('﻿'));
  const lineas = csv.slice(1).trim().split('\r\n');
  assert.equal(lineas[0], 'Fecha;Hora;Monto;Categoría;Comercio;Qué fue;Medio de pago;Cuotas;Monto cuota;Tipo;Valió la pena;Origen');
  assert.equal(lineas[1], '2026-11-02;09:05;12990;Alimentación (súper);Jumbo;"Pan; leche y ""huevos""";Débito;1;12990;;;Apple Pay'); // ordenado por fecha
  assert.equal(lineas[2], '2026-11-21;14:30;120000;Otros;Decathlon;Bicicleta;Crédito;6;20000;Gusto;Sí;Manual');
});

const estado = {
  gastos: [g('a', '2026-10-01T10:00', 1000), g('b', '2026-11-05T10:00', 2000, { esEjemplo: true })],
  categorias: cats,
  reglas: new Map([['jumbo', { comercioNorm: 'jumbo', categoriaId: 'alimentacion' }]]),
  recurrentes: new Map([['netflix', { comercioNorm: 'netflix', estado: 'suscripcion' }]]),
  config: { sueldo: 900000, ultimoRespaldo: '2026-11-01', resumenVisto: '2026-10' },
};

test('respaldo completo: gastos, categorías, reglas, suscripciones y ajustes', () => {
  const r = JSON.parse(JSON.stringify(crearRespaldo(estado, new Date('2026-11-21T12:00:00Z'))));
  assert.equal(r.app, 'mis-lucas');
  assert.equal(r.gastos.length, 2);
  assert.equal(r.reglas[0].comercioNorm, 'jumbo');
  assert.equal(r.recurrentes[0].estado, 'suscripcion');
  assert.deepEqual(r.config, { sueldo: 900000 }); // lo propio del dispositivo no viaja
  const v = validarRespaldo(r);
  assert.ok(v.ok);
  assert.deepEqual(
    { gastos: v.resumen.gastos, ejemplo: v.resumen.ejemplo, desde: v.resumen.desde, total: v.resumen.total, suscripciones: v.resumen.suscripciones },
    { gastos: 2, ejemplo: 1, desde: '2026-10-01T10:00', total: 3000, suscripciones: 1 },
  );
});

test('rechaza archivos que no son respaldos', () => {
  assert.equal(validarRespaldo(null).ok, false);
  assert.equal(validarRespaldo({ hola: 1 }).ok, false);
  assert.equal(validarRespaldo({ app: 'mis-lucas', version: 99, gastos: [], categorias: [] }).ok, false);
  assert.match(validarRespaldo({ app: 'mis-lucas', version: 1, gastos: [{ id: 'x', fecha: '2026', monto: 'mucho' }], categorias: [] }).error, /dañados/);
});

test('importar: reemplazar o combinar sin duplicar', () => {
  const actual = { gastos: [g('a', '2026-10-01T10:00', 1000)], categorias: cats, reglas: [], recurrentes: [], config: { sueldo: 1 } };
  const resp = { gastos: [g('a', '2026-10-01T10:00', 9999), g('c', '2026-11-01T10:00', 3000)], categorias: [{ id: 'nueva', nombre: 'Nueva' }], reglas: [], recurrentes: [], config: { sueldo: 2 } };
  const r1 = combinar(actual, resp, 'reemplazar');
  assert.deepEqual(r1.gastos.map((x) => x.monto), [9999, 3000]);
  assert.equal(r1.config.sueldo, 2);
  const r2 = combinar(actual, resp, 'combinar');
  assert.deepEqual(r2.gastos.map((x) => x.monto), [1000, 3000]); // el que ya existía no se pisa
  assert.deepEqual(r2.categorias.map((x) => x.id), ['alimentacion', 'otros', 'nueva']);
  assert.equal(r2.config.sueldo, 1);
});

test('recordatorio de respaldo a los 30 días', () => {
  const ahora = new Date('2026-11-21T12:00:00');
  assert.equal(diasSinRespaldo([g('a', '2026-10-01T10:00', 1, { esEjemplo: true })], null, ahora), null); // solo ejemplo
  assert.equal(diasSinRespaldo([g('a', '2026-10-01T10:00', 1, { creado: '2026-10-01T10:00' })], null, ahora), 51);
  assert.equal(diasSinRespaldo([g('a', '2026-10-01T10:00', 1)], '2026-11-11T12:00:00', ahora), 10);
});

test('nombres de archivo con la fecha', () => {
  assert.equal(nombreArchivo('csv', new Date(2026, 10, 21)), 'mis-lucas-gastos-2026-11-21.csv');
  assert.equal(nombreArchivo('json', new Date(2026, 10, 21)), 'mis-lucas-respaldo-2026-11-21.json');
});
