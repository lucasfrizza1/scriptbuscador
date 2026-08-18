/**
 * Genera data/keyword-map.json a partir de data/sitemap-urls.json.
 *
 *   node scripts/generate-keyword-map.js          -> no pisa el archivo si ya existe
 *   node scripts/generate-keyword-map.js --force  -> regenera desde cero
 *
 * Las queries se derivan del slug de cada URL. Son un punto de partida
 * razonable, NO keyword research: editá data/keyword-map.json a mano
 * cuando quieras afinar alguna. La primera query de cada pagina es la
 * que se usa cuando corres el tracking con queriesPerUrl:1, asi que ahi
 * va siempre la mas representativa.
 */
const { readFileSync, writeFileSync, existsSync } = require('fs');
const { join } = require('path');

const SITEMAP_FILE = join(__dirname, '..', 'data', 'sitemap-urls.json');
const OUTPUT_FILE = join(__dirname, '..', 'data', 'keyword-map.json');

/** Paginados: no tienen intencion de busqueda propia, no se trackean. */
const EXCLUDE_PATTERNS = [/\/pagina\/\d+$/];

const BRANDS = {
  bajaj: 'Bajaj',
  benelli: 'Benelli',
  cfmoto: 'CFMoto',
  corven: 'Corven',
  gilera: 'Gilera',
  ika: 'IKA',
  jawa: 'Jawa',
  keeway: 'Keeway',
  keller: 'Keller',
  kymco: 'Kymco',
  mondial: 'Mondial',
  morbidelli: 'Morbidelli',
  motomel: 'Motomel',
  siam: 'Siam',
  suzuki: 'Suzuki',
  sym: 'SYM',
  tvs: 'TVS',
  zanella: 'Zanella',
};

/**
 * Paginas que no siguen ningun patron: landings, institucionales y
 * categorias. Acá las queries son escritas a mano.
 */
const OVERRIDES = {
  '/': ['motos 0km precio', 'concesionaria de motos argentina', 'motozuni'],
  '/motos': ['motos 0km', 'catalogo de motos 0km precios', 'comprar moto 0km'],

  '/credito-dni': [
    'motos en cuotas con dni',
    'credito para moto solo con dni',
    'comprar moto sin veraz',
  ],
  '/cuenta-dni': [
    'motos con cuenta dni',
    'cuenta dni motos cuotas',
    'promocion cuenta dni moto',
  ],
  '/110acredito': [
    'moto 110 en cuotas',
    'moto 110 a credito',
    'financiacion moto 110cc',
  ],
  '/ameport': ['ameport motos', 'ameport credito moto', 'ameport'],
  '/tiendabna': [
    'tienda bna motos',
    'motos tienda bna cuotas',
    'banco nacion motos cuotas',
  ],
  '/bajoconsumo': [
    'motos de bajo consumo',
    'moto que menos nafta consume',
    'moto economica de consumo',
  ],
  '/preciomoto110hoy': [
    'precio moto 110 hoy',
    'cuanto sale una moto 110',
    'precio moto 110cc 0km',
  ],
  '/preciomotohoy': [
    'precio de motos hoy',
    'cuanto sale una moto 0km',
    'lista de precios motos 0km',
  ],
  '/motoautomatica': [
    'moto automatica precio',
    'motos automaticas 0km',
    'moto sin cambios automatica',
  ],
  '/motodelivery': [
    'moto para delivery',
    'mejor moto para delivery',
    'moto delivery precio',
  ],
  '/motosparamujer': [
    'motos para mujeres',
    'moto liviana para mujer',
    'mejor moto para mujer',
  ],
  '/motosparatrabajar': [
    'motos para trabajar',
    'mejor moto para trabajar',
    'moto de trabajo precio',
  ],
  '/motobarata': [
    'moto barata 0km',
    'moto mas barata del mercado',
    'motos baratas en cuotas',
  ],
  '/motozunicerca': [
    'concesionaria de motos cerca',
    'venta de motos cerca mio',
    'local de motos cerca',
  ],
  '/bajaj': ['bajaj motos argentina', 'concesionario bajaj', 'bajaj 0km precio'],
  '/zanella': [
    'zanella motos',
    'concesionario zanella',
    'zanella 0km precio',
  ],
  '/zunibenelli': [
    'benelli argentina',
    'concesionario benelli',
    'benelli 0km precio',
  ],
  '/sorteo': ['sorteo de motos', 'sorteo moto 0km', 'motozuni sorteo'],
  '/faq': [
    'como comprar una moto en cuotas',
    'requisitos para comprar moto en cuotas',
    'preguntas frecuentes compra de moto',
  ],
  '/nosotros': ['motozuni', 'motozuni quienes somos', 'motozuni opiniones'],
  '/trabaja-con-nosotros': [
    'trabajo en concesionaria de motos',
    'motozuni trabaja con nosotros',
    'empleo venta de motos',
  ],
  '/sucursales': [
    'sucursales motozuni',
    'concesionarias de motos buenos aires',
    'donde comprar motos en buenos aires',
  ],

  // Categorias por tipo de moto
  '/motos/econo': [
    'motos economicas 0km',
    'moto economica precio',
    'motos baratas 0km',
  ],
  '/motos/scooter': ['scooter 0km precio', 'scooters 0km', 'comprar scooter'],
  '/motos/calle': ['motos de calle 0km', 'moto de calle precio', 'motos urbanas 0km'],
  '/motos/enduro': ['motos enduro 0km', 'moto enduro precio', 'enduro 0km argentina'],
  '/motos/utilitario': [
    'motos utilitarias 0km',
    'moto de carga precio',
    'moto utilitaria para trabajo',
  ],
};

/** Sucursales con nombre no-geografico. */
const BRANCH_OVERRIDES = {
  'lanus-zanella': ['zanella lanus', 'concesionario zanella lanus', 'motos lanus'],
  'motozuni-bajaj': [
    'concesionario bajaj buenos aires',
    'bajaj zona sur',
    'motozuni bajaj',
  ],
  'benelli-store': [
    'benelli store',
    'concesionario benelli zona oeste',
    'benelli buenos aires',
  ],
};

const ZONE_LABELS = {
  'zona-norte': 'zona norte',
  'zona-sur': 'zona sur',
  'zona-oeste': 'zona oeste',
  'zona-caba': 'caba',
};

function titleize(slug) {
  return slug.replace(/-/g, ' ').trim();
}

/** /motos/modelo/bajaj-rouser-ns-200-fi -> "Bajaj rouser ns 200 fi" */
function modelQueries(slug) {
  const parts = slug.split('-');
  const brandKey = parts[0];
  const brand = BRANDS[brandKey];
  if (!brand) return null;

  const model = parts.slice(1).join(' ');
  const full = `${brand} ${model}`.toLowerCase();

  // La query principal es el nombre del modelo pelado: es como la busca
  // la gente y es la keyword por la que esa pagina tiene que rankear.
  return [full, `${full} 0km`, `moto ${full} en cuotas`, `${full} motozuni`];
}

/** /motos/zanella -> categoria por marca */
function brandQueries(slug) {
  const brand = BRANDS[slug];
  if (!brand) return null;
  const b = brand.toLowerCase();
  return [`motos ${b} precios`, `${b} 0km`, `concesionario ${b}`];
}

/** /sucursales/zona-sur/quilmes-oeste */
function branchQueries(zoneSlug, branchSlug) {
  if (BRANCH_OVERRIDES[branchSlug]) return BRANCH_OVERRIDES[branchSlug];
  const place = titleize(branchSlug);
  return [
    `motos en ${place}`,
    `concesionaria de motos ${place}`,
    `venta de motos ${place}`,
  ];
}

function zoneQueries(zoneSlug) {
  const zone = ZONE_LABELS[zoneSlug] ?? titleize(zoneSlug);
  return [
    `concesionaria de motos ${zone}`,
    `motos 0km ${zone}`,
    `venta de motos ${zone}`,
  ];
}

function queriesFor(pathname) {
  if (OVERRIDES[pathname]) return OVERRIDES[pathname];

  const seg = pathname.split('/').filter(Boolean);

  if (seg[0] === 'motos' && seg[1] === 'modelo' && seg[2]) {
    const q = modelQueries(seg[2]);
    if (q) return q;
  }

  if (seg[0] === 'motos' && seg.length === 2) {
    const q = brandQueries(seg[1]);
    if (q) return q;
  }

  if (seg[0] === 'sucursales' && seg.length === 2) return zoneQueries(seg[1]);
  if (seg[0] === 'sucursales' && seg.length === 3) {
    return branchQueries(seg[1], seg[2]);
  }

  // Fallback: el slug tal cual, legible.
  const label = titleize(seg[seg.length - 1] ?? 'motozuni');
  return [label, `${label} precio`, `${label} argentina`];
}

function main() {
  const force = process.argv.includes('--force');
  if (existsSync(OUTPUT_FILE) && !force) {
    console.error(
      `${OUTPUT_FILE} ya existe. Usá --force para regenerarlo (perdés las ediciones manuales).`,
    );
    process.exit(1);
  }

  const urls = JSON.parse(readFileSync(SITEMAP_FILE, 'utf-8'));
  const entries = [];
  const skipped = [];

  for (const url of urls) {
    const pathname = new URL(url).pathname.replace(/\/+$/, '') || '/';

    if (EXCLUDE_PATTERNS.some((re) => re.test(pathname))) {
      skipped.push(url);
      continue;
    }

    entries.push({ url, queries: queriesFor(pathname) });
  }

  writeFileSync(OUTPUT_FILE, JSON.stringify(entries, null, 2) + '\n');

  console.log(`Generado ${OUTPUT_FILE}`);
  console.log(`  paginas trackeadas: ${entries.length}`);
  console.log(`  excluidas (paginados): ${skipped.length}`);
  console.log(`  queries totales: ${entries.reduce((n, e) => n + e.queries.length, 0)}`);
}

main();
