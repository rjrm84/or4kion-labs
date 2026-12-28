// OR4KION Labs — interacciones de producción
// Navegación móvil, filtros de simuladores, vistas del panel de datos,
// animaciones de entrada livianas y resaltado de la sección activa.

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- Textos en inglés (página /en/) ---------- */
const EN = {
  'Cerrar': 'Close', 'Cerrar menú': 'Close menu', 'Abrir menú': 'Open menu',
  'Producción mensual · forma ilustrativa': 'Monthly production · illustrative shape', 'Actividad de fractura · forma ilustrativa': 'Frac activity · illustrative shape',
  'Transporte por ductos · forma ilustrativa': 'Pipeline transport · illustrative shape', 'Exportaciones · forma ilustrativa': 'Exports · illustrative shape',
  'Petróleo': 'Oil', 'Gas': 'Gas', 'Pozos': 'Wells', 'Serie mensual': 'Monthly series', 'Lectura por pozo': 'By well', 'Etapas': 'Stages', 'Por período': 'By period',
  'Completación': 'Completion', 'Actividad': 'Activity', 'Terminados': 'Completed', 'Etapas de fractura': 'Frac stages', 'Oleoductos': 'Oil pipelines', 'Gasoductos': 'Gas pipelines',
  'Capacidad y caudal': 'Capacity and flow', 'Destinos': 'Destinations', 'Terminales': 'Terminals', 'Petróleo por ducto': 'Oil by pipeline', 'Gas por ducto': 'Gas by pipeline',
  'Crudo': 'Crude oil', 'Salida al exterior': 'Shipped abroad', 'Mercados': 'Markets', 'Exportaciones': 'Exports', 'Datos ilustrativos': 'Illustrative data',
  'Ene': 'Jan', 'Abr': 'Apr', 'Jul': 'Jul', 'Oct': 'Oct',
};
const tr = (s) => (document.documentElement.lang === 'en' && EN[s]) || s;

/* ---------- Menú móvil ---------- */
function initMenu() {
  const btn = document.querySelector('.menu-btn');
  const mnav = document.getElementById('mnav');
  if (!btn || !mnav) return;

  const setOpen = (open) => {
    mnav.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.setAttribute('aria-label', tr(open ? 'Cerrar menú' : 'Abrir menú'));
    document.body.classList.toggle('menu-open', open);
  };

  btn.addEventListener('click', () => setOpen(!mnav.classList.contains('open')));
  mnav.addEventListener('click', (e) => {
    if (e.target.closest('a')) setOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mnav.classList.contains('open')) {
      setOpen(false);
      btn.focus();
    }
  });
  const desktop = window.matchMedia('(min-width: 900px)');
  desktop.addEventListener('change', (e) => { if (e.matches) setOpen(false); });
}

/* ---------- Tabs accesibles (flechas, Home, End) ---------- */
function bindTabKeys(tabs, activate) {
  tabs.forEach((tab, i) => {
    tab.addEventListener('keydown', (e) => {
      let next = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % tabs.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = tabs.length - 1;
      if (next === null) return;
      e.preventDefault();
      tabs[next].focus();
      activate(tabs[next]);
    });
  });
}

function syncTabIndex(tabs) {
  tabs.forEach((t) => { t.tabIndex = t.getAttribute('aria-selected') === 'true' ? 0 : -1; });
}

/* ---------- Filtro de simuladores ---------- */
function initSimFilter() {
  const bento = document.getElementById('bento');
  const tabs = Array.from(document.querySelectorAll('.tab'));
  if (!bento || !tabs.length) return;
  bento.setAttribute('aria-live', 'polite');

  const activate = (tab) => {
    tabs.forEach((t) => t.setAttribute('aria-selected', t === tab ? 'true' : 'false'));
    syncTabIndex(tabs);
    const f = tab.dataset.filter;
    bento.classList.toggle('single', f !== 'all');
    bento.querySelectorAll('.sim').forEach((card) => {
      card.hidden = !(f === 'all' || card.dataset.sim === f);
    });
  };
  tabs.forEach((tab) => tab.addEventListener('click', () => activate(tab)));
  bindTabKeys(tabs, activate);
  syncTabIndex(tabs);
}

/* ---------- Panel de datos (vistas ilustrativas, sin valores numéricos) ---------- */
const SVG_NS = 'http://www.w3.org/2000/svg';
const VIEWS = {
  produccion: {
    title: 'Producción mensual · forma ilustrativa',
    kpis: [['Petróleo', 'Serie mensual'], ['Gas', 'Serie mensual'], ['Pozos', 'Lectura por pozo']],
    series: [
      { name: 'Petróleo', c: '#22D3EE', pts: [150, 146, 140, 142, 132, 128, 130, 120, 116, 110, 104, 98] },
      { name: 'Gas', c: '#F5B700', pts: [170, 166, 168, 160, 156, 158, 150, 146, 140, 138, 132, 128] },
    ],
    bars: false,
  },
  fracturas: {
    title: 'Actividad de fractura · forma ilustrativa',
    kpis: [['Etapas', 'Por período'], ['Completación', 'Actividad'], ['Pozos', 'Terminados']],
    series: [{ name: 'Etapas de fractura', c: '#22D3EE', pts: [120, 100, 130, 90, 110, 80, 95, 70, 85, 60, 75, 55] }],
    bars: true,
  },
  transporte: {
    title: 'Transporte por ductos · forma ilustrativa',
    kpis: [['Oleoductos', 'Capacidad y caudal'], ['Gasoductos', 'Capacidad y caudal'], ['Destinos', 'Terminales']],
    series: [
      { name: 'Petróleo por ducto', c: '#2E9BF0', pts: [160, 158, 150, 152, 144, 140, 136, 130, 128, 120, 116, 110] },
      { name: 'Gas por ducto', c: '#10B981', pts: [140, 136, 138, 130, 132, 124, 120, 122, 114, 110, 106, 100] },
    ],
    bars: false,
  },
  exportaciones: {
    title: 'Exportaciones · forma ilustrativa',
    kpis: [['Crudo', 'Salida al exterior'], ['Gas', 'Salida al exterior'], ['Destinos', 'Mercados']],
    series: [{ name: 'Exportaciones', c: '#F5B700', pts: [180, 170, 172, 160, 150, 146, 138, 130, 122, 112, 100, 90] }],
    bars: true,
  },
};

function el(name, attrs = {}) {
  const node = document.createElementNS(SVG_NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

function linePath(pts) {
  const step = 460 / (pts.length - 1);
  return pts.map((y, i) => (i ? 'L' : 'M') + (30 + i * step).toFixed(1) + ' ' + y).join(' ');
}

function initDataPanel() {
  const kpis = document.getElementById('kpis');
  const chart = document.getElementById('chart');
  const legend = document.getElementById('legend');
  const title = document.getElementById('chartTitle');
  const tabs = Array.from(document.querySelectorAll('.dtab'));
  if (!kpis || !chart || !legend || !title || !tabs.length) return;

  const render = (key) => {
    const v = VIEWS[key] || VIEWS.produccion;
    title.textContent = tr(v.title);

    kpis.replaceChildren(...v.kpis.map(([small, b]) => {
      const box = document.createElement('div');
      box.className = 'kpi';
      const s = document.createElement('small'); s.textContent = tr(small);
      const bb = document.createElement('b'); bb.textContent = tr(b);
      box.append(s, bb);
      return box;
    }));

    const nodes = [];
    [50, 95, 140, 185].forEach((y) => nodes.push(el('line', { x1: 30, x2: 490, y1: y, y2: y, stroke: 'rgba(255,255,255,.06)' })));
    if (v.bars) {
      const s = v.series[0];
      const step = 460 / (s.pts.length - 1);
      s.pts.forEach((y, i) => {
        const x = 30 + i * step - 12;
        nodes.push(el('rect', { x: x.toFixed(1), y, width: 24, height: 200 - y, rx: 4, fill: s.c, 'fill-opacity': '.55' }));
      });
    } else {
      v.series.forEach((s) => {
        const d = linePath(s.pts);
        nodes.push(el('path', { d: d + ' L490 200 L30 200 Z', fill: s.c, 'fill-opacity': '.07' }));
        nodes.push(el('path', { d, fill: 'none', stroke: s.c, 'stroke-width': 2.2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
      });
    }
    ['Ene', 'Abr', 'Jul', 'Oct'].forEach((m, i) => {
      const t = el('text', { x: 30 + i * 153, y: 222, fill: '#8C9AB2', 'font-size': 11, 'font-family': 'Geist Mono, monospace' });
      t.textContent = tr(m);
      nodes.push(t);
    });
    chart.replaceChildren(...nodes);

    const items = v.series.map((s) => {
      const span = document.createElement('span');
      const i = document.createElement('i');
      i.style.setProperty('--c', s.c); // CSSOM: permitido por CSP sin 'unsafe-inline'
      span.append(i, document.createTextNode(tr(s.name)));
      return span;
    });
    const note = document.createElement('span');
    note.className = 'note';
    note.textContent = tr('Datos ilustrativos');
    legend.replaceChildren(...items, note);
  };

  const activate = (tab) => {
    tabs.forEach((t) => t.setAttribute('aria-selected', t === tab ? 'true' : 'false'));
    syncTabIndex(tabs);
    render(tab.dataset.view);
  };
  tabs.forEach((tab) => tab.addEventListener('click', () => activate(tab)));
  bindTabKeys(tabs, activate);
  syncTabIndex(tabs);
  render('produccion');
}

/* ---------- Animaciones de entrada ---------- */
function initReveal() {
  if (reduceMotion.matches || !('IntersectionObserver' in window)) return;
  const targets = Array.from(document.querySelectorAll(
    '.metrics .metric, .sec .kicker, .sec h2, .sec .sec-lead, .pillar, .sim, .feat-list li, .dash, .plat, .edu-main, .edu-item, .book, .f-card, .vision, .contact-box, .flagship, .research, .mk-teaser, .emp-shot, .plan, .steps li, .faq, .format, .kit-card, .aud div'
  ));
  if (!targets.length) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('in');
      io.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  targets.forEach((t) => {
    // Lo que ya está en pantalla al cargar no se oculta (evita parpadeo).
    if (t.getBoundingClientRect().top < window.innerHeight * 0.92) return;
    const siblings = Array.from(t.parentElement ? t.parentElement.children : []);
    const idx = Math.max(0, siblings.indexOf(t));
    t.style.setProperty('--reveal-delay', Math.min(idx, 4) * 70 + 'ms');
    t.classList.add('reveal');
    io.observe(t);
  });
  // Si el usuario activa reduced motion en vivo, mostrar todo.
  reduceMotion.addEventListener('change', (e) => {
    if (e.matches) document.querySelectorAll('.reveal').forEach((n) => n.classList.add('in'));
  });
}

/* ---------- Sección activa en la navegación ---------- */
function initActiveNav() {
  if (!('IntersectionObserver' in window)) return;
  const links = Array.from(document.querySelectorAll('.nav a[href^="#"]'));
  const map = new Map();
  links.forEach((a) => {
    const sec = document.getElementById(a.getAttribute('href').slice(1));
    if (sec) map.set(sec, a);
  });
  if (!map.size) return;
  const visible = new Set();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) visible.add(e.target); else visible.delete(e.target); });
    let current = null;
    map.forEach((_, sec) => { if (visible.has(sec) && (!current || sec.offsetTop < current.offsetTop)) current = sec; });
    links.forEach((a) => a.removeAttribute('aria-current'));
    if (current) map.get(current).setAttribute('aria-current', 'true');
  }, { rootMargin: '-30% 0px -55% 0px' });
  map.forEach((_, sec) => io.observe(sec));
}


/* ---------- Media Kit: métricas desde data/mediakit.json (sin inventar cifras) ---------- */
function safeText(value, fallback) {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function initMediaKit() {
  const rows = document.getElementById('mkRows');
  if (!rows) return;
  const url = new URL('../data/mediakit.json', window.location.href);
  fetch(url, { headers: { accept: 'application/json' } })
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (!data || !Array.isArray(data.canales)) return;
      const estado = document.getElementById('mkEstado');
      if (estado) estado.textContent = safeText(data.estado, 'Pendiente de métricas verificadas');
      const byId = new Map(data.canales.map((c) => [c && c.id, c]));
      document.querySelectorAll('[data-channel]').forEach((node) => {
        const c = byId.get(node.getAttribute('data-channel'));
        if (!c) return;
        node.querySelectorAll('[data-field]').forEach((cell) => {
          const field = cell.getAttribute('data-field');
          const fallback = field === 'estado' ? 'Pendiente de métricas verificadas' : 'A actualizar';
          cell.textContent = safeText(c[field], fallback);
        });
      });
    })
    .catch(() => { /* se mantiene el texto HTML por defecto */ });
}

/* ---------- Textos con vencimiento (acceso libre de C4MPUS y DESTIL4R) ---------- */
function initVencimientos() {
  document.querySelectorAll('[data-hasta]').forEach((node) => {
    // El día indicado va incluido, en hora argentina.
    if (Date.now() > Date.parse(node.dataset.hasta + 'T23:59:59-03:00')) node.textContent = node.dataset.despues;
  });
}

/* ---------- Video de portada: se baja recién al tocar ---------- */
function initVideo() {
  const link = document.querySelector('.eco-play');
  if (!link || !window.HTMLDialogElement) return; // sin dialog, el link abre el video solo
  link.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    const d = document.createElement('dialog');
    d.className = 'vdlg';
    d.setAttribute('aria-label', link.textContent.trim());
    const x = document.createElement('button');
    x.type = 'button';
    x.textContent = tr('Cerrar');
    const v = document.createElement('video');
    Object.assign(v, { src: link.href, controls: true, autoplay: true, playsInline: true });
    x.addEventListener('click', () => d.close());
    d.addEventListener('click', (ev) => { if (ev.target === d) d.close(); });
    d.addEventListener('close', () => { v.pause(); d.remove(); link.focus(); });
    d.append(x, v);
    document.body.append(d);
    d.showModal();
  });
}

function init() {
  initVencimientos();
  initMenu();
  initSimFilter();
  initDataPanel();
  initReveal();
  initActiveNav();
  initMediaKit();
  initVideo();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
