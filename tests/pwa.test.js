import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const raiz = join(import.meta.dirname, '..');
const sw = readFileSync(join(raiz, 'sw.js'), 'utf8');
const lista = [...sw.matchAll(/'([^']+\.(?:js|css|html|png|webmanifest))'/g)].map((m) => m[1]).filter((f) => f !== 'sw.js');

function archivos(dir) {
  return readdirSync(join(raiz, dir)).flatMap((n) => {
    const p = join(raiz, dir, n);
    return statSync(p).isDirectory() ? archivos(relative(raiz, p)) : [relative(raiz, p).split(sep).join('/')];
  });
}

test('el modo sin internet guarda todos los archivos de la app', () => {
  for (const f of lista) assert.ok(existsSync(join(raiz, f)), `sw.js menciona ${f}, pero no existe`);
  for (const f of [...archivos('js'), ...archivos('css'), ...archivos('icons')]) {
    assert.ok(lista.includes(f), `Falta ${f} en la lista de sw.js`);
  }
});

test('manifest válido para instalar en el iPhone', () => {
  const m = JSON.parse(readFileSync(join(raiz, 'manifest.webmanifest'), 'utf8'));
  assert.equal(m.display, 'standalone');
  assert.ok(m.icons.some((i) => i.sizes === '512x512'));
  for (const i of m.icons) assert.ok(existsSync(join(raiz, i.src)), i.src);
});

test('privacidad: el código no llama a servidores externos', () => {
  for (const f of [...archivos('js'), 'index.html', 'sw.js']) {
    const t = readFileSync(join(raiz, f), 'utf8');
    const urls = [...t.matchAll(/https?:\/\/[^\s'"`<)]+/g)].map((m) => m[0])
      .filter((u) => !u.startsWith('https://TU-USUARIO.github.io') && !u.startsWith('http://localhost'));
    assert.deepEqual(urls, [], `${f} menciona ${urls.join(', ')}`);
  }
});
