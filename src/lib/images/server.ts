// src/lib/images/server.ts — САМО за сървъра (admin API route-ове). Ползва sharp и Firebase Admin SDK.
//
// Тук се правят готовите размери на всяка снимка: сваляме оригинала веднъж, смаляваме го със sharp до всички ширини
// от стълбата (variant-widths.json) и ги качваме в отделен ПУБЛИЧЕН bucket. Всеки файл е с
// Cache-Control: public, max-age=31536000, immutable — браузърът и CDN-ът на Google го пазят година, без да питат
// отново. Това е безопасно, защото файлът никога не се променя: друга снимка → друг отпечатък → друга папка.
import crypto from 'crypto';
import sharp from 'sharp';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb, getAdminStorage } from '@/lib/firebaseAdmin';
import { isOperatorHotlink } from '@/lib/operatorImageDomains';
import { MAX_VARIANT_WIDTH, isVariantUrl, widthsFor } from './variantUrl';

const QUALITY = 72; // едно качество за всички размери — разликата 70/75 не се вижда, а удвоява файловете
const CACHE_CONTROL = 'public, max-age=31536000, immutable';
const MAX_DOWNLOAD_BYTES = 40 * 1024 * 1024;
const DOWNLOAD_TIMEOUT_MS = 20_000;
// Записите „оригинален адрес → готови размери“: ако същата снимка се обработи пак, не я правим наново.
const CACHE_COLLECTION = 'imageVariants';

const sha256 = (data: Buffer | string) => crypto.createHash('sha256').update(data).digest('hex');

/** Публичният bucket за готовите размери (IMAGE_BUCKET в apphosting.yaml). */
export function imageBucketName(): string {
  const name = process.env.IMAGE_BUCKET;
  if (!name) throw new Error('Липсва IMAGE_BUCKET — името на публичния bucket за снимки (виж apphosting.yaml)');
  return name;
}

export type VariantResult = { url: string; width: number; height: number };

/**
 * Прави всички размери от снимката в паметта и ги качва. Връща адреса на най-големия файл.
 * Ако папката вече съществува (същата снимка е качена преди), само връща адреса.
 */
export async function createVariants(input: Buffer): Promise<VariantResult> {
  const meta = await sharp(input).metadata(); // гърми, ако файлът не е снимка
  // autoOrient = размерите след завъртане по EXIF (снимки от телефон „легнали“ на една страна)
  const srcW = meta.autoOrient?.width ?? meta.width;
  const srcH = meta.autoOrient?.height ?? meta.height;
  if (!srcW || !srcH) throw new Error('Снимката няма размери (повреден файл?)');

  const max = Math.min(srcW, MAX_VARIANT_WIDTH);
  const height = Math.round((srcH * max) / srcW);
  const dir = `i/${sha256(input).slice(0, 16)}-${max}`;
  const bucketName = imageBucketName();
  const bucket = getAdminStorage().bucket(bucketName);
  const url = `https://storage.googleapis.com/${bucketName}/${dir}/${max}.webp`;

  const [exists] = await bucket.file(`${dir}/${max}.webp`).exists();
  if (exists) return { url, width: max, height };

  // Смаляването е едно по едно (сървърът е с 512 MB, а всеки размер държи цялата снимка в паметта), но готовите файлове
  // са малки (5–300 KB) и се качват наведнъж — качването беше половината от времето.
  // Най-големият се качва ПОСЛЕДЕН — той е знакът „папката е пълна“ (проверката по-горе).
  const base = sharp(input, { failOn: 'none' }).rotate();
  const files: { w: number; data: Buffer }[] = [];
  for (const w of widthsFor(max)) {
    files.push({ w, data: await base.clone().resize({ width: w, withoutEnlargement: true }).webp({ quality: QUALITY }).toBuffer() });
  }
  const save = ({ w, data }: { w: number; data: Buffer }) =>
    bucket.file(`${dir}/${w}.webp`).save(data, {
      resumable: false,
      contentType: 'image/webp',
      metadata: { cacheControl: CACHE_CONTROL },
    });
  const largest = files.pop()!;
  await Promise.all(files.map(save));
  await save(largest);
  return { url, width: max, height };
}

// Снимка от нашия Firebase Storage → сваляме я директно през Admin SDK (по-бързо и без токени); всичко друго — fetch.
async function download(src: string): Promise<Buffer> {
  const fb = /^https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/([^/]+)\/o\/([^?]+)/.exec(src);
  if (fb) {
    const [buf] = await getAdminStorage().bucket(fb[1]).file(decodeURIComponent(fb[2])).download();
    return buf;
  }
  const res = await fetch(src, {
    signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; BelivaImageBot/1.0)', Accept: 'image/*' },
  });
  if (!res.ok) throw new Error(`Неуспешно сваляне (${res.status})`);
  const len = Number(res.headers.get('content-length') || 0);
  if (len > MAX_DOWNLOAD_BYTES) throw new Error('Файлът е твърде голям');
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.byteLength > MAX_DOWNLOAD_BYTES) throw new Error('Файлът е твърде голям');
  return buf;
}

/**
 * Прави размерите за снимка по адрес (Firebase Storage, Unsplash, линк…). Помни резултата във Firestore,
 * за да не сваля и смалява същия адрес втори път. Връща готовия адрес за записване в базата.
 */
export async function ingestImageUrl(src: string): Promise<VariantResult> {
  if (isVariantUrl(src)) throw new Error('Снимката вече е с готови размери');
  // Снимките на туроператорите не са наши (виж operatorImageDomains.ts) — не ги копираме при нас
  if (isOperatorHotlink(src)) throw new Error('Снимка на туроператор — не се копира');

  const cacheRef = getAdminDb().collection(CACHE_COLLECTION).doc(sha256(src).slice(0, 40));
  const cached = await cacheRef.get();
  if (cached.exists) {
    const d = cached.data() as VariantResult;
    return { url: d.url, width: d.width, height: d.height };
  }

  const result = await createVariants(await download(src));
  await cacheRef.set({ src, ...result, createdAt: FieldValue.serverTimestamp() });
  return result;
}

/** Трие всички размери на снимка (при изтриване от Медийната библиотека). */
export async function deleteVariants(url: string): Promise<void> {
  const m = /^https:\/\/storage\.googleapis\.com\/([^/]+)\/(i\/[0-9a-f]+-\d+)\//.exec(url);
  if (!m || m[1] !== imageBucketName()) return;
  await getAdminStorage().bucket(m[1]).deleteFiles({ prefix: `${m[2]}/` });
}

// ───────────────────────── Миграция на старите адреси ─────────────────────────
//
// Колекциите, в които може да има адреси на снимки, показвани в сайта. Само тях четем и пипаме — НЕ клиенти,
// запитвания, резервации и т.н.
export const IMAGE_COLLECTIONS = ['tours', 'posts', 'media', 'settings', 'reviews'] as const;

const URL_RE = /https?:\/\/[^\s"'<>()\\,]+/g;
const IMAGE_HOSTS = [
  'firebasestorage.googleapis.com',
  'images.unsplash.com',
  'plus.unsplash.com',
  'images.pexels.com',
  'cdn.pixabay.com',
  'i.ibb.co',
  'res.cloudinary.com',
  'lh3.googleusercontent.com',
];

// Дали адресът прилича на снимка, която си струва да обработим (не линк към страница на оператор, YouTube и т.н.)
export function looksLikeImageUrl(raw: string): boolean {
  if (isVariantUrl(raw) || isOperatorHotlink(raw)) return false;
  try {
    const u = new URL(raw);
    if (IMAGE_HOSTS.includes(u.hostname)) return true;
    if (u.hostname === 'drive.google.com' && u.pathname.startsWith('/thumbnail')) return true;
    return /\.(jpe?g|png|webp|avif|gif)$/i.test(u.pathname);
  } catch {
    return false;
  }
}

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && Object.getPrototypeOf(v) === Object.prototype;

// Обхожда само обикновени обекти, масиви и текст — Timestamp, GeoPoint, DocumentReference ги оставя както са.
function walkStrings(value: unknown, fn: (s: string) => string): unknown {
  if (typeof value === 'string') return fn(value);
  if (Array.isArray(value)) return value.map((v) => walkStrings(v, fn));
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = walkStrings(v, fn);
    return out;
  }
  return value;
}

/**
 * Всички адреси на снимки без готови размери, с броя на документите, в които се срещат.
 * used = снимката се показва някъде в сайта (тур, статия, настройки, ревю), а не само стои в Медийната библиотека.
 */
export async function scanImageUrls(): Promise<{ url: string; docs: number; used: boolean }[]> {
  const db = getAdminDb();
  const counts = new Map<string, number>();
  const used = new Set<string>();
  for (const name of IMAGE_COLLECTIONS) {
    const snap = await db.collection(name).get();
    for (const doc of snap.docs) {
      const found = new Set<string>();
      walkStrings(doc.data(), (s) => {
        for (const m of s.matchAll(URL_RE)) {
          const url = m[0].replace(/&amp;/g, '&');
          if (looksLikeImageUrl(url)) found.add(url);
        }
        return s;
      });
      for (const u of found) {
        counts.set(u, (counts.get(u) || 0) + 1);
        if (name !== 'media') used.add(u);
      }
    }
  }
  // Първо снимките, които сайтът показва (най-ползваните най-напред), после само тези от библиотеката
  return [...counts]
    .map(([url, docs]) => ({ url, docs, used: used.has(url) }))
    .sort((a, b) => Number(b.used) - Number(a.used) || b.docs - a.docs);
}

/** Заменя старите адреси с новите навсякъде в IMAGE_COLLECTIONS. Връща колко документа са променени. */
export async function rewriteImageUrls(mapping: Record<string, string>): Promise<number> {
  const pairs: [string, string][] = [];
  for (const [from, to] of Object.entries(mapping)) {
    if (!from || !to || from === to) continue;
    pairs.push([from, to]);
    // В HTML текста (блог, описания) & се пише като &amp;
    if (from.includes('&')) pairs.push([from.replace(/&/g, '&amp;'), to]);
  }
  if (!pairs.length) return 0;

  const db = getAdminDb();
  let changed = 0;
  let batch = db.batch();
  let inBatch = 0;
  for (const name of IMAGE_COLLECTIONS) {
    const snap = await db.collection(name).get();
    for (const doc of snap.docs) {
      // Записваме само полетата, които реално са се променили — останалите не ги пипаме
      const updates: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(doc.data())) {
        let touched = false;
        const next = walkStrings(value, (s) => {
          let out = s;
          for (const [from, to] of pairs) if (out.includes(from)) out = out.split(from).join(to);
          if (out !== s) touched = true;
          return out;
        });
        if (touched) updates[key] = next;
      }
      if (!Object.keys(updates).length) continue;
      batch.set(doc.ref, updates, { merge: true });
      changed++;
      if (++inBatch === 400) {
        await batch.commit();
        batch = db.batch();
        inBatch = 0;
      }
    }
  }
  if (inBatch) await batch.commit();
  return changed;
}
