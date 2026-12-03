// src/lib/images/variantUrl.ts
//
// Общото между сървъра (правене на размерите), loader-а (избор на размер в браузъра) и скрипта за статичните снимки.
// Няма зависимости — работи и в браузъра, и на сървъра.
//
// ИДЕЯТА: всяка снимка се смалява ВЕДНЪЖ — при качване (или от бутона за стари снимки) — до няколко готови ширини.
// Всички файлове на една снимка стоят в една папка, чието име носи и най-голямата ширина:
//
//   https://storage.googleapis.com/<bucket>/i/<hash>-<max>/<ширина>.webp   ← снимки от админа (публичен bucket)
//   /_v/<hash>-<max>/<ширина>.webp                                         ← статичните снимки от public/
//
// <hash> е отпечатък на съдържанието (същата снимка = същата папка), <max> е ширината на най-големия файл.
// Адресът, който пазим в базата, е този на най-големия файл (<max>.webp) — истинска снимка, която става и за
// споделяне във Facebook. Loader-ът само сменя последната част с ширината, която трябва на екрана.
// Понеже <max> е в адреса, loader-ът знае кои файлове съществуват, без да пита базата.
import widths from './variant-widths.json';

// Ширините, които правим (стига снимката да е поне толкова широка). Трябва да покриват deviceSizes и imageSizes от
// next.config.ts — всяка поискана ширина се закръгля нагоре до най-близката оттук.
export const VARIANT_WIDTHS: readonly number[] = widths;
export const MAX_VARIANT_WIDTH = VARIANT_WIDTHS[VARIANT_WIDTHS.length - 1];

const VARIANT_RE = /^(.*\/(?:i|_v)\/[0-9a-f]{12,64}-(\d{2,5}))\/(\d{2,5})\.webp$/;

/** Ако адресът е на готов размер — основата (папката) и най-голямата ширина. Иначе null. */
export function parseVariantUrl(src: string): { base: string; max: number } | null {
  const m = VARIANT_RE.exec(src.split(/[?#]/)[0]);
  if (!m) return null;
  return { base: m[1], max: Number(m[2]) };
}

export const isVariantUrl = (src: string | null | undefined): boolean => !!src && parseVariantUrl(src) !== null;

/** Всички ширини, които съществуват за снимка с най-голяма ширина max (по-малките от стълбата + самата max). */
export function widthsFor(max: number): number[] {
  return [...VARIANT_WIDTHS.filter((w) => w < max), max];
}

/** Най-малката готова ширина, която е поне колкото поисканата (или най-голямата, ако няма такава). */
export function pickVariantWidth(max: number, wanted: number): number {
  return widthsFor(max).find((w) => w >= wanted) ?? max;
}

/** Адресът на най-големия файл — този, който пазим в базата и даваме за споделяне. */
export function canonicalVariantUrl(src: string): string {
  const v = parseVariantUrl(src);
  return v ? `${v.base}/${v.max}.webp` : src;
}
