// Готови размери за статичните снимки в public/ (героите, водачите, континентите…).
// Пуска се автоматично преди `next build` и `next dev` (виж package.json).
//
// Защо: custom loader-ът (src/lib/imageLoader.ts) изключва /_next/image, затова и снимките от public/ трябва да имат
// готови размери. За всяка снимка правим public/_v/<отпечатък>-<най-голяма ширина>/<ширина>.webp и записваме
// картата src/generated/static-images.json: „/hero/peru2.jpg“ → { h, max }. Отпечатъкът е от съдържанието —
// сменена снимка със същото име получава нова папка, затова файловете могат да се кешират за година (next.config.ts).
// Оригиналите остават на мястото си — от тях четат снимките за споделяне (og.jpg).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = join(ROOT, 'public');
const OUT = join(PUBLIC, '_v');
const MANIFEST = join(ROOT, 'src', 'generated', 'static-images.json');
const WIDTHS = JSON.parse(readFileSync(join(ROOT, 'src', 'lib', 'images', 'variant-widths.json'), 'utf8'));
const MAX = WIDTHS[WIDTHS.length - 1];
const QUALITY = 72;
const EXT = /\.(jpe?g|png|webp|avif)$/i;

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (full === OUT) continue;
    if (statSync(full).isDirectory()) yield* walk(full);
    else if (EXT.test(name)) yield full;
  }
}

const started = Date.now();
const manifest = {};
const keep = new Set();
let made = 0;

for (const file of walk(PUBLIC)) {
  const buf = readFileSync(file);
  const meta = await sharp(buf).metadata();
  const srcW = meta.autoOrient?.width ?? meta.width;
  if (!srcW) continue;
  const max = Math.min(srcW, MAX);
  const h = createHash('sha256').update(buf).digest('hex').slice(0, 16);
  const folder = `${h}-${max}`;
  const dir = join(OUT, folder);
  keep.add(folder);
  manifest['/' + relative(PUBLIC, file).split(sep).join('/')] = { h, max };

  const widths = [...WIDTHS.filter((w) => w < max), max];
  // Най-големият файл се пише последен — ако го има, папката е пълна (от предишно пускане)
  if (existsSync(join(dir, `${max}.webp`))) continue;
  mkdirSync(dir, { recursive: true });
  const base = sharp(buf, { failOn: 'none' }).rotate();
  for (const w of widths) {
    await base.clone().resize({ width: w, withoutEnlargement: true }).webp({ quality: QUALITY }).toFile(join(dir, `${w}.webp`));
  }
  made++;
}

// Махаме папки на снимки, които вече ги няма (само в build средата; на Windows без права за триене — пропускаме)
if (existsSync(OUT)) {
  for (const name of readdirSync(OUT)) {
    if (!keep.has(name)) {
      try { rmSync(join(OUT, name), { recursive: true, force: true }); } catch { /* няма значение */ }
    }
  }
}

mkdirSync(dirname(MANIFEST), { recursive: true });
const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(MANIFEST, JSON.stringify(sorted, null, 2) + '\n');
console.log(`[static-images] ${Object.keys(manifest).length} снимки (${made} нови) за ${((Date.now() - started) / 1000).toFixed(1)} s`);
