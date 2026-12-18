// Builds the clickable preview: the real web app pages + an in-browser stand-in
// for the API, as static files in preview/dist. Run: node preview/build.mjs
import * as esbuild from 'esbuild';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
// artifact: the Claude preview page (no outside requests allowed, so a stand-in map).
// pages: GitHub Pages (real OpenStreetMap tiles and address search). Usage: node preview/build.mjs [pages <outdir>]
const target = process.argv[2] === 'pages' ? 'pages' : 'artifact';
const out = process.argv[3] ? join(process.cwd(), process.argv[3]) : join(here, 'dist');
rmSync(out, { recursive: true, force: true }); // only the build folder
mkdirSync(out, { recursive: true });

await esbuild.build({
  entryPoints: [join(here, 'entry.ts')],
  bundle: true,
  outfile: join(out, 'app.js'),
  format: 'iife',
  target: 'es2020',
  jsx: 'automatic',
  minify: false,
  legalComments: 'none',
  tsconfig: join(here, '..', 'tsconfig.json'),
  alias: {
    'next/link': join(here, 'shims/link.tsx'),
    'next/navigation': join(here, 'shims/navigation.ts'),
  },
  define: {
    'process.env.NEXT_PUBLIC_API_URL': JSON.stringify('https://api.angogift.preview/v1'),
    'process.env.NODE_ENV': '"production"',
    // The artifact page can't load map tiles from outside; the pin still works on a plain grid.
    'process.env.NEXT_PUBLIC_MAP_TILE_URL': target === 'pages' ? 'undefined' : '"none"',
    __REAL_GEO__: String(target === 'pages'),
    'process.env.NEXT_PUBLIC_MAP_TILE_ATTRIBUTION': 'undefined',
  },
  loader: { '.json': 'json', '.css': 'empty' },
  logLevel: 'warning',
});

const leaflet = readFileSync(createRequire(import.meta.url).resolve('leaflet/dist/leaflet.css'), 'utf8').replace(/url\(images\/[^)]*\)/g, 'none');
const css = leaflet + readFileSync(join(here, '..', 'app', 'globals.css'), 'utf8') + readFileSync(join(here, 'preview.css'), 'utf8')
  + (target === 'artifact' ? readFileSync(join(here, 'preview-offline.css'), 'utf8') : '');
writeFileSync(join(out, 'app.css'), css);
cpSync(join(here, 'public'), out, { recursive: true });
writeFileSync(join(out, 'index.html'), `<!DOCTYPE html>
<html lang="pt-AO">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>AngoGift web app preview</title>
<meta name="claude:search" content="A clickable preview of the AngoGift web app, a gifts and local shops marketplace for Luanda. Shop for flowers, cakes and hampers, check out as a gift with simulated Multicaixa Express, then switch to the store portal to accept the order and to the admin dashboard to assign a courier. Portuguese with an English option, demo data only.">
<link rel="stylesheet" href="./app.css">
</head>
<body>
<div id="root"><div class="empty" style="padding-top:30vh">A abrir o AngoGift…</div></div>
<script src="./app.js"></script>
</body>
</html>
`);
console.log('Preview built in', out);
