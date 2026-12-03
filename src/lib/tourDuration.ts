import type { ITour } from '@/types';

// Продължителността на тура с думи: „16 дни / 13 нощувки“. От durationDays/nights (числа от формата или
// скрейпъра); ако ги няма — свободният текст duration; ако и него няма — null (тогава не показваме нищо).
export function tourDurationLabel(tour: Pick<ITour, 'durationDays' | 'nights' | 'duration'>): string | null {
  const days = Number(tour.durationDays) || 0;
  const nights = Number(tour.nights) || 0;
  const d = days ? `${days} ${days === 1 ? 'ден' : 'дни'}` : '';
  const n = nights ? `${nights} ${nights === 1 ? 'нощувка' : 'нощувки'}` : '';
  if (d || n) return [d, n].filter(Boolean).join(' / ');
  const text = String(tour.duration ?? '').trim();
  return text || null;
}
