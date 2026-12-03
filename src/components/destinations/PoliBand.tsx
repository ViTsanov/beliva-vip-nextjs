import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Star } from 'lucide-react';
import { focusRing, plural, type AtlasCountry } from './types';

// „Водени лично от Поли“ — златната секция със същия фон и отблясък като картите на нейните екскурзии
// (.poli-card / .poli-shine в globals.css): две нейни снимки от пътувания, броят на дестинациите и линк към тях.
export default function PoliBand({ countries }: { countries: AtlasCountry[] }) {
  if (countries.length === 0) return null;
  return (
    <section id="poli" aria-labelledby="poli-title" className="poli-card relative scroll-mt-36 overflow-hidden">
      <span aria-hidden="true" className="poli-shine" />
      <div className="relative mx-auto grid max-w-[1600px] items-center gap-12 px-5 py-16 sm:px-6 md:py-24 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] xl:px-10">
        <figure className="relative mx-auto h-[380px] w-full max-w-[460px] md:h-[520px]">
          <span className="absolute left-[2%] top-0 block h-[78%] w-[66%] rotate-[4deg] overflow-hidden rounded-[24px] border-[6px] border-white shadow-[0_24px_50px_-20px_rgba(0,0,0,0.45)] md:border-8">
            <Image src="/guides/poly-8.jpg" alt="Поли на Великденския остров" fill sizes="(min-width: 1024px) 320px, 66vw" className="object-cover" />
          </span>
          <span className="absolute bottom-[4%] right-0 block h-[56%] w-[48%] -rotate-[5deg] overflow-hidden rounded-[22px] border-[6px] border-white shadow-[0_24px_50px_-20px_rgba(0,0,0,0.45)] md:border-8">
            <Image src="/guides/poly-1.jpg" alt="Поли по време на едно от пътуванията" fill sizes="(min-width: 1024px) 240px, 48vw" className="object-cover" />
          </span>
          <figcaption className="absolute bottom-0 left-[4%] rotate-[3deg] font-serif text-[16px] italic text-brand-dark/80 md:text-[18px]">
            Поли на Великденския остров
          </figcaption>
        </figure>

        <div>
          <p className="flex items-center gap-2 text-[12px] font-black uppercase tracking-[0.2em] text-brand-dark">
            <Star size={13} aria-hidden="true" className="fill-brand-dark" /> Водени лично от Поли
          </p>
          <h2 id="poli-title" className="mt-4 font-serif text-[clamp(40px,5vw,68px)] font-normal italic leading-[1.04] text-brand-dark">
            {plural(countries.length, 'дестинация', 'дестинации')},<br className="hidden sm:block" /> в които Поли е с вас.
          </h2>
          <p className="mt-5 max-w-[560px] text-[17px] leading-[1.6] text-brand-dark/80 md:text-[18px]">
            Основателят на Beliva VIP Tour пътува с групата от началото до края. В атласа тези пътувания са отбелязани със
            златна звезда.
          </p>
          <ul className="mt-7 flex max-w-[640px] flex-wrap gap-2">
            {countries.map(c => (
              <li key={c.slug}>
                <Link href={`/destinations/${c.slug}`} className={`inline-flex min-h-10 items-center rounded-full border border-brand-dark/15 bg-white/55 px-4 text-[14px] font-bold text-brand-dark transition-colors hover:bg-white ${focusRing}`}>
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
          <Link
            href={`/?cat=${encodeURIComponent('Водена от ПОЛИ')}#tours-grid`}
            className={`mt-9 inline-flex min-h-[54px] items-center gap-2.5 rounded-2xl bg-brand-dark px-7 text-[13px] font-black uppercase tracking-[0.1em] text-brand-gold shadow-[0_12px_30px_-12px_rgba(15,23,42,0.5)] transition-colors hover:bg-[#1e293b] ${focusRing}`}
          >
            Виж пътуванията на Поли <ArrowRight size={16} strokeWidth={2.4} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
