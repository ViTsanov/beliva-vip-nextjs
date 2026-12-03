// Подредбата на мозайката в една глава на /destinations — чисти функции, без React.
//
// Броят държави на континент се мени с туровете, затова позициите не са нарисувани на ръка, а се смятат:
//  - На широк екран (xl, ≥1280px) — решетка от 12 колони с редове по 300px. Първите четири клетки са „блок“:
//    голяма снимка (7 колони × 2 реда), висока (3 × 2) и две малки (2 × 1) една над друга; после редове по три
//    клетки с различни ширини (4+3+5, 3+4+5, 5+4+3). Всеки ред е точно 12 колони — няма дупки.
//  - На по-тесни екрани — 2 колони: първата клетка е голяма (през двете колони), историите също са широки,
//    останалите са по една колона.
//  - „Разчупеното“: някои клетки са с отстъп отгоре (mt-*). Отстъпът е ВЪТРЕ в клетката (картата става по-ниска),
//    затова никога не застъпва съседния ред.

export type Span = { cs: number; rs: number };

export function wideSlots(n: number): Span[] {
  if (n <= 0) return [];
  if (n === 1) return [{ cs: 12, rs: 1 }];
  if (n === 2) return [{ cs: 7, rs: 2 }, { cs: 5, rs: 2 }];
  if (n === 3) return [{ cs: 6, rs: 2 }, { cs: 6, rs: 1 }, { cs: 6, rs: 1 }];
  // 4 клетки: без високата тясна (3×2) — в нея история или факт изглеждат празни
  if (n === 4) return [{ cs: 6, rs: 2 }, { cs: 6, rs: 1 }, { cs: 3, rs: 1 }, { cs: 3, rs: 1 }];
  const slots: Span[] = [{ cs: 7, rs: 2 }, { cs: 3, rs: 2 }, { cs: 2, rs: 1 }, { cs: 2, rs: 1 }];
  const rows: number[][] = [[4, 3, 5], [3, 4, 5], [5, 4, 3]];
  let rem = n - 4;
  let r = 0;
  while (rem >= 3) {
    rows[r % rows.length].forEach(cs => slots.push({ cs, rs: 1 }));
    rem -= 3; r++;
  }
  if (rem === 2) slots.push({ cs: 7, rs: 1 }, { cs: 5, rs: 1 });
  if (rem === 1) slots.push({ cs: 12, rs: 1 });
  return slots;
}

// Отстъпите на широк екран — по позиция в подредбата (като в дизайна във Figma)
export function wideInset(index: number, n: number): 0 | 1 | 2 | 3 {
  if (n < 4) return index === 1 ? 2 : 0;
  if (index < 4) return ([0, 2, 0, 2] as const)[index];
  return ([0, 1, 3] as const)[(index - 4) % 3];
}

export type CellKind = 'country' | 'fact' | 'story';

/**
 * Разпределя клетките: държавите по важност (най-много екскурзии → най-голямата клетка), фактите — в тесните
 * клетки (до 3 колони), историите — в средните (4–7 колони, един ред). Връща реда на клетките в решетката.
 */
export function assignSlots(countries: number, facts: number, stories: number) {
  const total = countries + facts + stories;
  const slots = wideSlots(total);
  const kinds: (CellKind | null)[] = slots.map(() => null);
  const take = (ok: (s: Span, i: number) => boolean) => {
    const i = slots.findIndex((s, idx) => idx > 0 && kinds[idx] === null && ok(s, idx));
    return i;
  };
  for (let k = 0; k < stories; k++) {
    let i = take(s => s.cs >= 4 && s.cs <= 7 && s.rs === 1);
    if (i < 0) i = take(s => s.rs === 1 && s.cs >= 3);
    if (i < 0) i = take(() => true);
    if (i >= 0) kinds[i] = 'story';
  }
  for (let k = 0; k < facts; k++) {
    // Фактът е кратък — в ниска клетка (във висока изглеждаше празен). Най-добре 3 колони: в 2 колони
    // числото и текстът не се събираха, а в 4–5 изглежда разредено.
    let i = take(s => s.cs === 3 && s.rs === 1);
    if (i < 0) i = take(s => s.cs >= 4 && s.cs <= 5 && s.rs === 1);
    if (i < 0) i = take(s => s.rs === 1);
    if (i < 0) i = take(() => true);
    if (i >= 0) kinds[i] = 'fact';
  }
  return slots.map((s, i) => ({ ...s, kind: (kinds[i] ?? 'country') as CellKind, inset: wideInset(i, total) }));
}

// Класовете трябва да са изписани изцяло — Tailwind намира само цели имена в кода
export const XL_COL: Record<number, string> = {
  2: 'xl:col-span-2', 3: 'xl:col-span-3', 4: 'xl:col-span-4', 5: 'xl:col-span-5', 6: 'xl:col-span-6', 7: 'xl:col-span-7', 12: 'xl:col-span-12',
};
export const XL_ROW: Record<number, string> = { 1: 'xl:row-span-1', 2: 'xl:row-span-2' };
export const XL_INSET = ['xl:mt-0', 'xl:mt-6', 'xl:mt-12', 'xl:mt-16'] as const;
