'use client';

// src/lib/imageLoader.ts — custom loader за next/image (images.loaderFile в next.config.ts).
//
// Loader-ът е функция, която по адреса на снимката и нужната ширина връща адреса на файла, който браузърът да свали.
// Вграденият loader на Next сочи към /_next/image — там сървърът смаляваше снимката ЧАК при първото поискване
// (~1–1.7 s на снимка, кешът се губеше при всяко публикуване). Сега всички размери са готови предварително и
// loader-ът само избира правилния файл. Сървърът на сайта изобщо не участва в зареждането на снимки.
//
// ВАЖНО: при loader: 'custom' Next изключва /_next/image (връща 404), затова тук трябва да има отговор за всяка снимка.
import type { ImageLoaderProps } from 'next/image';
import staticImages from '@/generated/static-images.json';
import { parseVariantUrl, pickVariantWidth } from '@/lib/images/variantUrl';

// Статичните снимки от public/ — картата се прави от scripts/build-static-images.mjs при всеки build:
// „/hero/peru2.jpg“ → { h: отпечатък, max: най-голяма ширина }
const STATIC = staticImages as Record<string, { h: string; max: number }>;

const UNSPLASH = new Set(['images.unsplash.com', 'plus.unsplash.com']);

function staticKey(src: string): string {
  const path = src.split(/[?#]/)[0];
  try {
    return decodeURI(path);
  } catch {
    return path;
  }
}

export default function imageLoader({ src, width, quality }: ImageLoaderProps): string {
  // 1. Готови размери (снимки от админа или вече смалена статична снимка)
  const variant = parseVariantUrl(src);
  if (variant) return `${variant.base}/${pickVariantWidth(variant.max, width)}.webp`;

  // 2. Статична снимка от public/
  if (src.startsWith('/')) {
    const local = STATIC[staticKey(src)];
    if (local) return `/_v/${local.h}-${local.max}/${pickVariantWidth(local.max, width)}.webp`;
  }

  // 3. Unsplash сам смалява по параметри в адреса
  try {
    const url = new URL(src);
    if (UNSPLASH.has(url.hostname)) {
      url.searchParams.set('w', String(width));
      url.searchParams.set('q', String(quality || 70));
      url.searchParams.set('auto', 'format');
      url.searchParams.set('fit', 'max');
      return url.toString();
    }
  } catch {
    // относителен адрес — продължаваме към резервния вариант
  }

  // 4. Всичко останало (снимка, за която още няма размери — напр. линк от Drive или такава, качена преди
  // „Генерирай размери“) — оригиналът, както е. Частта след # не стига до сървъра; тя е само за да е различен адресът
  // за всяка ширина (иначе Next предупреждава в dev, че loader-ът „не ползва ширината“).
  return src.includes('#') ? src : `${src}#w=${width}`;
}
