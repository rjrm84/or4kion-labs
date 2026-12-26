# OR4KION Labs — Sistema de diseño (propuesta visual)

Versión 2 · paleta espacial / deep-tech · prototipo: `prototype.html` · tokens: `tokens.css`

Pedido de Raúl: «un logo llamativo tecnológico que me lance al espacio y una paleta de colores igual». Esta versión responde a eso: fondo cosmos, luz de plasma cian, índigo orbital y un destello de ignición reservado a detalles de energía. Los acentos propios de cada simulador se mantienen para que brillen sobre el fondo espacial.

## 1. Arquitectura de información

| # | Sección | Ancla | Contenido |
|---|---------|-------|-----------|
| — | Header fijo | — | Isotipo + wordmark OR4KION LABS, navegación (desktop), menú (mobile), CTA «Hablar con el equipo» (desktop) |
| 00 | Hero | `#inicio` | Frase «La ingeniería energética, hecha visible.», bajada, CTAs «Explorar el ecosistema» y «Hablar con el equipo», «Nacida en Neuquén, Patagonia · para el mundo», mapa del ecosistema con los 4 simuladores y los otros pilares |
| — | Métricas | — | 4 simuladores 3D · 156 equipos industriales en mantenimiento 3D · 50 videos 3D · +130 empresas en Laburito en 12 rubros |
| 00 | Ecosistema | `#ecosistema` | «Cuatro pilares, una misma forma de explicar la ingeniería.» Índice de pilares |
| 01 | Suite de simuladores 3D | `#simuladores` | Filtro Todos / PETROK4 / OILK4 / MAQUIN4 / C4MPUS + bento de tarjetas |
| 02 | Analítica de datos | `#datos` | Vaca Muerta en datos: producción, fracturas, transporte, exportaciones. Mockup rotulado «Vista previa visual», «Forma ilustrativa», «Sin escala numérica», «Datos ilustrativos». Fuente: datos públicos oficiales del sector energético |
| 03 | Plataformas regionales | `#plataformas` | Laburito (+130 empresas, 12 rubros) y Vaqui (directorio por rubro) |
| 04 | Divulgación y educación | `#educacion` | Vaca Muerta en 3D (vacamuertaen3d.com, isotipo oficial), 50 videos 3D, biblioteca técnica, cursos, libro «El recorrido completo del petróleo, de la roca al barco» |
| 05 | Fundador y visión | `#vision` | Raúl Rodríguez, fundador, Especialista en Oil & Gas, +19 años, Neuquén, Argentina. Valores: Precisión, Claridad, Territorio |
| — | Contacto | `#contacto` | «¿Hablamos sobre el ecosistema?» + CTAs |
| — | Footer | — | Marca, simuladores, ecosistema, contacto, © 2026 |

Contacto: todos los CTA «Hablar con el equipo» usan `mailto:contacto@or4kionlabs.com` (correo institucional de muestra, a confirmar cuando exista el dominio). No hay correos personales en el HTML.

## 2. Paleta espacial

### Superficies
| Token | Valor | Uso |
|-------|-------|-----|
| `--bg` | `#050711` | Cosmos base |
| `--bg-elev` | `#090D1E` | Secciones alternas, header |
| `--surface` | `#0D1228` | Tarjetas |
| `--surface-2` | `#131A36` | Tarjetas elevadas / hover |
| `--surface-inset` | `#070A18` | Pozos y mockups |

### Marca
| Token | Valor | Uso |
|-------|-------|-----|
| `--brand` | `#22D3EE` | Plasma / cian eléctrico, acento principal (eyebrows, links, foco, series) |
| `--brand-plasma` | `#00F0FF` | Plasma máximo, solo brillos y detalles |
| `--brand-strong` | `#67E8F9` | Texto de acento sobre oscuro |
| `--brand-soft` | `rgba(34,211,238,.14)` | Fondos suaves |
| `--orbit` | `#7C3AED` | Índigo orbital, secundario (halos, degradés) |
| `--orbit-bright` | `#A855F7` | Violeta orbital |
| `--orbit-soft` | `rgba(124,58,237,.18)` | Halos |
| `--ignition` | `#FF5E1A` | Destello solar / ignición. **Solo detalles de energía** (estela del logo, chispas). Nunca texto ni fondos grandes |
| `--grad-plasma` | `135deg #22D3EE → #7C3AED` | Degradé de marca |
| `--grad-launch` | `135deg #00F0FF → #A855F7` | Degradé de lanzamiento |

### Acentos por producto (se conservan)
| Producto | Token | Valor |
|----------|-------|-------|
| PETROK4 | `--petrok4` | `#F5B700` |
| OILK4 | `--oilk4` | `#2E9BF0` |
| MAQUIN4 | `--maquin4` | `#FF9F1C` |
| C4MPUS | `--c4mpus` | `#10B981` |
| Vaca Muerta en datos | `--datos` | `#22D3EE` |
| Laburito | `--laburito` | `#A78BFA` |
| Vaqui | `--vaqui` | `#F472B6` |
| Vaca Muerta en 3D | `--vm3d` | `#F26B1D` |

Regla: el acento de producto vive dentro de su tarjeta (línea superior, ícono, etiqueta, link). La marca paraguas usa plasma + orbital. Así cada simulador se reconoce sin competir con OR4KION.

### Texto y contraste sobre `#050711`
| Token | Valor | Contraste aprox. |
|-------|-------|------------------|
| `--text` | `#F3F6FB` | ~18:1 AAA |
| `--text-2` | `#B9C4D6` | ~11:1 AAA |
| `--text-3` | `#8C9AB2` | ~6.6:1 AA |
| `--text-inverse` | `#050711` | sobre botones claros |
| `--brand` `#22D3EE` | | ~11:1 AAA |

Bordes: `--border rgba(255,255,255,.08)`, `--border-strong rgba(255,255,255,.16)`, `--border-hairline rgba(255,255,255,.05)`.

## 3. Tipografía
- Sans: **Geist** (variable, local en `assets/fonts/Geist.ttf`). Mono: **Geist Mono** para eyebrows, etiquetas técnicas y cifras.
- Escala: `--fs-xs` 12 · `--fs-sm` 14 · `--fs-md` 16 · `--fs-lg` 18 · `--fs-xl` 22 · `--fs-2xl` 28 · `--fs-h2` `clamp(1.875rem, 1.3rem + 2.2vw, 3rem)` · `--fs-display` `clamp(2.5rem, 1.4rem + 4.6vw, 4.75rem)`.
- Interlineado: títulos 1.04, subtítulos 1.2, cuerpo 1.65. Tracking títulos −.035em; etiquetas mono +.14em en mayúsculas.
- Cuerpo mínimo 16px en mobile; etiquetas mono nunca por debajo de 11px.

## 4. Espaciado, radios, glass
- Base 4: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96.
- Sección: `--section-y: clamp(72px, 6vw + 40px, 128px)`. Margen lateral: `--gutter: clamp(20px, 4vw, 40px)`. Contenedor 1200px.
- Radios: 6 / 10 / 14 / 20 / 28 / pill.
- Glass del header: `rgba(9,13,30,.72)` + `saturate(140%) blur(16px)`.
- Sombras: `--shadow-card`, `--shadow-glow` (plasma), `--shadow-orbit` (violeta).
- Fondo espacial: grilla técnica muy tenue, estrellas puntuales y halos radiales cian (arriba derecha) y violeta (bordes). Siempre detrás del contenido y sin bajar el contraste del texto.

## 5. Logo

Tres propuestas en `assets/`, comparadas en `previews/or4kion_logos_y_paleta.png`:

| Archivo | Concepto | Lectura |
|---------|----------|---------|
| `logo-propuesta-1.svg` | **Órbita / Singularidad «O4»** | Anillo orbital luminoso (la «O»), órbita inclinada, trayectoria de lanzamiento con estela de ignición y núcleo cristalino hexagonal con el «4». **Recomendada**: une la inicial, el número de la familia K4 y el lanzamiento; se lee bien a 20–32px. |
| `logo-propuesta-2.svg` | **Vector de Despegue / Delta Espacial** | Nave geométrica que dibuja un «4» con estela de propulsión cian → violeta e ignición. La más dinámica; a tamaño favicon pierde detalle. |
| `logo-propuesta-3.svg` | **Constelación / Prisma OR4KION** | Prisma 3D luminoso con el «4», constelación hexagonal de nodos y aura. La más «plataforma / red»; el hexágono exterior compite a tamaño chico. |

`assets/or4kion-logo.svg` = copia de la propuesta 1 (recomendada), pendiente del OK de Raúl. Si elige otra, se reemplaza ese archivo y no hace falta tocar el HTML.

Wordmark: `OR4KION` en Geist 650 con tracking +.04em, `LABS` en `--text-3` con tracking +.16em. Área de seguridad: 1/4 del lado del ícono. Tamaño mínimo del ícono: 20px.

## 6. Componentes mobile-first

- **Header**: 64px, glass. Mobile: marca + botón hamburguesa de 44px; el menú abre un panel con links de 48px. Desktop ≥900px: navegación centrada + CTA.
- **Botones**: alto mínimo 48px, pill. Primario claro (`--text` sobre `--text-inverse`), secundario con borde. En mobile los CTA del hero ocupan el ancho completo, apilados.
- **Tarjeta de simulador**: ilustración SVG arriba (sin recortes, `preserveAspectRatio="xMidYMid meet"`), etiqueta de categoría en el acento del producto, ícono + nombre + descriptor, texto, chips de capacidades, link «Abrir …». Mobile: una columna. ≥900px: grilla de 2.
- **Filtro de simuladores**: tabs de 44px. En <640px se acomodan en varias líneas para que se vean los cinco sin scroll horizontal. Estado activo: fondo claro.
- **Panel de datos**: tabs de vista, KPIs descriptivos (sin cifras inventadas), gráfico de forma ilustrativa con leyenda y rótulos «Datos ilustrativos» / «Sin escala numérica».
- **Tarjetas de plataforma**: Laburito y Vaqui con su acento, listas de rubros y CTA.
- **Educación**: tarjeta principal de Vaca Muerta en 3D con isotipo oficial + tres tarjetas (videos, biblioteca, cursos) + franja del libro.
- **Fundador**: tarjeta de perfil con datos en filas + texto de visión + tres valores.
- **Foco visible**: contorno plasma de 2px. `prefers-reduced-motion` desactiva transiciones.

## 7. Breakpoints
- Base: 360–639px, una columna.
- ≥640px: métricas en 4 columnas, tarjetas en 2 cuando corresponde.
- ≥900px: navegación desktop, hero en 2 columnas, bento en 2 columnas.
- Verificado: `scrollWidth` = 390 a 390px y = 1440 a 1440px (sin desborde horizontal).

## 8. Handoff para Front End Developer
- `prototype.html` es la referencia visual navegable. `index.html` queda para la versión modular de producción.
- Cargar `tokens.css` antes de los estilos de componente y usar las variables, sin colores sueltos. Si aparece un color viejo (`#070B14`, `#0B1220`, `#8BE0FF`), reemplazarlo por el token espacial equivalente.
- Fuentes locales en `assets/fonts/`; no depender de CDN.
- Imágenes: SVG. Ilustraciones de producto en `assets/productos/`; isotipo oficial de Vaca Muerta en 3D en `assets/vm3d-icon.svg`.
- No tocar `/simulador/` (Petroka). Videos solo como embeds de YouTube.
- Contenido: solo datos públicos; no atribuir cifras a empresas ni nombrar empleadores. No usar el nombre FLUJ0: el simulador de oleoductos es OILK4.
- Nada se publica sin que Raúl vea las capturas y dé el OK.

## 9. Capturas
- `previews/desktop_hero_1440x900.png`
- `previews/desktop_full_1440.png`
- `previews/mobile_hero_390x844.png`
- `previews/mobile_full_390.png`
- `previews/or4kion_logos_y_paleta.png` (1600×1000): tres logos + paleta.
