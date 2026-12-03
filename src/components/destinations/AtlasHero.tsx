import Image from 'next/image';
import Link from 'next/link';
import { ArrowDown } from 'lucide-react';
import { InquiryButton } from '@/components/destination/DestinationInquiry';
import { focusRing, plural } from './types';
import { atlasMapPosition } from '@/lib/destinationAtlas';

// Фонът е истинската карта на Земята (public/globe/earth-blue-marble.webp — текстурата на глобуса от началната
// страница), затъмнена към тъмносиньото, а всяка държава, до която има екскурзии в момента, свети и пулсира на нея.
//
// Героят на /destinations: тъмносин, на цял екран. Вляво заглавие и бутони, вдясно разчупен колаж от снимки —
// различни размери, леко завъртени, застъпени, с бели рамки и етикети, а над тях пунктирен маршрут със самолетче.
// Снимките са от public/hero (готови размери при build) и етикетите описват точно какво има на тях. Всяка снимка
// води към своята държава, ако в момента има екскурзии до нея.

type Photo = {
  src: string; country: string; slug: string; label: string;
  // Позиция и размер в колажа — в проценти от кутията, за да се мащабира с екрана
  box: string; rotate: number; round?: boolean; pin?: string; mobile?: boolean; delay: number;
};

const PHOTOS: Photo[] = [
  { src: '/hero/mexico.webp', country: 'Мексико', slug: 'meksiko', label: 'Чичен Ица · Мексико', box: 'left-[0%] top-[60%] w-[30%] h-[34%]', rotate: 6, pin: 'left-[2%] top-[91%]', delay: 0.35 },
  { src: '/hero/peru2.jpg', country: 'Перу', slug: 'peru', label: 'Мачу Пикчу · 2430 м над морето', box: 'left-[14%] top-[8%] w-[44%] h-[64%] max-lg:left-[2%] max-lg:top-[6%] max-lg:w-[60%] max-lg:h-[72%]', rotate: -4, pin: 'left-[18%] top-[62%] max-lg:left-[4%] max-lg:top-[74%]', mobile: true, delay: 0.1 },
  { src: '/hero/china2.jpg', country: 'Китай', slug: 'kitay', label: 'Великата китайска стена', box: 'left-[62%] top-[0%] w-[35%] h-[46%] max-lg:left-[56%] max-lg:top-[0%] max-lg:w-[42%] max-lg:h-[52%]', rotate: 5, pin: 'left-[60%] top-[40%] max-lg:left-[46%] max-lg:top-[46%]', mobile: true, delay: 0.2 },
  { src: '/hero/australia3.jpg', country: 'Австралия', slug: 'avstraliya', label: 'Сидни · Операта', box: 'left-[56%] top-[50%] w-[41%] h-[34%]', rotate: -3, pin: 'left-[68%] top-[80%]', delay: 0.3 },
  { src: '/hero/singapore.webp', country: 'Сингапур', slug: 'singapur', label: 'Сингапур', box: 'left-[38%] top-[70%] w-[22%] aspect-square max-lg:left-[58%] max-lg:top-[58%] max-lg:w-[34%]', rotate: 0, round: true, mobile: true, delay: 0.4 },
];

export default function AtlasHero({ countries, tours, continents, available, pins }: { countries: number; tours: number; continents: number; available: Set<string>; pins: string[] }) {
  const lights = pins.map(name => ({ name, pos: atlasMapPosition(name) })).filter(p => p.pos);
  return (
    <section aria-labelledby="atlas-title" className="relative overflow-hidden bg-brand-dark text-white">
      {/* Картата на света, а нашите държави светят върху нея. Чисто украса — скрита от екранните четци.
          Кутията е 2:1 като картинката, затова светлинките (в проценти) стоят точно върху държавите. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-[42%] aspect-[2/1] w-[2600px] -translate-x-[44%] -translate-y-1/2 sm:w-[2400px] lg:top-[48%] lg:w-[max(112%,2000px)] lg:-translate-x-1/2">
          <Image src="/globe/earth-blue-marble.webp" alt="" fill sizes="(min-width: 1024px) 112vw, 2600px" className="object-fill" />
          {lights.map((p, i) => (
            <span
              key={p.name}
              className="atlas-pin absolute h-[7px] w-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-gold"
              style={{ left: `${p.pos!.x}%`, top: `${p.pos!.y}%`, animationDelay: `${(i * 0.37) % 4}s` }}
            />
          ))}
        </div>
        {/* Картата потъва в тъмносиньото: отляво под текста (отгоре на телефон) и към долния край, където започва
            филтърът — така текстът се чете, а снимката не спори с колажа */}
        <div className="absolute inset-0 bg-gradient-to-b from-brand-dark/60 via-brand-dark/30 to-brand-dark/90 lg:bg-gradient-to-r lg:from-brand-dark/90 lg:via-brand-dark/35 lg:to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-brand-dark to-transparent" />
      </div>

      {/* Меко златно сияние зад колажа */}
      <div aria-hidden="true" className="pointer-events-none absolute -right-40 top-10 h-[900px] w-[900px] rounded-full bg-[radial-gradient(circle,rgba(212,175,55,0.26),rgba(212,175,55,0)_65%)]" />

      <div className="relative mx-auto grid max-w-[1600px] gap-12 px-5 pb-16 pt-[112px] sm:px-6 md:pt-[140px] lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-center lg:gap-6 lg:pb-24 xl:px-10">
        <div className="hero-enter">
          <nav aria-label="Навигационна пътека" className="mb-6">
            <ol className="flex items-center gap-2.5 text-[14px] text-white/60">
              <li><Link href="/" className={`rounded-sm hover:text-white ${focusRing}`}>Начало</Link></li>
              <li aria-hidden="true">/</li>
              <li aria-current="page" className="text-white/85">Дестинации</li>
            </ol>
          </nav>
          <p className="inline-flex items-center gap-2 rounded-full border border-brand-gold/35 bg-brand-gold/10 px-4 py-2 text-[11px] font-black uppercase tracking-[0.14em] text-brand-gold">
            <span aria-hidden="true">✦</span>
            {plural(countries, 'държава', 'държави')} · {plural(continents, 'континент', 'континента')} · {plural(tours, 'групова екскурзия', 'групови екскурзии')}
          </p>
          <h1 id="atlas-title" className="mt-7 font-serif text-[clamp(64px,9vw,128px)] font-normal italic leading-[0.96] tracking-[-0.01em]">
            Светът,<br />подбран<br /><span className="text-brand-gold">лично.</span>
          </h1>
          <p className="mt-7 max-w-[520px] text-[17px] leading-[1.6] text-white/75 md:text-[19px]">
            Групови екскурзии с водач до {plural(countries, 'държава', 'държави')} на {plural(continents, 'континент', 'континента')}.
            Изберете снимка — или оставете любопитството да ви води.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <a href="#atlas" className={`poli-card inline-flex min-h-[54px] items-center gap-2.5 rounded-2xl px-7 text-[13px] font-black uppercase tracking-[0.12em] text-brand-dark shadow-[0_10px_30px_-10px_rgba(212,175,55,0.6)] ${focusRing}`}>
              Разгледайте атласа <ArrowDown size={16} strokeWidth={2.4} aria-hidden="true" />
            </a>
            <InquiryButton className={`inline-flex min-h-[54px] items-center rounded-2xl border-[1.5px] border-white/35 px-6 text-[14px] font-bold text-white transition-colors hover:bg-white/10 ${focusRing}`}>
              Не знаете къде? Пишете ни
            </InquiryButton>
          </div>
        </div>

        {/* Колажът */}
        <div className="relative mx-auto h-[400px] w-full max-w-[560px] sm:h-[480px] lg:h-[620px] lg:max-w-none xl:h-[680px]">
          {/* Пунктирният маршрут със самолетчето */}
          <svg aria-hidden="true" viewBox="0 0 900 300" className="pointer-events-none absolute -left-[10%] -top-[6%] hidden w-[120%] lg:block" fill="none">
            <path d="M0 260 C 180 40 420 0 640 120 C 760 190 820 300 900 260" stroke="#d4af37" strokeOpacity="0.7" strokeWidth="2" strokeDasharray="2 10" strokeLinecap="round" />
          </svg>
          {PHOTOS.map(p => {
            const linked = available.has(p.slug);
            const cls = `hero-enter group absolute block overflow-hidden border-[5px] border-white/90 bg-white/10 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.6)] md:border-[6px] ${p.round ? 'rounded-full' : 'rounded-[22px] md:rounded-[26px]'} ${p.box} ${p.mobile ? '' : 'max-lg:hidden'}`;
            const style = { rotate: `${p.rotate}deg`, animationDelay: `${p.delay}s` };
            const img = <Image src={p.src} alt={linked ? '' : p.label} fill sizes="(min-width: 1024px) 30vw, 60vw" priority={p.delay <= 0.2} className="object-cover transition-transform duration-700 group-hover:scale-105" />;
            return (
              <div key={p.slug} className="contents">
                {linked ? (
                  <Link href={`/destinations/${p.slug}`} aria-label={`${p.country} — ${p.label}`} className={`${cls} ${focusRing}`} style={style}>{img}</Link>
                ) : (
                  <span className={cls} style={style}>{img}</span>
                )}
                {p.pin && (
                  <span
                    aria-hidden="true"
                    className={`hero-enter pointer-events-none absolute inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-white px-3.5 py-2 text-[12px] font-bold text-brand-dark shadow-[0_8px_20px_-6px_rgba(0,0,0,0.35)] md:text-[13px] ${p.pin} ${p.mobile ? '' : 'max-lg:hidden'}`}
                    style={{ rotate: `${p.rotate}deg`, animationDelay: `${p.delay + 0.15}s` }}
                  >
                    <span className="h-2 w-2 rounded-full bg-brand-gold" /> {p.label}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
