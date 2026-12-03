'use client';

import { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { focusRing } from './types';

// Лентата с континентите под героя. Залепва под менюто при превъртане; бутоните са котви към главите, а
// активният следи коя глава е на екрана. На телефон се плъзга хоризонтално.

type Item = { id: string; name: string; count: number; ink: string };

export default function AtlasFilter({ items, total, poliCount }: { items: Item[]; total: number; poliCount: number }) {
  const [active, setActive] = useState<string>('all');

  useEffect(() => {
    const ids = [...items.map(i => i.id), 'poli'];
    const els = ids.map(id => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
    const io = new IntersectionObserver(
      entries => {
        const visible = entries.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) setActive(visible.target.id);
      },
      // Главата е „активна“, когато горният ѝ край мине горната трета на екрана
      { rootMargin: '-30% 0px -60% 0px' },
    );
    els.forEach(el => io.observe(el));
    return () => io.disconnect();
  }, [items]);

  const pill = (isActive: boolean) =>
    `inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 text-[14px] font-bold transition-colors ${focusRing} ${isActive ? 'bg-brand-dark text-white' : 'text-brand-dark hover:bg-brand-dark/5'}`;

  return (
    <nav aria-label="Континенти" className="sticky top-[60px] z-30 border-b border-brand-dark/5 bg-[#fbf8f3]/95 py-3 md:top-[68px] md:py-5">
      <div className="mx-auto max-w-[1600px] px-4 sm:px-6 xl:px-10">
        <ul className="scrollbar-hide -mx-1 flex snap-x gap-1.5 overflow-x-auto px-1 md:mx-auto md:w-fit md:rounded-full md:bg-white md:p-2 md:shadow-[0_10px_30px_-12px_rgba(15,23,42,0.18)]">
          <li className="snap-start">
            <a href="#atlas" className={pill(active === 'all')} aria-current={active === 'all' ? 'true' : undefined}>
              Всички <span className={active === 'all' ? 'text-brand-gold' : 'opacity-45'}>{total}</span>
            </a>
          </li>
          {items.map(item => (
            <li key={item.id} className="snap-start">
              <a href={`#${item.id}`} className={pill(active === item.id)} aria-current={active === item.id ? 'true' : undefined}>
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.ink }} />
                {item.name}
                <span className={active === item.id ? 'text-brand-gold' : 'opacity-45'}>{item.count}</span>
              </a>
            </li>
          ))}
          {poliCount > 0 && (
            <li className="snap-start">
              <a href="#poli" className={`poli-card inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 text-[14px] font-black text-brand-dark ${focusRing} ${active === 'poli' ? 'ring-2 ring-brand-dark' : ''}`}>
                <Star size={14} aria-hidden="true" className="fill-brand-dark" /> Водени от Поли <span className="opacity-60">{poliCount}</span>
              </a>
            </li>
          )}
        </ul>
      </div>
    </nav>
  );
}
