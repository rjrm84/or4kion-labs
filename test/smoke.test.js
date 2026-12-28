// Smoke test de la web de producción de OR4KION Labs.
// Levanta un servidor estático sobre site/ y verifica: HTTP 200, cero errores de
// consola/página, sin desborde horizontal en 390x844, 420x900 y 1440x900,
// imágenes/SVG cargados, palabras prohibidas ausentes, links externos activos,
// canvas del hero (WebGL2, pausa, reduced motion, respaldo) e interacciones.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { traducir } from '../scripts/en.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.join(ROOT, 'site');
const PREVIEWS = path.join(ROOT, 'previews');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';

function loadChromium() {
  const candidates = [
    'playwright-core',
    '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core',
  ];
  for (const c of candidates) {
    try { return require(c).chromium; } catch (_) { /* siguiente */ }
  }
  throw new Error('No se encontró playwright-core');
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml', '.json': 'application/json',
};

let server, base, browser;
const externalLinks = new Set();

before(async () => {
  server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    let file = path.join(SITE, p);
    if (!file.startsWith(SITE)) { res.writeHead(403).end(); return; }
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      // Cloudflare Pages sirve 404.html para rutas inexistentes
      res.writeHead(404, { 'content-type': MIME['.html'] });
      res.end(fs.readFileSync(path.join(SITE, '404.html')));
      return;
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(fs.readFileSync(file));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = 'http://127.0.0.1:' + server.address().port;
  const chromium = loadChromium();
  browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  fs.mkdirSync(PREVIEWS, { recursive: true });
});

after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise((r) => server.close(r));
});

async function openPage(viewport, opts = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, reducedMotion: opts.reducedMotion || 'no-preference' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
  if (opts.disableWebGL2) {
    await page.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
        if (type === 'webgl2') return null;
        return orig.call(this, type, ...rest);
      };
    });
  }
  if (opts.disableCanvas) {
    await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = function () { return null; }; });
  }
  const resp = await page.goto(base + (opts.path || '/'), { waitUntil: 'networkidle' });
  return { ctx, page, errors, resp };
}

async function scrollThrough(page) {
  await page.evaluate(async () => {
    const step = Math.round(window.innerHeight * 0.6);
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo({ top: y, behavior: 'instant' });
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    await new Promise((r) => setTimeout(r, 300));
  });
  await page.waitForTimeout(900); // deja terminar las transiciones de entrada
}

async function checkImages(page) {
  return page.evaluate(async () => {
    const imgs = Array.from(document.images);
    // Las capturas usan loading=lazy: se fuerza la carga para poder verificarlas todas.
    imgs.forEach((i) => { i.loading = 'eager'; });
    await Promise.all(imgs.map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; }))));
    return imgs.map((i) => ({ src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0 }));
  });
}

const VIEWPORTS = [
  { w: 390, h: 844, shot: 'prod_mobile_390x844.png', full: 'prod_mobile_full_390.png' },
  { w: 420, h: 900, shot: 'prod_mobile_420x900.png', full: null },
  { w: 1440, h: 900, shot: 'prod_desktop_1440x900.png', full: 'prod_desktop_full_1440.png' },
];

test('archivos de producción presentes', () => {
  for (const f of ['index.html', 'css/tokens.css', 'css/styles.css', 'js/main.js', 'js/hero-canvas.js', 'favicon.svg', '_headers', 'robots.txt', '404.html',
    'assets/or4kion-logo.svg', 'assets/vm3d-icon.svg', 'assets/fonts/Geist.ttf', 'assets/fonts/GeistMono.ttf', 'assets/productos/petrok4-icon.svg']) {
    assert.ok(fs.existsSync(path.join(SITE, f)), 'falta site/' + f);
  }
});

test('cero menciones prohibidas en site/ (empleador, nombre viejo del simulador de oleoductos)', () => {
  const bad = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) { walk(f); continue; }
      const ext = path.extname(f).toLowerCase();
      let txt;
      if (ext === '.pdf') {
        // El binario comprimido puede traer secuencias casuales; se revisa el texto extraído.
        try {
          txt = require('node:child_process').execFileSync('pdftotext', ['-layout', f, '-'], { encoding: 'utf8' });
        } catch (err) {
          bad.push(path.relative(SITE, f) + ': no se pudo extraer el texto del PDF');
          txt = '';
        }
      // Un mp4 comprimido trae secuencias casuales de tres letras: sus textos en pantalla se revisan al hacer el video.
      } else if (['.png', '.jpg', '.jpeg', '.webp', '.ttf', '.woff', '.woff2', '.mp4'].includes(ext)) {
        txt = '';
      } else {
        txt = fs.readFileSync(f).toString('latin1');
      }
      if (/ypf/i.test(txt)) bad.push(path.relative(SITE, f) + ': empleador');
      if (/fluj[o0]/i.test(txt)) bad.push(path.relative(SITE, f) + ': nombre viejo');
      if (/ypf|fluj/i.test(e.name)) bad.push(path.relative(SITE, f) + ': nombre de archivo');
    }
  };
  walk(SITE);
  assert.deepEqual(bad, []);
});

test('sin estilos ni scripts inline (compatible con CSP estricta)', () => {
  for (const f of ['index.html', '404.html', 'media-kit/index.html']) {
    const html = fs.readFileSync(path.join(SITE, f), 'utf8');
    assert.equal((html.match(/\sstyle="/g) || []).length, 0, f + ' tiene style=""');
    assert.equal((html.match(/<style[\s>]/g) || []).length, 0, f + ' tiene <style>');
    const inlineScripts = (html.match(/<script(?![^>]*\ssrc=)(?![^>]*application\/ld\+json)[^>]*>/g) || []);
    assert.deepEqual(inlineScripts, [], f + ' tiene script inline');
    assert.equal((html.match(/\son[a-z]+="/g) || []).length, 0, f + ' tiene handlers inline');
  }
  const hdr = fs.readFileSync(path.join(SITE, '_headers'), 'utf8');
  assert.match(hdr, /Content-Security-Policy:/);
});

test('los 4 bloques del ecosistema están presentes', () => {
  const html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
  for (const s of ['PETROK4', 'OILK4', 'MAQUIN4', 'C4MPUS', 'Vaca Muerta en datos', 'Laburito', 'Vaqui', 'Vaca Muerta en 3D',
    '50 videos 3D', 'Biblioteca técnica', 'Cursos', 'Vaca Muerta explicada: del pozo al puerto',
    'Suite de simuladores 3D', 'Analítica de datos', 'Plataformas regionales', 'Divulgación y educación']) {
    assert.ok(html.includes(s), 'falta: ' + s);
  }
  for (const id of ['inicio', 'ecosistema', 'simuladores', 'datos', 'plataformas', 'educacion', 'faja', 'vision', 'contacto']) {
    assert.ok(html.includes('id="' + id + '"'), 'falta ancla #' + id);
  }
});

for (const vp of VIEWPORTS) {
  test('render ' + vp.w + 'x' + vp.h + ': 200, sin errores, sin desborde, imágenes OK', async () => {
    const { ctx, page, errors, resp } = await openPage({ width: vp.w, height: vp.h });
    assert.equal(resp.status(), 200);
    await page.waitForTimeout(600);

    const canvas = await page.evaluate(() => {
      const c = document.getElementById('heroCanvas');
      return c ? { backend: c.dataset.backend, state: c.dataset.state, dpr: c.dataset.dpr } : null;
    });
    assert.ok(canvas && canvas.backend, 'el canvas del hero no arrancó');
    console.log('  hero canvas ' + vp.w + 'x' + vp.h + ':', JSON.stringify(canvas));

    await page.screenshot({ path: path.join(PREVIEWS, vp.shot) });
    await scrollThrough(page);

    const overflow = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, bsw: document.body.scrollWidth }));
    assert.ok(overflow.sw <= overflow.iw, 'desborde horizontal: scrollWidth ' + overflow.sw + ' > innerWidth ' + overflow.iw);
    assert.ok(overflow.bsw <= overflow.iw, 'desborde en body: ' + overflow.bsw);
    console.log('  overflow ' + vp.w + 'x' + vp.h + ': scrollWidth=' + overflow.sw + ' innerWidth=' + overflow.iw);

    const hidden = await page.evaluate(() => Array.from(document.querySelectorAll('.reveal:not(.in)')).length);
    assert.equal(hidden, 0, 'quedaron elementos .reveal sin mostrar tras recorrer la página');

    const imgs = await checkImages(page);
    assert.ok(imgs.length >= 8, 'se esperaban imágenes');
    assert.deepEqual(imgs.filter((i) => !i.ok), [], 'imágenes sin cargar');

    const text = await page.evaluate(() => document.body.innerText);
    assert.doesNotMatch(text, /ypf/i);
    assert.doesNotMatch(text, /fluj[o0]/i);

    const hrefs = await page.$$eval('a[href^="http"]', (as) => as.map((a) => a.href));
    hrefs.filter((h) => /vacamuertaen3d\.com|fajadelorinocoen3d\./.test(h)).forEach((h) => externalLinks.add(h));

    if (vp.full) await page.screenshot({ path: path.join(PREVIEWS, vp.full), fullPage: true });

    assert.deepEqual(errors, []);
    await ctx.close();
  });
}

test('links externos a vacamuertaen3d.com responden sin 404', async () => {
  if (!externalLinks.size) {
    const html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
    for (const m of html.matchAll(/href="(https?:\/\/[^"]*vacamuertaen3d\.com[^"]*)"/g)) externalLinks.add(m[1]);
  }
  const results = [];
  for (const url of [...externalLinks].sort()) {
    let status = 0, finalUrl = url;
    try {
      const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'Mozilla/5.0 (or4kion-smoke-test)' } });
      status = r.status; finalUrl = r.url;
    } catch (e) { status = 'ERR ' + e.message; }
    results.push({ url, status, finalUrl });
    console.log('  ' + status + '  ' + url + (finalUrl !== url ? '  -> ' + finalUrl : ''));
  }
  assert.ok(results.length >= 12, 'pocos links externos: ' + results.length);
  const pendingLaunch = results.filter((r) => /\/destil4r\/?$/.test(r.url) && r.status === 404);
  for (const r of pendingLaunch) console.log('  aviso: ' + r.url + ' todavía responde 404 (lanzamiento anunciado para hoy)');
  assert.deepEqual(results.filter((r) => r.status !== 200 && !pendingLaunch.includes(r)), []);
});

test('interacciones: menú móvil, filtro de simuladores y tabs de datos', async () => {
  const { ctx, page, errors } = await openPage({ width: 390, height: 844 });
  const btn = page.locator('.menu-btn');
  await btn.click();
  assert.equal(await btn.getAttribute('aria-expanded'), 'true');
  assert.ok(await page.locator('#mnav').isVisible());
  await page.keyboard.press('Escape');
  assert.equal(await btn.getAttribute('aria-expanded'), 'false');
  await btn.click();
  await page.locator('#mnav a[href="#datos"]').click();
  assert.equal(await btn.getAttribute('aria-expanded'), 'false');

  await page.locator('.tab[data-filter="oilk4"]').click();
  const visible = await page.$$eval('#bento .sim:not([hidden])', (els) => els.map((e) => e.dataset.sim));
  assert.deepEqual(visible, ['oilk4']);
  assert.ok(await page.locator('#bento').evaluate((b) => b.classList.contains('single')));
  await page.locator('.tab[data-filter="all"]').click();
  assert.equal(await page.$$eval('#bento .sim:not([hidden])', (els) => els.length), 5);

  await page.locator('.dtab[data-view="fracturas"]').click();
  assert.match(await page.locator('#chartTitle').textContent(), /fractura/i);
  assert.equal(await page.$$eval('#chart rect', (els) => els.length), 12);
  await page.locator('.dtab[data-view="transporte"]').click();
  assert.match(await page.locator('#legend').textContent(), /Petróleo por ducto/);
  assert.equal(await page.locator('.dtab[data-view="transporte"]').getAttribute('aria-selected'), 'true');

  assert.deepEqual(errors, []);
  await ctx.close();
});

test('hero canvas: se pausa fuera de viewport y con reduced motion queda estático', async () => {
  const { ctx, page, errors } = await openPage({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  const f1 = await page.evaluate(() => document.getElementById('heroCanvas').dataset);
  await page.waitForTimeout(400);
  const f2 = await page.evaluate(() => ({ ...document.getElementById('heroCanvas').dataset }));
  assert.equal(f2.state, 'running');
  assert.ok(Number(f2.frames) > Number(f1.frames), 'el canvas no anima en viewport');
  assert.ok(Number(f2.dpr) <= 1.5, 'dpr en móvil > 1.5: ' + f2.dpr);

  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(500);
  const p1 = await page.evaluate(() => ({ ...document.getElementById('heroCanvas').dataset }));
  await page.waitForTimeout(400);
  const p2 = await page.evaluate(() => ({ ...document.getElementById('heroCanvas').dataset }));
  assert.equal(p2.state, 'paused');
  assert.equal(p2.frames, p1.frames, 'el canvas sigue dibujando fuera del viewport');
  assert.deepEqual(errors, []);
  await ctx.close();

  const rm = await openPage({ width: 1440, height: 900 }, { reducedMotion: 'reduce' });
  await rm.page.waitForTimeout(500);
  const r1 = await rm.page.evaluate(() => ({ ...document.getElementById('heroCanvas').dataset }));
  await rm.page.waitForTimeout(400);
  const r2 = await rm.page.evaluate(() => ({ ...document.getElementById('heroCanvas').dataset }));
  assert.equal(r2.state, 'static');
  assert.equal(r2.frames, r1.frames, 'reduced motion: el canvas sigue animando');
  assert.equal(await rm.page.evaluate(() => document.querySelectorAll('.reveal').length), 0);
  assert.deepEqual(rm.errors, []);
  await rm.ctx.close();
});

test('hero canvas: respaldo Canvas 2D sin WebGL2 y degradación limpia sin canvas', async () => {
  const fb = await openPage({ width: 420, height: 900 }, { disableWebGL2: true });
  await fb.page.waitForTimeout(400);
  assert.equal(await fb.page.evaluate(() => document.getElementById('heroCanvas')?.dataset.backend), 'canvas2d');
  assert.deepEqual(fb.errors, []);
  await fb.ctx.close();

  const none = await openPage({ width: 420, height: 900 }, { disableCanvas: true });
  await none.page.waitForTimeout(400);
  assert.equal(await none.page.evaluate(() => document.getElementById('heroCanvas')), null);
  assert.ok(await none.page.locator('h1').isVisible());
  assert.deepEqual(none.errors, []);
  await none.ctx.close();
});

test('404.html responde y recursos internos existen', async () => {
  const r = await fetch(base + '/no-existe/');
  assert.equal(r.status, 404);
  const html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8') + fs.readFileSync(path.join(SITE, '404.html'), 'utf8');
  const missing = [];
  for (const m of html.matchAll(/(?:href|src)="(\/?(?:css|js|assets|favicon)[^"#?]*)"/g)) {
    const rel = m[1].replace(/^\//, '');
    if (!fs.existsSync(path.join(SITE, rel))) missing.push(m[1]);
  }
  const css = fs.readFileSync(path.join(SITE, 'css/tokens.css'), 'utf8');
  for (const m of css.matchAll(/url\("([^"]+)"\)/g)) {
    if (!fs.existsSync(path.resolve(SITE, 'css', m[1]))) missing.push(m[1]);
  }
  assert.deepEqual(missing, []);
  // sin barra final: con rutas relativas, /no-existe/ resolvería css/ dentro de no-existe/
  const { ctx, page, errors } = await openPage({ width: 390, height: 844 }, { path: '/no-existe' });
  assert.ok(await page.locator('h1').isVisible());
  assert.deepEqual(errors.filter((e) => !/status of 404/.test(e)), []);
  await ctx.close();
});

test('rutas internas relativas (funcionan en rjrm84.github.io/or4kion-labs/ y en la raíz de un dominio propio)', async () => {
  const abs = [];
  for (const f of ['index.html', '404.html', 'media-kit/index.html']) {
    const html = fs.readFileSync(path.join(SITE, f), 'utf8');
    for (const m of html.matchAll(/(?:href|src|srcset|poster)="(\/(?!\/)[^"]*)"/g)) abs.push(f + ': ' + m[1]);
  }
  for (const f of ['css/tokens.css', 'css/styles.css']) {
    const css = fs.readFileSync(path.join(SITE, f), 'utf8');
    for (const m of css.matchAll(/url\(["']?(\/(?!\/)[^"')]*)/g)) abs.push(f + ': ' + m[1]);
  }
  for (const f of ['js/main.js', 'js/hero-canvas.js']) {
    const js = fs.readFileSync(path.join(SITE, f), 'utf8');
    for (const m of js.matchAll(/["'`](\/(?:css|js|assets|favicon)[^"'`]*)["'`]/g)) abs.push(f + ': ' + m[1]);
  }
  assert.deepEqual(abs, [], 'rutas absolutas desde la raíz');

  // Sirve site/ bajo un subdirectorio, como GitHub Pages de proyecto
  const sub = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (!p.startsWith('/or4kion-labs/')) { res.writeHead(404).end(); return; }
    p = p.slice('/or4kion-labs/'.length);
    if (p === '' || p.endsWith('/')) p += 'index.html';
    const file = path.join(SITE, p);
    if (!file.startsWith(SITE) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404, { 'content-type': MIME['.html'] });
      res.end(fs.readFileSync(path.join(SITE, '404.html')));
      return;
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(fs.readFileSync(file));
  });
  await new Promise((r) => sub.listen(0, '127.0.0.1', r));
  const subBase = 'http://127.0.0.1:' + sub.address().port + '/or4kion-labs/';
  try {
    for (const target of ['', 'no-existe']) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await ctx.newPage();
      const bad = [];
      page.on('response', (r) => { if (r.status() >= 400 && !(target && r.url() === subBase + target)) bad.push(r.status() + ' ' + r.url()); });
      page.on('pageerror', (e) => bad.push('pageerror: ' + e.message));
      await page.goto(subBase + target, { waitUntil: 'networkidle' });
      const imgs = await checkImages(page);
      assert.deepEqual(imgs.filter((i) => !i.ok), [], 'imágenes sin cargar bajo subdirectorio (' + (target || 'inicio') + ')');
      const sheets = await page.evaluate(() => Array.from(document.styleSheets).map((s) => s.href));
      assert.equal(sheets.length, 2, 'no cargaron las 2 hojas de estilo bajo subdirectorio');
      assert.deepEqual(bad, [], 'recursos con error bajo subdirectorio (' + (target || 'inicio') + ')');
      await ctx.close();
    }
  } finally {
    await new Promise((r) => sub.close(r));
  }
});

test('inventario en la home: vertical insignia, DESTIL4R, investigación, bio y cuentas', async () => {
  const html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
  for (const s of ['DESTIL4R', 'NUEVO', '¿Por qué Añelo sí?', 'Investigación &amp; Publicaciones',
    'Cursos / Escuela / Docente', 'Biblioteca técnica', '50 videos 3D', 'Vaca Muerta explicada: del pozo al puerto',
    'vertical insignia', 'INPI (Clase 42)', 'EX-2026-123542979- -APN-DNDA#MJ', 'ingeniero mecánico con 19 años en Oil &amp; Gas',
    'https://www.youtube.com/@VacaMuertaEn3D', 'https://www.linkedin.com/in/raul-rodriguez-a8b23021',
    'https://x.com/vacamuertaen3d', 'https://www.instagram.com/vacamuertaen3d/', 'https://www.instagram.com/rauljavierrm/',
    'https://github.com/rjrm84', 'media-kit/', 'simuladores 3D activos']) {
    assert.ok(html.includes(s), 'falta en home: ' + s);
  }
  assert.ok(!html.includes('20 años'), 'la bio todavía dice 20 años');
  assert.ok(html.includes('https://www.vacamuertaen3d.com/destil4r/'), 'falta el link de DESTIL4R');
  assert.ok(!html.includes('Próximamente · En desarrollo'), 'DESTIL4R sigue marcado como próximamente');
});

const MK_VIEWPORTS = [
  { w: 390, h: 844, shot: 'mediakit_mobile_390x844.png' },
  { w: 420, h: 900, shot: null },
  { w: 1440, h: 900, shot: 'mediakit_desktop_1440x900.png' },
];

for (const vp of MK_VIEWPORTS) {
  test('media kit ' + vp.w + 'x' + vp.h + ': 200, sin errores, sin desborde, imágenes OK', async () => {
    const { ctx, page, errors, resp } = await openPage({ width: vp.w, height: vp.h }, { path: '/media-kit/' });
    assert.equal(resp.status(), 200);
    await page.waitForTimeout(400);
    if (vp.shot) await page.screenshot({ path: path.join(PREVIEWS, vp.shot) });
    await scrollThrough(page);
    const overflow = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, bsw: document.body.scrollWidth }));
    assert.ok(overflow.sw <= overflow.iw, 'desborde horizontal media kit: ' + overflow.sw + ' > ' + overflow.iw);
    assert.ok(overflow.bsw <= overflow.iw, 'desborde en body media kit: ' + overflow.bsw);
    const hidden = await page.evaluate(() => Array.from(document.querySelectorAll('.reveal:not(.in)')).length);
    assert.equal(hidden, 0, 'quedaron elementos .reveal sin mostrar en media kit');
    const imgs = await checkImages(page);
    assert.ok(imgs.length >= 2, 'se esperaban imágenes en media kit');
    assert.deepEqual(imgs.filter((i) => !i.ok), [], 'imágenes sin cargar en media kit');
    const text = await page.evaluate(() => document.body.innerText);
    assert.doesNotMatch(text, /ypf/i);
    assert.doesNotMatch(text, /fluj[o0]/i);
    assert.doesNotMatch(text, /undefined/);
    assert.match(text, /21,2 mil/);
    assert.match(text, /795 mil/);
    assert.match(text, /Métricas verificadas al 26\/12\/2026/);
    assert.match(text, /DESTIL4R/);
    const sheets = await page.evaluate(() => Array.from(document.styleSheets).map((s) => s.href));
    assert.equal(sheets.length, 2, 'no cargaron las 2 hojas de estilo en media kit');
    assert.deepEqual(errors, []);
    await ctx.close();
  });
}

test('media kit sin JavaScript muestra el texto por defecto, sin undefined', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
  const page = await ctx.newPage();
  const resp = await page.goto(base + '/media-kit/', { waitUntil: 'load' });
  assert.equal(resp.status(), 200);
  const text = await page.evaluate(() => document.body.innerText);
  assert.match(text, /21,2 mil/);
  assert.match(text, /795 mil/);
  assert.doesNotMatch(text, /Pendiente de métricas verificadas/);
  assert.doesNotMatch(text, /undefined/);
  await ctx.close();
});

test('mediakit.json tiene las métricas reales al 26/12/2026', () => {
  const raw = fs.readFileSync(path.join(SITE, 'data/mediakit.json'), 'utf8');
  const data = JSON.parse(raw);
  const ids = data.canales.map((c) => c.id).sort();
  assert.deepEqual(ids, ['instagram', 'tiktok', 'whatsapp', 'youtube']);
  const ig = data.canales.find((c) => c.id === 'instagram');
  assert.equal(ig.seguidores, '21,2 mil');
  assert.equal(data.instagram30d.seguidores, '21,2 mil');
  assert.equal(data.instagram30d.visualizaciones, '795 mil');
  assert.equal(data.instagram30d.cuentasAlcanzadas, '261 mil');
  assert.equal(data.instagram30d.interacciones, '48,3 mil');
  assert.equal(data.instagram30d.guardadosYCompartidos, '19,2 mil');
  assert.equal(data.instagram30d.visitasAlPerfil, '9 mil');
  assert.equal(data.instagram30d.toquesAlLink, '3,3 mil');
  assert.equal(data.instagram30d.crecimiento, 'x2,2');
  assert.equal(data.instagram30d.seguidoresNuevosNetos, '+11,5 mil');
  assert.equal(data.redes.tiktok.seguidores, '2,8 mil');
  assert.equal(data.redes.youtube.vistasTotales, '74 mil');
  assert.equal(data.plataforma.maquin4, '169 equipos en 3D');
  assert.equal(data.plataforma.laburito, '207 empresas y 404 búsquedas abiertas');
  assert.equal(data.plataforma.vaqui, '451 empresas y proveedores');
  assert.equal(data.plataforma.libro, 'Vaca Muerta explicada: del pozo al puerto');
  assert.equal(data.contacto.email, 'contacto@or4kionlabs.org');
  for (const n of ['21,2 mil', '795 mil', '169', '207', '451']) assert.ok(raw.includes(n), 'falta en json: ' + n);
  const yt = data.canales.find((c) => c.id === 'youtube');
  assert.equal(yt.url, 'https://www.youtube.com/@VacaMuertaEn3D');
});

test('los PDFs oficiales no se publican: se solicitan por mail', () => {
  for (const f of ['docs/Media_Kit_VacaMuertaEn3D_2026-12-26.pdf', 'docs/Presentacion_VacaMuertaEn3D_2026-12-26.pdf']) {
    assert.ok(!fs.existsSync(path.join(SITE, f)), 'no debe publicarse site/' + f);
  }
  const html = fs.readFileSync(path.join(SITE, 'media-kit/index.html'), 'utf8');
  assert.ok(!/\.pdf["']/i.test(html), 'media-kit no debe enlazar PDFs');
  assert.ok(!html.includes('../docs/'), 'media-kit no debe enlazar site/docs/');
  assert.ok(html.includes('mailto:contacto@or4kionlabs.org?subject=Solicitud%20Media%20Kit%20OR4KION%20Labs'));
  assert.ok(html.includes('mailto:contacto@or4kionlabs.org?subject=Solicitud%20Presentacion%20OR4KION%20Labs'));
  assert.ok(html.includes('Solicitar Media Kit PDF por mail'));
  assert.ok(html.includes('Solicitar Presentación PDF por mail'));
});

test('privacidad: ningún archivo de site/ expone el teléfono personal ni el enlace directo de mensajería', () => {
  const bad = [];
  // Los patrones se arman desde códigos de carácter para que el propio test no contenga el número.
  const cc = (...codes) => String.fromCharCode(...codes);
  const bs = cc(92);
  const patterns = [
    new RegExp(cc(54, 49, 49) + '-' + cc(50, 50, 55, 49)),
    new RegExp(cc(54, 49, 49) + cc(50, 50, 55, 49)),
    new RegExp(cc(53, 52, 57, 50) + cc(57, 57, 54, 49) + cc(49, 50, 50, 55) + cc(49)),
    new RegExp(cc(119, 97) + bs + '.me' + '/', 'i'),
    new RegExp(bs + '+54' + bs + 's*9' + bs + 's*' + cc(50, 57) + '9'),
  ];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) { walk(f); continue; }
      const ext = path.extname(f).toLowerCase();
      let txt;
      if (ext === '.pdf') {
        txt = require('node:child_process').execFileSync('pdftotext', ['-layout', f, '-'], { encoding: 'utf8' });
      } else if (['.png', '.jpg', '.jpeg', '.webp', '.ttf', '.woff', '.woff2'].includes(ext)) {
        continue;
      } else {
        txt = fs.readFileSync(f).toString('latin1');
      }
      for (const re of patterns) if (re.test(txt)) bad.push(path.relative(SITE, f) + ': ' + re);
    }
  };
  walk(SITE);
  assert.deepEqual(bad, []);
});

test('el placeholder de correo ya no está en site/', () => {
  const bad = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) { walk(f); continue; }
      if (/\.(png|jpg|jpeg|webp|pdf|ttf)$/i.test(e.name)) continue;
      const txt = fs.readFileSync(f, 'utf8');
      if (txt.includes('contacto@or4kionlabs.com')) bad.push(path.relative(SITE, f));
    }
  };
  walk(SITE);
  assert.deepEqual(bad, []);
  const home = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
  const mk = fs.readFileSync(path.join(SITE, 'media-kit/index.html'), 'utf8');
  assert.ok(home.includes('mailto:contacto@or4kionlabs.org'));
  assert.ok(mk.includes('mailto:contacto@or4kionlabs.org'));
  assert.ok(home.includes('https://www.instagram.com/vacamuertaen3d/'));
  assert.ok(mk.includes('https://www.instagram.com/vacamuertaen3d/'));
  assert.ok(home.includes('>169<'));
  assert.ok(home.includes('>207<'));
  assert.ok(home.includes('>451<'));
  assert.ok(home.includes('Libre hasta el 8 de enero de 2027'));
  assert.ok(!home.includes('156 equipos'));
  assert.ok(!home.includes('<i>+</i>130'));
});

test('media kit bajo subdirectorio /or4kion-labs/media-kit/ carga recursos relativos', async () => {
  const sub = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (!p.startsWith('/or4kion-labs/')) { res.writeHead(404).end(); return; }
    p = p.slice('/or4kion-labs/'.length);
    if (p === '' || p.endsWith('/')) p += 'index.html';
    const file = path.join(SITE, p);
    if (!file.startsWith(SITE) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404).end('no');
      return;
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(fs.readFileSync(file));
  });
  await new Promise((r) => sub.listen(0, '127.0.0.1', r));
  const subBase = 'http://127.0.0.1:' + sub.address().port + '/or4kion-labs/';
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    const bad = [];
    page.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
    page.on('pageerror', (e) => bad.push('pageerror: ' + e.message));
    const resp = await page.goto(subBase + 'media-kit/', { waitUntil: 'networkidle' });
    assert.equal(resp.status(), 200);
    const imgs = await checkImages(page);
    assert.deepEqual(imgs.filter((i) => !i.ok), [], 'imágenes sin cargar en /or4kion-labs/media-kit/');
    const sheets = await page.evaluate(() => Array.from(document.styleSheets).map((s) => s.href));
    assert.equal(sheets.length, 2);
    assert.ok(sheets.every((h) => h.includes('/or4kion-labs/css/')), 'las hojas no resolvieron bajo el subdirectorio: ' + sheets.join(', '));
    const html = fs.readFileSync(path.join(SITE, 'media-kit/index.html'), 'utf8');
    const abs = [];
    for (const m of html.matchAll(/(?:href|src|srcset)="(\/(?!\/)[^"]*)"/g)) abs.push(m[1]);
    assert.deepEqual(abs, [], 'rutas absolutas en media kit');
    assert.deepEqual(bad, []);
    await ctx.close();
  } finally {
    await new Promise((r) => sub.close(r));
  }
});

test('captura de la sección simuladores con DESTIL4R', async () => {
  const { ctx, page, errors } = await openPage({ width: 1440, height: 900 });
  await scrollThrough(page);
  const card = page.locator('.sim[data-sim="destil4r"]');
  await card.scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    const el = document.querySelector('.sim[data-sim="destil4r"]');
    const top = el.getBoundingClientRect().top + window.scrollY - 96;
    window.scrollTo({ top, behavior: 'instant' });
  });
  await page.waitForTimeout(400);
  assert.ok(await card.isVisible());
  assert.match(await card.innerText(), /NUEVO/);
  const box = await card.boundingBox();
  assert.ok(box && box.y >= 68, 'DESTIL4R queda tapado por el header: y=' + (box && box.y));
  await page.screenshot({ path: path.join(PREVIEWS, 'destil4r_desktop_1440x900.png') });
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('home comercial: prueba gratis, precios, capturas reales y sin filas vacías en el media kit', () => {
  const html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
  for (const k of ['petrok4', 'oilk4', 'maquin4', 'c4mpus', 'destil4r']) {
    assert.ok(html.includes('assets/capturas/' + k + '.webp'), 'falta la captura de ' + k);
    assert.ok(new RegExp('class="node [^"]*" data-accent="' + k + '"').test(html), 'falta ' + k + ' en el mapa del hero');
  }
  assert.ok(html.includes('https://vacamuertaen3d.com/demo/?o=or4kion'));
  assert.ok(html.includes('https://vacamuertaen3d.com/institucional/'));
  assert.ok(html.includes('id="empresas"'));
  const mk = fs.readFileSync(path.join(SITE, 'media-kit/index.html'), 'utf8');
  assert.ok(!mk.includes('A actualizar'), 'quedaron filas sin datos');
});

test('los textos de acceso libre cambian solos al vencer', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date('2027-01-10T12:00:00-03:00'));
  await page.goto(base + '/', { waitUntil: 'load' });
  assert.doesNotMatch(await page.evaluate(() => document.body.innerText), /libre hasta el/i);
  await ctx.close();
});

test('servicios a medida: cinco servicios, cada uno con su pedido de cotización por mail', () => {
  const html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
  const sec = html.slice(html.indexOf('id="servicios"'), html.indexOf('id="datos"'));
  assert.equal((sec.match(/class="serv-item"/g) || []).length, 5);
  const links = [...sec.matchAll(/href="(mailto:contacto@or4kionlabs\.org\?subject=[^"]*&amp;body=[^"]*)"/g)];
  assert.equal(links.length, 5);
  for (const [, l] of links) assert.match(decodeURIComponent(l), /Hola, quiero cotizar: /);
  const nums = [...html.matchAll(/class="kicker"><span class="num">(\d\d)/g)].map((m) => Number(m[1]));
  assert.deepEqual(nums, nums.map((_, i) => i + 1), 'numeración de secciones');
});

test('versión en inglés: al día con la home, sin textos en castellano ni enlaces rotos', async () => {
  const es = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
  const en = fs.readFileSync(path.join(SITE, 'en/index.html'), 'utf8');
  const r = traducir(es);
  assert.deepEqual(r.faltan, [], 'agregar a scripts/en.json');
  assert.equal(en, r.html, 'correr: node scripts/en.mjs');
  assert.match(en, /<html lang="en">/);
  assert.match(en, /rel="canonical" href="https:\/\/or4kionlabs\.org\/en\/"/);
  assert.match(es, /hreflang="en" href="https:\/\/or4kionlabs\.org\/en\/"/);
  assert.doesNotMatch(en.replace(/«[^»]*»|“[^”]*”/g, ''), /[¿¡]/);
  // Los precios son los mismos en los dos idiomas.
  const precios = (h) => [...h.matchAll(/<td>(\d+)<\/td>/g)].map((m) => m[1]);
  assert.deepEqual(precios(en), precios(es));
  for (const vp of [{ width: 390, height: 844 }, { width: 920, height: 800 }, { width: 1440, height: 900 }]) {
    const { ctx, page, errors, resp } = await openPage(vp, { path: '/en/' });
    assert.equal(resp.status(), 200);
    await scrollThrough(page);
    const o = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    assert.ok(o[0] <= o[1], 'desborde en ' + vp.width);
    assert.deepEqual((await checkImages(page)).filter((i) => !i.ok), []);
    assert.equal(await page.locator('#chartTitle').textContent(), 'Monthly production · illustrative shape');
    (await page.$$eval('a[href^="http"]', (as) => as.map((a) => a.href))).filter((h) => /vacamuertaen3d\.com|fajadelorinocoen3d\./.test(h)).forEach((h) => externalLinks.add(h));
    assert.deepEqual(errors, []);
    await ctx.close();
  }
});

test('los css y js llevan la versión de su contenido (si falla: node scripts/version.mjs)', async () => {
  const { versionar, PAGINAS } = await import('../scripts/version.mjs');
  for (const p of PAGINAS) {
    const html = fs.readFileSync(path.join(SITE, p), 'utf8');
    assert.match(html, /css\/styles\.css\?v=\w{8}"/, p);
    assert.equal(html, versionar(html), p);
  }
});
