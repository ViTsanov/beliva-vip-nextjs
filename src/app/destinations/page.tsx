import type { Metadata } from 'next';
import { shareMetadata } from '@/lib/shareMeta';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { getActiveTours } from '@/services/tourService';
import { slugify } from '@/lib/admin-helpers';
import { COUNTRY_TO_CONTINENT } from '@/lib/constants';
import { formatPrice } from '@/lib/formatPrice';
import { isOperatorHotlink } from '@/lib/operatorImageDomains';
import { fetchAllMedia, findCountryHeroImage } from '@/lib/media-helpers';
import { normalizeTourDates } from '@/lib/tourDates';
import { currentPrice } from '@/lib/promo';
import { ATLAS_RIBBON } from '@/lib/destinationAtlas';
import type { ITour } from '@/types';
import JsonLd from '@/components/JsonLd';
import { DestinationInquiryHost, InquiryButton } from '@/components/destination/DestinationInquiry';
import { ContourLines, PalmSilhouette } from '@/components/decor/TravelDecor';
import AtlasHero from '@/components/destinations/AtlasHero';
import AtlasFilter from '@/components/destinations/AtlasFilter';
import AtlasChapter from '@/components/destinations/AtlasChapter';
import FactsRibbon from '@/components/destinations/FactsRibbon';
import PoliBand from '@/components/destinations/PoliBand';
import { focusRing, type AtlasCountry } from '@/components/destinations/types';

// Hub страница „Всички дестинации“ — „Атласът“: тъмносин герой с колаж от снимки, лента с континентите и по една
// глава за всеки континент (в неговия цвят, със силует), в която държавите са разчупена мозайка от снимки с различни
// размери, а между тях — любопитни факти и кратки истории (src/lib/destinationAtlas.ts). Накрая — златната секция с
// пътуванията, водени от Поли. Обикновени (server-rendered) линкове към всяка страница на дестинация са важни и за
// Google; линковете към всеки тур са в каталога на началната страница и в sitemap. Дизайнът е от Figma (декември 2026).
export const revalidate = 3600;

const SITE_URL = 'https://belivavip.bg';
const POLI = 'Водена от ПОЛИ';

export const metadata: Metadata = {
  title: { absolute: 'Дестинации – екскурзии по държави | Beliva VIP Tour' },
  description:
    'Всички дестинации на Beliva VIP Tour на едно място: групови екскурзии с водач по държави и континенти – дати, цени и програми.',
  alternates: { canonical: `${SITE_URL}/destinations` },
  ...shareMetadata({
    path: '/destinations',
    title: 'Дестинации – екскурзии по държави | Beliva VIP Tour',
    description: 'Групови екскурзии с водач по държави и континенти.',
  }),
};

// Континентите — ред, име, цвят на фона (bg), по-тъмен тон за силуета (ink) и силует
const CONTINENTS: { key: string; name: string; bg: string; ink: string; shape: string }[] = [
  { key: 'Азия', name: 'Азия', bg: '#fbeadf', ink: '#c0623a', shape: '/assets/continents/asia_tr.png' },
  { key: 'Европа', name: 'Европа', bg: '#e6edf8', ink: '#47679f', shape: '/assets/continents/europe_tr.png' },
  { key: 'Африка', name: 'Африка', bg: '#f7ecd2', ink: '#b07d1c', shape: '/assets/continents/africa_tr.png' },
  { key: 'Северна Америка', name: 'Северна Америка', bg: '#e1eff4', ink: '#2c7a95', shape: '/assets/continents/north_america_tr.png' },
  { key: 'Южна Америка', name: 'Южна Америка', bg: '#e4f1e6', ink: '#3c8a5a', shape: '/assets/continents/south_america_tr.png' },
  // „Австралия“ е и държава — като континент я пишем „Австралия и Океания“, за да не се бъркат
  { key: 'Австралия', name: 'Австралия и Океания', bg: '#eee8f6', ink: '#7f5aa6', shape: '/assets/continents/australia_tr.png' },
  { key: 'Други', name: 'Други дестинации', bg: '#eef1f4', ink: '#64748b', shape: '/assets/continents/europe_tr.png' },
];

const MONTHS = ['януари', 'февруари', 'март', 'април', 'май', 'юни', 'юли', 'август', 'септември', 'октомври', 'ноември', 'декември'];

const tourCountries = (tour: ITour): string[] =>
  Array.isArray(tour.country)
    ? tour.country.filter(Boolean)
    : typeof tour.country === 'string'
      ? tour.country.split(',').map((c) => c.trim()).filter(Boolean)
      : [];

const priceOf = (tour: ITour) => currentPrice(tour);
const priceNumber = (raw: string): number => {
  const n = parseFloat(raw.replace(/[^\d.]/g, ''));
  return Number.isFinite(n) ? n : Infinity;
};

// „2027-03-16“ → „16 март 2027“
const longDate = (iso: string) => {
  const [y, m, d] = iso.split('-');
  return `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}`;
};



type Country = AtlasCountry;

export default async function DestinationsPage() {
  const [tours, allMedia] = await Promise.all([getActiveTours(), fetchAllMedia()]);
  const today = new Date().toISOString().split('T')[0];

  // Групираме по държава (тур с няколко държави влиза във всяка от тях)
  const byCountry = new Map<string, ITour[]>();
  tours.forEach((tour) => {
    tourCountries(tour).forEach((name) => byCountry.set(name, [...(byCountry.get(name) || []), tour]));
  });

  // Държавите по континенти; пазим и самите турове, за да преброим екскурзиите на континента без повторения
  const byContinent = new Map<string, { countries: Country[]; tourIds: Set<string> }>();
  byCountry.forEach((list, name) => {
    const cheapest = [...list].sort((a, b) => priceNumber(priceOf(a)) - priceNumber(priceOf(b)))[0];
    const next = normalizeTourDates(list.flatMap((t) => [...(t.dates || []), t.date])).find((d) => d >= today);
    const continent = COUNTRY_TO_CONTINENT[name] || list[0]?.continent || 'Други';
    const key = CONTINENTS.some((c) => c.key === continent) ? continent : 'Други';
    const entry = byContinent.get(key) || { countries: [], tourIds: new Set<string>() };
    list.forEach((t) => entry.tourIds.add(t.id));
    entry.countries.push({
      slug: slugify(name),
      name,
      // Снимка: „<Държава> hero“ от Media Library, иначе първата снимка от неин тур
      img: findCountryHeroImage(allMedia, name) || list.map((t) => t.img).find((img) => img && !isOperatorHotlink(img)) || null,
      tours: list.length,
      price: cheapest && priceNumber(priceOf(cheapest)) !== Infinity ? formatPrice(priceOf(cheapest)) : null,
      nextDeparture: next ? longDate(next) : null,
      poli: list.some((t) => t.categories?.includes(POLI)),
    });
    byContinent.set(key, entry);
  });

  const continents = CONTINENTS
    .filter((c) => byContinent.has(c.key))
    .map((c) => {
      const { countries, tourIds } = byContinent.get(c.key)!;
      return {
        ...c,
        id: slugify(c.key),
        tours: tourIds.size,
        countries: countries.sort((a, b) => b.tours - a.tours || a.name.localeCompare(b.name, 'bg')),
      };
    });

  const allCountries = continents.flatMap((c) => c.countries);
  // Златната секция „Водени от Поли“: държавите с поне една екскурзия, водена от нея — най-много екскурзии първо
  const poliCountries = allCountries.filter((c) => c.poli).sort((a, b) => b.tours - a.tours || a.name.localeCompare(b.name, 'bg'));
  // Лентата с факти: само за държави, до които в момента има екскурзии
  const names = new Set(allCountries.map((c) => c.name));
  const ribbon = ATLAS_RIBBON.filter((f) => names.has(f.country)).map((f) => f.text);
  // Средата на главите — там стои лентата с факти
  const ribbonAfter = Math.max(0, Math.ceil(continents.length / 2) - 1);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Дестинации – Beliva VIP Tour',
    url: `${SITE_URL}/destinations`,
    numberOfItems: byCountry.size,
    itemListElement: continents.flatMap((c) => c.countries).map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: `Екскурзии до ${c.name}`,
      url: `${SITE_URL}/destinations/${c.slug}`,
    })),
  };

  // Обвивката е <div>, не <main>: LayoutWrapper вече слага <main> около всяка страница, а <main> в <main> е невалиден HTML.
  return (
    <div className="min-h-screen bg-[#fbf8f3] text-brand-dark">
      <JsonLd data={jsonLd} />
      <DestinationInquiryHost country="" />

      <AtlasHero
        countries={byCountry.size}
        tours={tours.length}
        continents={continents.filter((c) => c.key !== 'Други').length}
        available={new Set(allCountries.map((c) => c.slug))}
        pins={allCountries.map((c) => c.name)}
      />

      {continents.length > 1 && (
        <AtlasFilter
          items={continents.map((c) => ({ id: c.id, name: c.name, count: c.countries.length, ink: c.ink }))}
          total={byCountry.size}
          poliCount={poliCountries.length}
        />
      )}

      {/* Главите — по една за континент; лентата с факти е по средата */}
      <div id="atlas" className="scroll-mt-36 pb-16 md:pb-24">
        {continents.map((continent, i) => (
          <div key={continent.id} className="pb-12 md:pb-20">
            <AtlasChapter continent={continent} index={i} />
            {i === ribbonAfter && continents.length > 1 && <FactsRibbon facts={ribbon} />}
          </div>
        ))}
        {continents.length === 0 && (
          <p className="mx-auto max-w-[900px] rounded-3xl bg-white p-10 text-center text-lg text-slate-600">В момента няма публикувани екскурзии.</p>
        )}
      </div>

      <PoliBand countries={poliCountries} />

      {/* Край на страницата — тъмна, заоблена и стига под ъглите на футъра (-mb-12), като на страницата на държава */}
      <section aria-labelledby="dest-close-title" className="relative -mb-12 overflow-hidden rounded-t-[48px] bg-brand-dark pb-[calc(88px+3rem)] pt-20 text-white md:pt-24">
        {/* Палма и изохипси на фона — същият мотив като тъмната лента „Топ 3“ на началната страница */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <ContourLines className="absolute -right-24 -top-28 w-80 text-white/10 md:w-[460px]" />
          {/* bottom-12: долните 48px на секцията са под футъра — палмата „стъпва“ точно на ръба му */}
          <PalmSilhouette className="absolute -left-10 bottom-12 w-40 text-white/10 md:w-64" />
        </div>
        <div className="relative mx-auto grid max-w-[1600px] grid-cols-1 items-end gap-8 px-6 lg:px-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16">
          <div>
            <h2 id="dest-close-title" className="font-serif text-[clamp(32px,4vw,52px)] font-normal italic leading-[1.08] [text-wrap:balance]">
              Не знаете откъде да започнете?
            </h2>
            <p className="mt-5 max-w-[540px] text-[17px] leading-[1.7] text-white/80">
              Напишете ни кога искате да пътувате и какво ви привлича, и ще ви предложим подходящите екскурзии. Или
              разгледайте всички оферти с филтри по месец, континент и тип пътуване.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <InquiryButton className={`inline-flex min-h-[52px] items-center gap-2.5 rounded-full bg-brand-gold px-[26px] text-[15px] font-bold text-brand-dark transition-colors hover:bg-[#e6c65c] ${focusRing}`}>
              Направи запитване
              <ArrowRight size={17} strokeWidth={2.2} aria-hidden="true" />
            </InquiryButton>
            <Link
              href="/#tours-grid"
              className={`inline-flex min-h-[52px] items-center gap-2.5 rounded-full border border-white/45 px-6 text-[15px] font-semibold text-white transition-colors hover:bg-white/15 ${focusRing}`}
            >
              Всички оферти с филтри
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
