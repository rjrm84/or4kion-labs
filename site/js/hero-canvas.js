// OR4KION Labs — acento espacial del hero
// Constelación geométrica 3D (nube de nodos + tres órbitas inclinadas con satélites)
// en la paleta cósmica: plasma cian #22D3EE, índigo orbital #7C3AED/#A855F7 y
// algún destello de ignición #FF5E1A. WebGL2 con respaldo en Canvas 2D y, si no hay
// canvas, queda el fondo CSS del prototipo.
//
// Cuidado de rendimiento y accesibilidad:
// - devicePixelRatio capeado a 1.5 en móvil/pantallas chicas y a 2 en desktop.
// - Se pausa cuando el hero sale del viewport o la pestaña está oculta.
// - prefers-reduced-motion: dibuja un solo cuadro estático.
// - Opacidad baja y desvanecido hacia la zona del texto para no afectar la legibilidad.

const canvas = document.getElementById('heroCanvas');
const hero = document.getElementById('inicio');

if (canvas && hero) {
  try { init(canvas, hero); } catch (err) { canvas.remove(); }
}

function init(canvas, hero) {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const smallScreen = window.matchMedia('(max-width: 899px), (pointer: coarse)');

  // ---------- Escena (compartida por WebGL2 y Canvas 2D) ----------
  const rand = mulberry32(4044);
  const mobile = smallScreen.matches;
  const STAR_N = mobile ? 90 : 170;
  const NODE_N = mobile ? 34 : 58;

  // Estrellas lejanas: [x, y] en 0..1, tamaño, brillo, fase
  const stars = [];
  for (let i = 0; i < STAR_N; i++) {
    stars.push({ x: rand(), y: rand(), s: 0.8 + rand() * 1.5, a: 0.25 + rand() * 0.55, p: rand() * Math.PI * 2, c: rand() < 0.18 ? 1 : 0 });
  }

  // Nodos de la constelación en una esfera achatada
  const nodes = [];
  for (let i = 0; i < NODE_N; i++) {
    const u = rand() * 2 - 1;
    const th = rand() * Math.PI * 2;
    const r = 0.55 + rand() * 0.45;
    const s = Math.sqrt(1 - u * u);
    nodes.push([Math.cos(th) * s * r, u * r * 0.8, Math.sin(th) * s * r]);
  }
  // Aristas: cada nodo con sus 2 vecinos más cercanos
  const edges = [];
  const seen = new Set();
  nodes.forEach((a, i) => {
    const d = nodes.map((b, j) => [dist2(a, b), j]).filter(([, j]) => j !== i).sort((p, q) => p[0] - q[0]);
    d.slice(0, 2).forEach(([, j]) => {
      const key = Math.min(i, j) + '-' + Math.max(i, j);
      if (!seen.has(key)) { seen.add(key); edges.push([i, j]); }
    });
  });

  // Órbitas: radio, inclinación x, inclinación z, velocidad, color
  const orbits = [
    { r: 1.25, tx: 1.15, tz: 0.35, w: 0.23, c: [0.133, 0.827, 0.933], sat: 0.0 },
    { r: 1.45, tx: -0.55, tz: -0.75, w: -0.16, c: [0.659, 0.333, 0.969], sat: 2.1 },
    { r: 1.62, tx: 0.35, tz: 1.25, w: 0.11, c: [0.486, 0.227, 0.929], sat: 4.2 },
  ];
  const ORBIT_SEG = 96;

  // Proyección: rota y proyecta en perspectiva suave. Devuelve [x, y, profundidad 0..1]
  function project(p, ry, rx, cx, cy, scale) {
    const cy1 = Math.cos(ry), sy1 = Math.sin(ry);
    let x = p[0] * cy1 + p[2] * sy1;
    let z = -p[0] * sy1 + p[2] * cy1;
    const cx1 = Math.cos(rx), sx1 = Math.sin(rx);
    const y = p[1] * cx1 - z * sx1;
    z = p[1] * sx1 + z * cx1;
    const persp = 3.2 / (3.2 + z);
    return [cx + x * scale * persp, cy + y * scale * persp, (persp - 0.75) / 0.6];
  }

  function orbitPoint(o, a) {
    let p = [Math.cos(a) * o.r, 0, Math.sin(a) * o.r];
    // rotación en x
    let y = p[1] * Math.cos(o.tx) - p[2] * Math.sin(o.tx);
    let z = p[1] * Math.sin(o.tx) + p[2] * Math.cos(o.tx);
    p = [p[0], y, z];
    // rotación en z
    const x = p[0] * Math.cos(o.tz) - p[1] * Math.sin(o.tz);
    y = p[0] * Math.sin(o.tz) + p[1] * Math.cos(o.tz);
    return [x, y, p[2]];
  }

  // Centro y escala de la composición según el ancho
  function layout(w, h) {
    if (w < 900) return { cx: w * 0.5, cy: h * 0.30, scale: Math.min(w * 0.62, h * 0.34), fade: 'mobile' };
    return { cx: w * 0.74, cy: h * 0.46, scale: Math.min(w * 0.24, h * 0.46), fade: 'desktop' };
  }

  // Máscara de legibilidad: 0 = invisible, 1 = visible
  function mask(x, y, w, h, mode) {
    if (mode === 'mobile') {
      // El texto ocupa la parte baja del hero en mobile: desvanecer hacia abajo.
      const t = y / h;
      return t < 0.42 ? 1 : Math.max(0, 1 - (t - 0.42) / 0.22);
    }
    // Desktop: el texto está a la izquierda.
    const t = x / w;
    return t < 0.42 ? 0.12 : Math.min(1, 0.12 + (t - 0.42) / 0.2 * 0.88);
  }

  function frameData(t, w, h) {
    const L = layout(w, h);
    const ry = t * 0.06 + 0.6;
    const rx = 0.32 + Math.sin(t * 0.05) * 0.08;
    const lines = []; // segmentos [x1,y1,x2,y2,r,g,b,a]
    const pts = [];   // puntos [x,y,size,r,g,b,a]

    stars.forEach((s) => {
      const tw = 0.75 + 0.25 * Math.sin(t * 0.8 + s.p);
      const m = mask(s.x * w, s.y * h, w, h, L.fade);
      const col = s.c ? [0.659, 0.333, 0.969] : [0.88, 0.95, 1.0];
      pts.push([s.x * w, s.y * h, s.s * 1.6, col[0], col[1], col[2], s.a * tw * m * 0.95]);
    });

    const proj = nodes.map((n) => project(n, ry, rx, L.cx, L.cy, L.scale));
    edges.forEach(([i, j]) => {
      const a = proj[i], b = proj[j];
      const depth = (a[2] + b[2]) / 2;
      const m = (mask(a[0], a[1], w, h, L.fade) + mask(b[0], b[1], w, h, L.fade)) / 2;
      lines.push([a[0], a[1], b[0], b[1], 0.404, 0.910, 0.976, (0.22 + depth * 0.38) * m]);
    });
    proj.forEach((p) => {
      const m = mask(p[0], p[1], w, h, L.fade);
      pts.push([p[0], p[1], 2.8 + p[2] * 2.8, 0.404, 0.910, 0.976, (0.55 + p[2] * 0.45) * m]);
    });

    orbits.forEach((o, k) => {
      let prev = null;
      for (let i = 0; i <= ORBIT_SEG; i++) {
        const p = project(orbitPoint(o, (i / ORBIT_SEG) * Math.PI * 2), ry * 0.35, rx, L.cx, L.cy, L.scale);
        if (prev) {
          const m = (mask(p[0], p[1], w, h, L.fade) + mask(prev[0], prev[1], w, h, L.fade)) / 2;
          const depth = (p[2] + prev[2]) / 2;
          lines.push([prev[0], prev[1], p[0], p[1], o.c[0], o.c[1], o.c[2], (0.32 + depth * 0.36) * m]);
        }
        prev = p;
      }
      const sp = project(orbitPoint(o, o.sat + t * o.w * 2.2), ry * 0.35, rx, L.cx, L.cy, L.scale);
      const m = mask(sp[0], sp[1], w, h, L.fade);
      const ign = k === 2; // un solo destello de ignición, pequeño
      const col = ign ? [1.0, 0.369, 0.102] : o.c;
      pts.push([sp[0], sp[1], ign ? 4.5 : 5.5, col[0], col[1], col[2], 0.9 * m]);
      pts.push([sp[0], sp[1], ign ? 12 : 16, col[0], col[1], col[2], 0.28 * m]);
    });

    return { lines, pts };
  }

  // ---------- Backends ----------
  let backend = createGL(canvas);
  if (!backend) backend = create2D(canvas);
  if (!backend) { canvas.remove(); return; }
  canvas.dataset.backend = backend.name;

  let w = 0, h = 0, dpr = 1;
  function resize() {
    const rect = hero.getBoundingClientRect();
    w = Math.max(1, Math.round(rect.width));
    h = Math.max(1, Math.round(rect.height));
    const cap = smallScreen.matches ? 1.5 : 2;
    dpr = Math.min(window.devicePixelRatio || 1, cap);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    backend.resize(canvas.width, canvas.height, dpr);
    canvas.dataset.dpr = String(dpr);
  }

  let time = 0;
  let last = 0;
  let raf = 0;
  let inView = true;
  let frames = 0;

  function draw() {
    const { lines, pts } = frameData(time, w, h);
    backend.draw(lines, pts);
    frames++;
    canvas.dataset.frames = String(frames);
  }

  function loop(now) {
    raf = 0;
    if (!running()) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    time += dt;
    draw();
    raf = requestAnimationFrame(loop);
  }

  function running() {
    return inView && !document.hidden && !reduceMotion.matches;
  }

  function update() {
    if (running()) {
      if (!raf) { last = 0; raf = requestAnimationFrame(loop); }
      canvas.dataset.state = 'running';
    } else {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      draw(); // cuadro estático (reduced motion) o último cuadro congelado
      canvas.dataset.state = reduceMotion.matches ? 'static' : 'paused';
    }
  }

  resize();
  draw();
  canvas.classList.add('ready');

  if ('ResizeObserver' in window) {
    new ResizeObserver(() => { resize(); draw(); }).observe(hero);
  } else {
    window.addEventListener('resize', () => { resize(); draw(); });
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      inView = entries[0].isIntersecting;
      update();
    }, { threshold: 0 }).observe(hero);
  }
  document.addEventListener('visibilitychange', update);
  reduceMotion.addEventListener('change', update);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (raf) cancelAnimationFrame(raf); raf = 0; canvas.dataset.state = 'lost'; });
  update();
}

// ---------- WebGL2 ----------
function createGL(canvas) {
  let gl = null;
  try {
    gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: false, powerPreference: 'low-power' });
  } catch (_) { gl = null; }
  if (!gl) return null;

  const vs = '#version 300 es\n' +
    'in vec2 a_pos; in vec4 a_col; in float a_size;\n' +
    'uniform vec2 u_res; uniform float u_dpr;\n' +
    'out vec4 v_col; out float v_point;\n' +
    'void main(){ vec2 c = (a_pos / u_res) * 2.0 - 1.0; gl_Position = vec4(c.x, -c.y, 0.0, 1.0); gl_PointSize = a_size * u_dpr; v_col = a_col; v_point = a_size; }';
  const fs = '#version 300 es\n' +
    'precision mediump float; in vec4 v_col; in float v_point; uniform float u_points; out vec4 o;\n' +
    'void main(){ float a = v_col.a; if (u_points > 0.5) { float d = length(gl_PointCoord - 0.5) * 2.0; a *= smoothstep(1.0, 0.15, d); } o = vec4(v_col.rgb, a); }';

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader');
    return s;
  };
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  } catch (_) { return null; }

  const aPos = gl.getAttribLocation(prog, 'a_pos');
  const aCol = gl.getAttribLocation(prog, 'a_col');
  const aSize = gl.getAttribLocation(prog, 'a_size');
  const uRes = gl.getUniformLocation(prog, 'u_res');
  const uDpr = gl.getUniformLocation(prog, 'u_dpr');
  const uPoints = gl.getUniformLocation(prog, 'u_points');
  const buf = gl.createBuffer();
  let dpr = 1;

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  // stride: x, y, size, r, g, b, a = 7 floats
  function upload(data) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    const st = 7 * 4;
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, st, 0);
    gl.enableVertexAttribArray(aSize);
    gl.vertexAttribPointer(aSize, 1, gl.FLOAT, false, st, 2 * 4);
    gl.enableVertexAttribArray(aCol);
    gl.vertexAttribPointer(aCol, 4, gl.FLOAT, false, st, 3 * 4);
  }

  return {
    name: 'webgl2',
    resize(cw, ch, d) { dpr = d; gl.viewport(0, 0, cw, ch); },
    draw(lines, pts) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog);
      gl.uniform2f(uRes, canvas.width / dpr, canvas.height / dpr);
      gl.uniform1f(uDpr, dpr);

      if (lines.length) {
        const arr = new Float32Array(lines.length * 14);
        lines.forEach((l, i) => {
          const o = i * 14;
          arr[o] = l[0]; arr[o + 1] = l[1]; arr[o + 2] = 1; arr[o + 3] = l[4]; arr[o + 4] = l[5]; arr[o + 5] = l[6]; arr[o + 6] = l[7];
          arr[o + 7] = l[2]; arr[o + 8] = l[3]; arr[o + 9] = 1; arr[o + 10] = l[4]; arr[o + 11] = l[5]; arr[o + 12] = l[6]; arr[o + 13] = l[7];
        });
        upload(arr);
        gl.uniform1f(uPoints, 0);
        gl.drawArrays(gl.LINES, 0, lines.length * 2);
      }
      if (pts.length) {
        const arr = new Float32Array(pts.length * 7);
        pts.forEach((p, i) => arr.set(p, i * 7));
        upload(arr);
        gl.uniform1f(uPoints, 1);
        gl.drawArrays(gl.POINTS, 0, pts.length);
      }
    },
  };
}

// ---------- Canvas 2D (respaldo) ----------
function create2D(canvas) {
  let ctx = null;
  try { ctx = canvas.getContext('2d'); } catch (_) { ctx = null; }
  if (!ctx) return null;
  let dpr = 1;
  return {
    name: 'canvas2d',
    resize(cw, ch, d) { dpr = d; },
    draw(lines, pts) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
      ctx.lineWidth = 1;
      lines.forEach((l) => {
        if (l[7] <= 0.005) return;
        ctx.strokeStyle = rgba(l[4], l[5], l[6], l[7]);
        ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(l[2], l[3]); ctx.stroke();
      });
      pts.forEach((p) => {
        if (p[6] <= 0.005) return;
        const r = p[2] / 2;
        const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], r);
        g.addColorStop(0, rgba(p[3], p[4], p[5], p[6]));
        g.addColorStop(0.45, rgba(p[3], p[4], p[5], p[6] * 0.7));
        g.addColorStop(1, rgba(p[3], p[4], p[5], 0));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, Math.PI * 2); ctx.fill();
      });
    },
  };
}

function rgba(r, g, b, a) {
  return 'rgba(' + Math.round(r * 255) + ',' + Math.round(g * 255) + ',' + Math.round(b * 255) + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')';
}
function dist2(a, b) { const dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2]; return dx * dx + dy * dy + dz * dz; }
function mulberry32(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
