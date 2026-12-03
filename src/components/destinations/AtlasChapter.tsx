import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Star } from 'lucide-react';
import ContinentShape from '@/components/destination/ContinentShape';
import { ATLAS_FACTS, ATLAS_STORIES, type AtlasFact, type AtlasStory } from '@/lib/destinationAtlas';
import { assignSlots, XL_COL, XL_INSET, XL_ROW } from './atlasLayout';
import { focusRing, plural, type AtlasContinent, type AtlasCountry } from './types';

// Една глава от „Атласа“ — континент: заглавна част в цвета му (голям номер, силует, кратко въведение) и под нея
// разчупена мозайка от снимки на държавите, между които има любопитни факти и кратки истории.

const INTROS: Record<string, string> = {
  'Азия': 'От храмовете на Киото до небостъргачите на Сингапур.',
  'Африка': 'Сафари, водопади и най-южният нос на континента.',
  'Европа': 'Класически маршрути из Стария континент.',
  'Северна Америка': 'Мегаполиси, каньони, маите и карибските плажове.',
  'Южна Америка': 'От Мачу Пикчу до водопадите Игуасу и солената пустиня Уюни.',
  'Австралия': 'Сидни, фиордите на Нова Зеландия и лагуните на Френска Полинезия.',
};

type Cell =
  | { kind: 'country'; country: AtlasCountry }
  | { kind: 'fact'; fact: AtlasFact; country: AtlasCountry }
  | { kind: 'story'; story: AtlasStory; country: AtlasCountry };

export default function AtlasChapter({ continent, index }: { continent: AtlasContinent; index: number }) {
  const { countries } = continent;
  const byName = new Map(countries.map(c => [c.name, c]));

  // Колко добавки между снимките: повече за големите континенти, поне една
  const room = countries.length >= 8 ? 3 : countries.length >= 4 ? 2 : 1;
  const stories = ATLAS_STORIES
    .map(story => ({ story, country: story.countries.map(n => byName.get(n)).find(Boolean) }))
    .filter((s): s is { story: AtlasStory; country: AtlasCountry } => !!s.country)
    .slice(0, Math.min(1, room));
  const facts = ATLAS_FACTS
    .filter(f => byName.has(f.country))
    .map(fact => ({ fact, country: byName.get(fact.country)! }))
    .slice(0, room - stories.length);

  const slots = assignSlots(countries.length, facts.length, stories.length);
  const queue = { country: [...countries], fact: [...facts], story: [...stories] };
  const cells: Cell[] = slots.map(s =>
    s.kind === 'fact' ? { kind: 'fact', ...queue.fact.shift()! }
      : s.kind === 'story' ? { kind: 'story', ...queue.story.shift()! }
        : { kind: 'country', country: queue.country.shift()! });

  // Телефон: при нечетен брой малки (по една колона) клетки последната остава сама в реда —
  // тогава я правим широка, за да няма празно място вдясно
  const singles = cells.filter((c, i) => i > 0 && c.kind !== 'story').length;
  let smallIndex = 0; // за отстъпа на дясната колона на телефон
  let factIndex = 0; // фактите се редуват: светъл, тъмен, светъл…
  return (
    <section id={continent.id} aria-labelledby={`${continent.id}-title`} className="relative scroll-mt-36">
      {/* Цветната ивица отгоре — мозайката „влиза“ в нея */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[300px] md:h-[360px] xl:h-[420px]" style={{ backgroundColor: continent.bg }} />

      <div className="relative mx-auto max-w-[1600px] px-4 pt-10 sm:px-6 md:pt-14 xl:px-10">
        <header className="relative grid gap-5 pb-8 md:grid-cols-[minmax(0,1fr)_minmax(0,440px)] md:items-end md:pb-12">
          <div className="relative">
            <span aria-hidden="true" className="pointer-events-none absolute -left-2 -top-8 select-none font-display text-[96px] font-semibold leading-none md:-top-12 md:text-[150px]" style={{ color: continent.ink, opacity: 0.16 }}>
              {String(index + 1).padStart(2, '0')}
            </span>
            <p className="relative pt-12 text-[12px] font-black uppercase tracking-[0.18em] md:pt-20" style={{ color: continent.ink }}>
              {plural(countries.length, 'държава', 'държави')} · {plural(continent.tours, 'екскурзия', 'екскурзии')}
            </p>
            <h2 id={`${continent.id}-title`} className="relative mt-2 font-serif text-[clamp(52px,7vw,96px)] font-normal italic leading-[1] text-brand-dark">
              {continent.name}
            </h2>
          </div>
          <div className="relative flex items-end gap-6 md:block">
            <ContinentShape src={continent.shape} color={continent.ink} className="hidden h-36 w-44 opacity-25 md:absolute md:-top-44 md:right-0 md:block xl:h-48 xl:w-60" />
            {INTROS[continent.key] && <p className="text-[17px] leading-[1.6] text-brand-dark/75">{INTROS[continent.key]}</p>}
          </div>
        </header>

        {/* Мозайката: 2 колони на телефон/таблет, 12 на широк екран (виж atlasLayout.ts) */}
        <ul className="grid grid-flow-row-dense grid-cols-2 gap-3 [grid-auto-rows:140px] md:gap-4 md:[grid-auto-rows:170px] xl:grid-cols-12 xl:[grid-auto-rows:300px]">
          {cells.map((cell, i) => {
            const slot = slots[i];
            const first = i === 0;
            const lastOdd = singles % 2 === 1 && i === cells.length - 1 && cell.kind !== 'story';
            const wideMobile = first || cell.kind === 'story' || lastOdd;
            // Телефон: първата — през двете колони и 3 реда; историите — широки; останалите — по една колона,
            // като всяка втора е с отстъп отгоре (разместени колони)
            const mobile = first ? 'col-span-2 row-span-3' : wideMobile ? 'col-span-2 row-span-2' : `col-span-1 row-span-2 ${smallIndex++ % 2 === 1 ? 'mt-8' : ''}`;
            const xl = `${XL_COL[slot.cs]} ${XL_ROW[slot.rs]} ${XL_INSET[slot.inset]}`;
            const narrow = slot.cs <= 2;
            return (
              <li key={i} className={`${mobile} ${xl} min-h-0`}>
                {cell.kind === 'country' && <CountryTile country={cell.country} big={first} cs={slot.cs} narrow={narrow} />}
                {cell.kind === 'fact' && <FactCard fact={cell.fact} country={cell.country} light={factIndex++ % 2 === 0} ink={continent.ink} narrow={narrow} />}
                {cell.kind === 'story' && <StoryCard story={cell.story} country={cell.country} />}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

// ─────────────────────────── Клетките ───────────────────────────

// Размерът на името според ширината на клетката на широк екран
const NAME_XL: Record<number, string> = { 2: 'xl:text-[28px]', 3: 'xl:text-[34px]', 4: 'xl:text-[42px]', 5: 'xl:text-[44px]', 6: 'xl:text-[52px]', 7: 'xl:text-[68px]', 12: 'xl:text-[60px]' };

function CountryTile({ country, big, cs, narrow }: { country: AtlasCountry; big: boolean; cs: number; narrow: boolean }) {
  // Неразделящи интервали: „от 3804 €“ не се пренася на части в тясна плочка
  const meta = [plural(country.tours, 'екскурзия', 'екскурзии'), country.price && `от\u00a0${country.price.replace(/\s/g, '\u00a0')}`].filter(Boolean).join(' · ');
  return (
    <Link
      href={`/destinations/${country.slug}`}
      className={`group relative flex h-full flex-col justify-end overflow-hidden rounded-[22px] bg-brand-dark text-white shadow-[0_14px_30px_-18px_rgba(15,23,42,0.55)] md:rounded-[28px] ${focusRing}`}
    >
      {country.img && (
        <Image
          src={country.img}
          alt=""
          fill
          sizes={big ? '(min-width: 1280px) 58vw, 100vw' : `(min-width: 1280px) ${Math.round((cs / 12) * 100)}vw, 50vw`}
          className="object-cover transition-transform duration-700 group-hover:scale-105"
        />
      )}
      <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-brand-dark/0 from-35% to-brand-dark/90" />
      {country.poli && (
        <span className="poli-card absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.08em] text-brand-dark md:left-5 md:top-5 md:px-3 md:py-1.5 md:text-[11px]">
          <Star size={11} aria-hidden="true" className="fill-brand-dark" /> Водена от Поли
        </span>
      )}
      <span className={`relative block p-4 md:p-6 ${narrow ? 'xl:p-5' : 'xl:p-7 xl:pr-20'}`}>
        <span className="block text-[10px] font-bold uppercase tracking-[0.1em] text-[#f5e09e] md:text-[12px]">{meta}</span>
        <span className={`mt-1 block font-serif italic leading-[1.05] ${big ? 'text-[40px] md:text-[56px]' : 'text-[26px] md:text-[34px]'} ${NAME_XL[cs] || ''}`}>
          {country.name}
        </span>
        {country.nextDeparture && (
          <span className={`mt-1.5 block text-[12px] font-medium text-white/85 md:text-[13px] ${big ? '' : 'hidden md:block'}`}>
            Следващо: {country.nextDeparture}
          </span>
        )}
      </span>
      <span
        aria-hidden="true"
        className={`absolute bottom-6 right-6 h-12 w-12 items-center justify-center rounded-full bg-white text-brand-dark transition-transform group-hover:translate-x-1 ${big ? 'hidden md:flex' : 'hidden'} ${narrow ? '' : 'xl:flex'}`}
      >
        <ArrowRight size={20} strokeWidth={2.2} />
      </span>
    </Link>
  );
}

// Светлият вариант е БЯЛ с цветна черта отгоре, а не в цвета на континента: картата често стои върху цветната
// ивица на главата и в същия цвят горната ѝ половина се сливаше с фона („Знаете ли, че…“ висеше във въздуха).
function FactCard({ fact, country, light, ink, narrow }: { fact: AtlasFact; country: AtlasCountry; light: boolean; ink: string; narrow: boolean }) {
  return (
    <Link
      href={`/destinations/${country.slug}`}
      style={light ? { borderTopColor: ink } : undefined}
      className={`group flex h-full flex-col justify-center gap-4 overflow-hidden rounded-[22px] p-4 md:rounded-[28px] md:p-6 ${narrow ? 'xl:p-5' : 'xl:p-7'} ${light ? 'border-t-4 bg-white text-brand-dark shadow-[0_10px_30px_-12px_rgba(15,23,42,0.25)] ring-1 ring-black/5' : 'bg-brand-dark text-white'} ${focusRing}`}
    >
      <span className={`text-[10px] font-black uppercase tracking-[0.16em] md:text-[11px] ${light ? '' : 'text-brand-gold'}`} style={light ? { color: ink } : undefined}>
        {fact.eyebrow || 'Знаете ли, че…'}
      </span>
      <span className="block">
        <span className={`block font-display text-[26px] font-semibold leading-[1.1] md:text-[32px] ${narrow ? 'xl:text-[28px]' : 'xl:text-[36px]'} ${light ? '' : 'text-brand-gold'}`} style={light ? { color: ink } : undefined}>
          {fact.num}
        </span>
        <span className={`mt-2 block text-[13px] leading-[1.45] md:text-[15px] ${narrow ? 'xl:text-[14px]' : ''} ${light ? 'text-brand-dark/75' : 'text-white/80'}`}>{fact.label}</span>
      </span>
    </Link>
  );
}

function StoryCard({ story, country }: { story: AtlasStory; country: AtlasCountry }) {
  return (
    <Link
      href={`/destinations/${country.slug}`}
      className={`group flex h-full flex-col justify-center overflow-hidden rounded-[22px] p-5 text-brand-dark xl:justify-start md:rounded-[28px] md:p-7 xl:p-8 ${story.gold ? 'poli-card' : 'bg-brand-cream'} ${focusRing}`}
    >
      <span className="text-[10px] font-black uppercase tracking-[0.16em] text-brand-goldDeep md:text-[11px]">
        {story.eyebrow}{story.gold && country.poli ? ' · водена от Поли' : ''}
      </span>
      <span className="mt-2 block font-serif text-[26px] italic leading-[1.1] md:text-[32px]">{story.title}</span>
      <span className="mt-2 block text-[14px] leading-[1.55] text-brand-dark/80 md:text-[15px]">{story.body}</span>
      <span className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-bold xl:mt-auto xl:pt-3 underline decoration-brand-gold decoration-2 underline-offset-4">
        {plural(country.tours, 'екскурзия', 'екскурзии')}{country.price ? ` · от ${country.price}` : ''}
        <ArrowRight size={14} aria-hidden="true" className="transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}
