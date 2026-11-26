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

test('los campos invisibles sobre un chip no tapan la pantalla (bug del iPhone)', () => {
  // Un input/select con position:absolute + inset:0 necesita un padre con position:relative.
  // Si no, cubre toda la pantalla y ningún botón responde.
  const css = readFileSync(join(raiz, 'css/app.css'), 'utf8');
  const capas = [...css.matchAll(/([^{}]+)\{[^}]*position:\s*absolute;[^}]*inset:\s*0[^}]*\}/g)]
    .flatMap((m) => m[1].split(',').map((s) => s.trim()))
    .filter((s) => /\b(input|select)\b/.test(s));
  assert.ok(capas.length > 0);
  for (const selector of capas) {
    const padre = selector.split(/\s+/)[0]; // ".chip-fecha input" → ".chip-fecha"
    const regla = new RegExp(`(^|[,}\\s])${padre.replace('.', '\\.')}\\s*[,{][^}]*`, 'g');
    const conRelative = [...css.matchAll(regla)].some((m) => /position:\s*relative/.test(css.slice(m.index, css.indexOf('}', m.index))));
    assert.ok(conRelative, `${padre} necesita position: relative (si no, "${selector}" tapa toda la pantalla)`);
  }
});

test('el service worker solo borra cachés de Mis Lucas (el dominio se comparte con otras apps)', () => {
  assert.match(sw, /filter\(\(k\) => k\.startsWith\(PREFIJO\) && k !== VERSION\)/);
  assert.match(sw, /const PREFIJO = 'mis-lucas-'/);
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
