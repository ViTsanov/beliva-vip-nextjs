// Етикетите за комбинация на картата на екскурзията („Мъж за комбинация“ / „Жена за комбинация“) и
// разпознаването им в заглавието при туроператора (SourceCheckPanel).
//
// В базата полето е tour.roomCombo. По-старите записи са „Търсим мъж за комбинация“ — разпознаваме и тях.

export type ComboKind = 'man' | 'woman';

export const COMBO_LABEL: Record<ComboKind, string> = {
  man: 'Мъж за комбинация',
  woman: 'Жена за комбинация',
};

/** Мъж/жена за комбинация от стойността на roomCombo (или null, ако е друг етикет / празно). */
export function comboKind(roomCombo?: string | null): ComboKind | null {
  const v = String(roomCombo || '').toLowerCase();
  if (!v.includes('комбинац')) return null;
  if (/жен/.test(v)) return 'woman';
  if (/мъж/.test(v)) return 'man';
  return null;
}

/** Текстът на етикета на картата: „Мъж за комбинация“, „Жена за комбинация“ или стойността както е. */
export function roomComboLabel(roomCombo?: string | null): string {
  const kind = comboKind(roomCombo);
  return kind ? COMBO_LABEL[kind] : String(roomCombo || '').trim();
}

/** Какво пише в заглавието на туроператора: оформена група и/или търси мъж/жена за комбинация. */
export function labelsInSourceTitle(title?: string | null): { confirmed: boolean; combo: ComboKind | null } {
  const t = String(title || '').toLowerCase().replace(/\s+/g, ' ');
  return {
    confirmed: /оформена група|група(та)? е оформена|потвърдена група/.test(t),
    combo: /жена за комбинация/.test(t) ? 'woman' : /мъж за комбинация/.test(t) ? 'man' : null,
  };
}
