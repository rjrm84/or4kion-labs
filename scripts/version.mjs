// node scripts/version.mjs : pone ?v=<hash del contenido> a los css y js que enlazan las páginas. Cloudflare guarda esos archivos
// hasta 4 horas, así que sin esto una página nueva puede salir con estilos viejos. Correrlo después de tocar site/css o site/js.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const SITE = path.join(path.dirname(fileURLToPath(import.meta.url)), '../site');
export const PAGINAS = ['index.html', 'en/index.html', '404.html', 'media-kit/index.html'];
export function versionar(html) {
  return html.replace(/((?:href|src)=")((?:\.\.\/|\/)?)((?:css|js)\/[\w-]+\.(?:css|js))(?:\?v=\w+)?"/g, (_, a, pre, f) =>
    `${a}${pre}${f}?v=${createHash('sha256').update(fs.readFileSync(path.join(SITE, f))).digest('hex').slice(0, 8)}"`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const p of PAGINAS) { const f = path.join(SITE, p); fs.writeFileSync(f, versionar(fs.readFileSync(f, 'utf8'))); }
  console.log('Versiones al día');
}
