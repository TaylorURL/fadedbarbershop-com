import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const DIST = 'dist';
const shell = readFileSync(join(DIST, 'index.html'), 'utf8');
const entry = pathToFileURL(join(process.cwd(), 'node_modules/.faded-ssr/EntryServer.js')).href;

// Each level of the import graph is otherwise a serial round trip: the browser
// cannot know a route's chunk exists until the entry has parsed.
const manifest = JSON.parse(readFileSync(join(DIST, '.vite/manifest.json'), 'utf8'));
const chunkFor = (route) => {
  const view = `/${route.slice(1).replace(/^./, (c) => c.toUpperCase())}View.jsx`;
  const key =
    route === '/'
      ? null
      : Object.keys(manifest).find((k) => k.startsWith('src/views/') && k.endsWith(view));
  const hits = new Set();
  const walk = (name) => {
    const e = manifest[name];
    if (!e || hits.has(e.file)) return;
    hits.add(e.file);
    for (const imp of e.imports || []) walk(imp);
  };
  if (key && manifest[key]) walk(key);
  return [...hits];
};
const { render, prepare, META, ORIGIN } = await import(entry);
await prepare();

// Font names carry a hash, so they are read from the build. Preload only the two
// faces the first screen uses; Space Mono can arrive later.
const fontFiles = readdirSync(join(DIST, 'assets')).filter((f) => f.endsWith('.woff2'));
const preloadFonts = ['big-shoulders-display-var', 'archivo-var']
  .map((stem) => fontFiles.find((f) => f.startsWith(stem)))
  .filter(Boolean)
  .map(
    (f) => `    <link rel="preload" as="font" type="font/woff2" href="/assets/${f}" crossorigin />`,
  )
  .join('\n');

// React 19 leaves href off its image preloads, and browsers without imagesrcset
// then fetch an empty URL. Adds the largest srcset source as the href.
const patchPreloadHrefs = (html) =>
  html.replace(/<link\s[^>]*rel="preload"[^>]*as="image"[^>]*>/gi, (tag) => {
    if (/\bhref\s*=/i.test(tag)) return tag;
    const m = tag.match(/imageSrcSet="([^"]+)"/i);
    if (!m) return tag;
    const sources = m[1].split(',').map((s) => s.trim());
    const last = sources[sources.length - 1].split(/\s+/)[0];
    return tag.replace(/\/?>\s*$/, ` href="${last}"/>`);
  });

// A string render puts those preloads in the body, where they come too late.
// Moves them to the head, which also leaves #root matching what React hydrates.
const PRELOAD_TAG = /<link\s[^>]*rel="preload"[^>]*as="image"[^>]*>/gi;
const liftPreloads = (body) => {
  const tags = body.match(PRELOAD_TAG) || [];
  return {
    body: body.replace(PRELOAD_TAG, ''),
    preloads: tags.map((tag) => `    ${tag.replace(/\/>$/, ' />')}`).join('\n'),
  };
};

// Never retry import() or add a query: the browser caches the failure and a query loads a copy.
// The reload flag clears only after 10 s of working page; clearing it on arrival loops.
const STABLE_MS = 10000;
const ASKS = 3;
const BACKOFF_MS = 300;
const boot = (src) => `
      const flag = 'faded:chunk-reload';
      const wait = (ms) => new Promise((done) => setTimeout(done, ms));
      const ask = () =>
        new Promise((done) => {
          try {
            const req = new XMLHttpRequest();
            req.open('GET', ${JSON.stringify(src)});
            req.timeout = 8000;
            req.onload = () => done(req.status >= 200 && req.status < 400);
            req.onerror = () => done(false);
            req.onabort = () => done(false);
            req.ontimeout = () => done(false);
            req.send();
          } catch (ignored) {
            done(false);
          }
        });
      // Fills the HTTP cache for the reload, so one dropped request does not
      // use up the only reload.
      const warm = async () => {
        for (let i = 0; i < ${ASKS}; i += 1) {
          if (i) await wait(i * ${BACKOFF_MS});
          if (await ask()) return;
        }
      };
      const start = async () => {
        try {
          await import(${JSON.stringify(src)});
          // The bundle runs, so any held preload failure is dropped unreported.
          try { window.__reporter.recovered(); } catch (ignored) {}
          // A reload never reaches this timer, so clearing the flag here cannot loop.
          setTimeout(() => {
            try { sessionStorage.removeItem(flag); } catch (ignored) {}
          }, ${STABLE_MS});
          return;
        } catch (ignored) { /* the bundle did not load */ }
        // Stops the reporter's 30 s timer: this script reports the outcome now.
        try { window.__reporter.recovering(); } catch (ignored) {}
        await warm();
        // Unreadable storage counts as spent: a reload nothing remembers repeats forever.
        let spent = true;
        try {
          spent = sessionStorage.getItem(flag) === '1';
          sessionStorage.setItem(flag, '1');
        } catch (ignored) { /* spent stays true */ }
        if (!spent) {
          location.reload();
          return;
        }
        stranded();
      };
      // Plain DOM: React is in the bundle that failed to load.
      const stranded = () => {
        if (document.getElementById('stranded')) return;
        try { window.__reporter.stranded(); } catch (ignored) {}
        const bar = document.createElement('div');
        bar.id = 'stranded';
        bar.setAttribute('role', 'status');
        bar.innerHTML =
          '<p>This page did not finish loading.</p>' +
          '<button type="button">Load Again</button>';
        bar.querySelector('button').addEventListener('click', () => {
          try { sessionStorage.removeItem(flag); } catch (ignored) {}
          location.reload();
        });
        document.body.appendChild(bar);
      };
      requestAnimationFrame(() => requestAnimationFrame(start));
    `;
const paintFirst = (html) =>
  html.replace(
    /<script type="module" crossorigin src="([^"]+)"><\/script>/,
    (tag, src) =>
      `<link rel="modulepreload" crossorigin fetchpriority="low" href="${src}" />` +
      `<script type="module">${boot(src)}</script>`,
  );

// Inlines the whole stylesheet: it is smaller than the round trip to fetch it.
// Never trim it to the first screen; later states would show unstyled.
const sheetFile = readdirSync(join(DIST, 'assets')).find((f) => f.endsWith('.css'));
const sheet = sheetFile ? readFileSync(join(DIST, 'assets', sheetFile), 'utf8') : null;
const inlineSheet = (html) =>
  sheet
    ? html.replace(
        /<link rel="stylesheet"[^>]*href="\/assets\/[^"]+\.css"[^>]*>/,
        () => `<style>${sheet}</style>`,
      )
    : html;

// A tag that is missing stops the build, so no page ships with the home page's text.
const swap = (html, pattern, replacement) => {
  if (!pattern.test(html)) throw new Error(`index.html has nothing matching ${pattern}`);
  return html.replace(pattern, () => replacement);
};

// Formatting may break a long tag across lines, so any whitespace is allowed after `<meta`.
const swapMeta = (html, attribute, name, content) =>
  swap(
    html,
    new RegExp(`<meta\\s+${attribute}="${name}"[^>]*>`),
    `<meta ${attribute}="${name}" content="${content}" />`,
  );

const pageSchema = (route, title) => {
  const home = `${ORIGIN}/`;
  const schema =
    route === '/'
      ? {
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          '@id': `${home}#website`,
          name: 'Faded Barber Shop',
          url: home,
          publisher: { '@id': `${home}#shop` },
        }
      : {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: home },
            {
              '@type': 'ListItem',
              position: 2,
              name: title.split(' | ')[0],
              item: `${ORIGIN}${route}`,
            },
          ],
        };
  return `<script type="application/ld+json">${JSON.stringify(schema)}</script>`;
};

// Greedy on purpose: #root is the last element in body, so the match ends at its
// own closing tag. The route stamp tells main.jsx which page it may hydrate.
const ROOT = /<div id="root">[\s\S]*(<\/div>\s*<\/body>)/;
const intoRoot = (body, route) =>
  shell.replace(
    ROOT,
    (_whole, tail) => `<div id="root"${route ? ` data-prerendered="${route}"` : ''}>${body}${tail}`,
  );

for (const route of Object.keys(META)) {
  const meta = META[route];
  const href = `${ORIGIN}${route}`;
  const { body, preloads: images } = liftPreloads(patchPreloadHrefs(render(route)));
  let out = intoRoot(body, route);
  out = out.replace('<!--FONT-PRELOADS-->', [preloadFonts, images].filter(Boolean).join('\n'));
  out = swap(out, /<title>[\s\S]*?<\/title>/, `<title>${meta.title}</title>`);
  out = swap(out, /<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${href}" />`);
  out = swapMeta(out, 'name', 'description', meta.description);
  out = swapMeta(out, 'property', 'og:title', meta.title);
  out = swapMeta(out, 'property', 'og:description', meta.description);
  out = swapMeta(out, 'property', 'og:url', href);
  out = swapMeta(out, 'name', 'twitter:title', meta.title);
  out = swapMeta(out, 'name', 'twitter:description', meta.description);
  out = swap(out, /<!--PAGE-SCHEMA-->/, pageSchema(route, meta.title));

  // Only this route's chunks: preloading other routes slowed the first paint by
  // 300 ms on a slow connection.
  const preloads = chunkFor(route)
    .map((f) => `    <link rel="modulepreload" href="/${f}" />`)
    .join('\n');
  if (preloads) out = out.replace('</head>', `${preloads}\n  </head>`);

  out = inlineSheet(paintFirst(out));

  const file = route === '/' ? join(DIST, 'index.html') : join(DIST, route, 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, out);
  const words = out
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;
  console.log(
    `${route.padEnd(10)} -> ${file.padEnd(28)} ${(out.length / 1024).toFixed(1)} KB, ${words} words`,
  );
}

// Vercel serves dist/404.html for anything it cannot match, which keeps the
// status honest instead of answering 200 from the SPA fallback.
{
  const { body, preloads: images } = liftPreloads(
    patchPreloadHrefs(render('/this-route-does-not-exist')),
  );
  let out = intoRoot(body, null);
  out = out.replace(/<title>[\s\S]*?<\/title>/, '<title>Not Found | Faded Barber Shop</title>');
  out = swapMeta(out, 'name', 'robots', 'noindex');
  out = swap(out, /<!--PAGE-SCHEMA-->/, '');
  out = out.replace('<!--FONT-PRELOADS-->', [preloadFonts, images].filter(Boolean).join('\n'));
  out = inlineSheet(paintFirst(out));
  writeFileSync(join(DIST, '404.html'), out);
  console.log(`404        -> dist/404.html                 ${(out.length / 1024).toFixed(1)} KB`);
}
