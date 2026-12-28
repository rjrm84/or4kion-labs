// Arma site/en/index.html a partir de site/index.html y scripts/en.json.
// Uso: node scripts/en.mjs. Si falta traducir un texto, avisa y no escribe nada.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIC = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/en.json'), 'utf8'));
// Marcas, nombres propios, correos y números quedan igual.
const IGUAL = /^(?:[\W\d]*|OR4KION(?: ?Labs(?: Research)?)?|LABS|EN|English|PETROK4|OILK4|MAQUIN4|C4MPUS|DESTIL4R|VM3D|Laburito|Vaqui|Tigrito|Ori|Venezuela|Sponsors|LinkedIn|YouTube|GitHub|Vaca Muerta en 3D|Faja del Orinoco en 3D|Raúl Rodríguez|Neuquén, Argentina|vacamuertaen3d\.com|contacto@or4kionlabs\.org|© 2026 OR4KION Labs|(?:X|Instagram|YouTube|GitHub) (?:· )?.+)$/;
const SIMS = { petrok4: 'https://vacamuertaen3d.com/simulador/en/', oilk4: 'https://vacamuertaen3d.com/oilk4/app/en/', maquin4: 'https://vacamuertaen3d.com/maquin4/en/' };
// Preguntas de los pedidos de cotización y asuntos de los mails.
const MAIL = {
  'Cotización: ': 'Quote: ', 'Hola, quiero cotizar: ': "Hello, I'd like a quote for: ", 'Empresa o institución': 'Company or institution',
  'Tema o simulador': 'Topic or simulator', 'Cantidad de personas por año': 'People per year', 'Cantidad de personas': 'Number of people', 'Modalidad (online o presencial)': 'Format (online or on site)',
  'Fecha estimada': 'Estimated date', 'Planta, equipo o procedimiento': 'Plant, machine or procedure', 'Planos, fotos o modelos disponibles': 'Drawings, photos or models available',
  'Institución': 'Institution', 'Simuladores que te interesan': 'Simulators you are interested in', 'Alumnos por año': 'Students per year', 'Plataforma que usan (Moodle u otra)': 'Platform you use (Moodle or other)',
  'Qué hay que mostrar': 'What needs to be shown', 'Duración aproximada': 'Approximate length', 'Dónde se va a usar': 'Where it will be used', 'Qué querés saber': 'What you want to know',
  'Zona o período': 'Area or period', 'Formato (tablero o informe)': 'Format (dashboard or report)', 'Cotización Plan Institucional': 'Quote: Institutional Plan', 'Cotización OR4KION Labs': 'Quote: OR4KION Labs', 'Consulta OR4KION Labs': 'Inquiry: OR4KION Labs', 'Sponsor OR4KION Labs': 'Sponsorship: OR4KION Labs',
};
const des = (s) => s.replace(/&amp;/g, '&');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

export function traducir(html) {
  const faltan = new Set();
  const usados = new Set();
  const t = (crudo) => {
    const m = crudo.match(/^(\s*)([\s\S]*?)(\s*)$/);
    const clave = des(m[2]);
    if (clave in DIC) { usados.add(clave); return m[1] + esc(DIC[clave]) + m[3]; }
    const ped = clave.match(/^Pedir cotización: (.+)$/);
    if (ped && ped[1] in DIC) return 'Get a quote: ' + esc(DIC[ped[1]]);
    if (!IGUAL.test(clave)) faltan.add(clave);
    return crudo;
  };
  const mail = (url) => {
    const [dir, q] = des(url).split('?');
    if (!q) return url;
    const pares = q.split('&').map((p) => {
      const [k, v] = p.split('=');
      let s = decodeURIComponent(v);
      for (const [a, b] of [...Object.entries(DIC), ...Object.entries(MAIL)].sort((x, y) => y[0].length - x[0].length)) s = s.replaceAll(a, (x) => (MAIL[x] || (x.length > 12 ? b : x)));
      if (/[áéíóúñ¿¡]/i.test(s)) faltan.add('mail: ' + s);
      return k + '=' + encodeURIComponent(s);
    });
    return dir + '?' + pares.join('&amp;');
  };
  let out = html.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)|<script[\s\S]*?<\/script>|<!--[\s\S]*?-->|<[^>]+>|[^<]+/g, (tok, a, json, c) => {
    if (a) return a + json.replace(/"description":"([^"]*)"/, (_, d) => '"description":"' + t(d) + '"') + c;
    if (/^<(script|!--)/.test(tok)) return tok;
    if (tok[0] !== '<') return t(tok);
    return tok.replace(/\s(alt|aria-label|data-despues)="([^"]*)"/g, (_, k, v) => ` ${k}="${t(v)}"`)
      .replace(/href="(mailto:[^"]*)"/, (_, u) => `href="${mail(u)}"`)
      .replace(/^(<meta (?:name|property)="(?:description|og:title|og:description|og:image:alt|twitter:title|twitter:description)" content=")([^"]*)/, (_, p, v) => p + t(v));
  });
  out = out
    .replace('<html lang="es-AR">', '<html lang="en">')
    .replace('content="es_AR"', 'content="en_US"')
    .replace(/(rel="canonical" href="|og:url" content=")https:\/\/or4kionlabs\.org\//g, '$1https://or4kionlabs.org/en/')
    .replace(/((?:href|src|srcset)=")(assets\/|css\/|js\/|favicon\.svg|media-kit\/)/g, '$1../$2')
    .replace(/href="en\/" lang="en" hreflang="en" aria-label="English">EN</, 'href="../" lang="es" hreflang="es" aria-label="Español">ES<');
  for (const [s, u] of Object.entries(SIMS)) out = out.replaceAll(`https://vacamuertaen3d.com/simuladores/${s}/`, u);
  return { html: out, faltan: [...faltan], sobran: Object.keys(DIC).filter((k) => !usados.has(k)) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = traducir(fs.readFileSync(path.join(ROOT, 'site/index.html'), 'utf8'));
  if (r.faltan.length) { console.error('Falta traducir en scripts/en.json:\n- ' + r.faltan.join('\n- ')); process.exit(1); }
  if (r.sobran.length) console.log('Ya no se usan:\n- ' + r.sobran.join('\n- '));
  fs.mkdirSync(path.join(ROOT, 'site/en'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'site/en/index.html'), r.html);
  console.log('site/en/index.html listo');
}
