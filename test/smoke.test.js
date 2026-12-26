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
  '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8',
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
      const buf = fs.readFileSync(f);
      const txt = buf.toString('latin1');
      if (/ypf/i.test(txt)) bad.push(path.relative(SITE, f) + ': empleador');
      if (/fluj[o0]/i.test(txt)) bad.push(path.relative(SITE, f) + ': nombre viejo');
      if (/ypf|fluj/i.test(e.name)) bad.push(path.relative(SITE, f) + ': nombre de archivo');
    }
  };
  walk(SITE);
  assert.deepEqual(bad, []);
});

test('sin estilos ni scripts inline (compatible con CSP estricta)', () => {
  for (const f of ['index.html', '404.html']) {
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
    '50 videos 3D', 'Biblioteca técnica', 'Cursos', 'El recorrido completo del petróleo, de la roca al barco',
    'Suite de simuladores 3D', 'Analítica de datos', 'Plataformas regionales', 'Divulgación y educación']) {
    assert.ok(html.includes(s), 'falta: ' + s);
  }
  for (const id of ['inicio', 'ecosistema', 'simuladores', 'datos', 'plataformas', 'educacion', 'vision', 'contacto']) {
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
    hrefs.filter((h) => h.includes('vacamuertaen3d.com')).forEach((h) => externalLinks.add(h));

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
  assert.deepEqual(results.filter((r) => r.status !== 200), []);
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
  assert.equal(await page.$$eval('#bento .sim:not([hidden])', (els) => els.length), 4);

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
  for (const f of ['index.html', '404.html']) {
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
