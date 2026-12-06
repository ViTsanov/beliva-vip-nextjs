'use server';

import { headers } from 'next/headers';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebaseAdmin';

// Публичен отзив от прозореца „Оставете отзив“ (ReviewModal) — /reviews и началната страница.
//
// Защо на сървъра: правилата на Firestore позволяват писане в reviews само на логнат админ (firestore.rules),
// затова addDoc от браузъра на посетител винаги гърмеше с „permission denied“ и излизаше „Отзивът не се
// публикува“. Тук записваме през Admin SDK (както /feedback/[tripId]/actions.ts) и сами проверяваме данните,
// вместо да отваряме колекцията за писане от целия интернет.

// = REVIEW_AVATARS в components/reviews/ReviewStamp.tsx (при нов портрет добави id-то и тук)
const AVATARS = new Set(['none', 'man', 'woman', 'family', 'couple', 'traveler', 'traveler-woman', 'grandpa', 'grandma']);
const NAME_MAX = 60;
const DESTINATION_MAX = 80;
const TEXT_MIN = 10;
const TEXT_MAX = 1500; // = TEXT_MAX в ReviewModal.tsx

// Груба защита от спам бот: до 3 отзива на 10 минути от един IP (в паметта на сървъра — при рестарт се нулира)
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 3;
const recent = new Map<string, number[]>();

function rateLimited(ip: string) {
  const now = Date.now();
  const hits = (recent.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (hits.length >= MAX_PER_WINDOW) {
    recent.set(ip, hits);
    return true;
  }
  hits.push(now);
  recent.set(ip, hits);
  if (recent.size > 5000) recent.clear(); // да не расте безкрайно
  return false;
}

export type SiteReviewInput = {
  name: string;
  destination: string;
  text: string;
  rating: number;
  avatarId: string;
  website?: string; // скритото поле-капан: човек не го вижда, ботът го попълва
};

export async function submitSiteReview(input: SiteReviewInput): Promise<{ success: true } | { success: false; error: string }> {
  // Ботът е попълнил скритото поле → правим се, че е минало, без да записваме нищо
  if (String(input?.website || '').trim()) return { success: true };

  const name = String(input?.name || '').trim().slice(0, NAME_MAX);
  const destination = String(input?.destination || '').trim().slice(0, DESTINATION_MAX);
  const text = String(input?.text || '').trim().slice(0, TEXT_MAX);
  const rating = Math.round(Number(input?.rating));
  const avatarId = AVATARS.has(String(input?.avatarId)) ? String(input.avatarId) : 'none';

  if (name.length < 2) return { success: false, error: 'Моля, напишете името си.' };
  if (text.length < TEXT_MIN) return { success: false, error: `Отзивът трябва да е поне ${TEXT_MIN} знака.` };
  if (!(rating >= 1 && rating <= 5)) return { success: false, error: 'Моля, изберете оценка от 1 до 5 звезди.' };

  const h = await headers();
  const ip = (h.get('x-forwarded-for') || '').split(',')[0].trim() || h.get('x-real-ip') || 'unknown';
  if (rateLimited(ip)) return { success: false, error: 'Изпратихте няколко отзива за кратко време. Опитайте пак след малко.' };

  try {
    await getAdminDb().collection('reviews').add({
      name,
      destination,
      text,
      rating,
      avatarId,
      isVisible: true,
      createdAt: FieldValue.serverTimestamp(),
    });
    return { success: true };
  } catch (error) {
    console.error('[submitSiteReview]', error);
    return { success: false, error: 'Отзивът не се публикува заради грешка при нас. Опитайте отново след малко.' };
  }
}
