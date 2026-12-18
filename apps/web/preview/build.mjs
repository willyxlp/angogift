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
let css = leaflet + readFileSync(join(here, '..', 'app', 'globals.css'), 'utf8') + readFileSync(join(here, 'preview.css'), 'utf8')
  + (target === 'artifact' ? readFileSync(join(here, 'preview-offline.css'), 'utf8') : '');
// @import (the web fonts) must come first in a stylesheet; the artifact page can't load them and falls back.
const imports = css.match(/@import url\([^)]*\);\n?/g) ?? [];
css = imports.join('') + css.replace(/@import url\([^)]*\);\n?/g, '');
writeFileSync(join(out, 'app.css'), target === 'artifact' ? css.replace(/@import url\([^)]*\);\n?/g, '') : css);
cpSync(join(here, 'public'), out, { recursive: true });
cpSync(join(here, '..', 'app', 'icon.png'), join(out, 'icon.png'));
writeFileSync(join(out, 'index.html'), `<!DOCTYPE html>
<html lang="pt-AO">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>EntreLaços · presentes que criam laços</title>
<link rel="icon" href="./icon.png">
<meta name="theme-color" content="#d81b60">
<meta name="claude:search" content="A clickable preview of the EntreLaços web app, a gifts and local shops marketplace for Luanda. Shop for flowers, cakes and hampers, check out as a gift with simulated Multicaixa Express, then switch to the store portal to accept the order and to the admin dashboard to assign a courier. Portuguese with an English option, demo data only.">
<link rel="stylesheet" href="./app.css">
</head>
<body>
<div id="root"><div class="empty" style="padding-top:30vh">A abrir a EntreLaços…</div></div>
<script src="./app.js"></script>
</body>
</html>
`);
console.log('Preview built in', out);
