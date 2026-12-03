"use client";

// Детайлите на тура в отделни прозорци (TourInfoDialog): „Какво включва“, „Допълнителни екскурзии“, „Полети“,
// „Документи“. Преди допълнителните екскурзии и полетите бяха дълги секции в страницата, а дълга цена
// („47 € (при група от 15 души…), 53 € (…)“) избутваше описанието и излизаше от картата.
// Бутоните, които ги отварят, са едни и същи навсякъде (getTourDetails): лентата под основната информация,
// блокът „Резервирайте сега“ и заглавието на програмата.

import type { ReactNode } from 'react';
import {
  ArrowRight, CalendarCheck, ChevronRight, CircleCheck, CircleX, Info, ListChecks, Plane, ScrollText, Send, Star, Wallet,
} from 'lucide-react';
import type { ITour, ITourExtra } from '@/types';
import { splitListText } from '@/lib/listItems';
import { advanceExtrasTotal, formatEuro, normalizeExtras, splitPriceTiers } from '@/lib/tourExtras';
import TourInfoDialog, { TONES, type DialogTone } from './TourInfoDialog';

export type TourDetailKind = 'inclusions' | 'extras' | 'flights' | 'documents';

export type TourDetailItem = { kind: TourDetailKind; label: string; hint: string; icon: ReactNode; tone: DialogTone };

// ─────────────────────────── Данни ───────────────────────────

/** Полетната информация на части: полетите по дни („1 ДЕН –25.04.2027 …“) и бележките (багаж, места). */
export function parseFlightInfo(raw?: string) {
  const legs: { day?: string; date?: string; text: string }[] = [];
  const notes: string[] = [];
  for (const line of (raw || '').split('\n').map(l => l.trim()).filter(Boolean)) {
    // Без \b: в JavaScript той познава само латински букви и след „ден“ (кирилица) никога не съвпада
    const m = line.match(/^(\d{1,2})\s*(?:-?(?:ви|ри|ти|ми))?\s*ден(?=[\s\-–—:.]|$)[\s\-–—:.]*(\d{1,2}\.\d{1,2}\.\d{2,5})?[\s\-–—:]*(.*)$/iu);
    if (m && m[3]) legs.push({ day: m[1], date: m[2], text: m[3] });
    else notes.push(line.replace(/^\*+\s*/, ''));
  }
  return { legs, notes };
}

/** Кои детайли има турът — само с данни. Редът е логичният: какво получавам → какво мога да добавя → как пътувам → какво ми трябва. */
export function getTourDetails(tour: ITour): TourDetailItem[] {
  const items: TourDetailItem[] = [];
  const included = splitListText(tour.included);
  const excluded = splitListText(tour.notIncluded || tour.excluded);
  if (included.length || excluded.length) {
    items.push({
      kind: 'inclusions', label: 'Какво включва', tone: 'emerald', icon: <ListChecks size={20} />,
      hint: included.length ? `${included.length} включени услуги` : 'Включено и невключено',
    });
  }
  const extras = normalizeExtras(tour.extras);
  if (extras.length) {
    items.push({
      kind: 'extras', label: 'Допълнителни екскурзии', tone: 'gold', icon: <Star size={20} className="fill-brand-gold" />,
      hint: `${extras.length} по желание`,
    });
  }
  const { legs } = parseFlightInfo(tour.flightInfo);
  if (tour.flightInfo?.trim()) {
    items.push({
      kind: 'flights', label: 'Полети', tone: 'sky', icon: <Plane size={20} />,
      hint: legs.length ? `${legs.length} ${legs.length === 1 ? 'полетен ден' : 'полетни дни'} · часове` : 'Часове и багаж',
    });
  }
  const documents = splitListText(tour.documents);
  if (documents.length) {
    items.push({ kind: 'documents', label: 'Документи', tone: 'slate', icon: <ScrollText size={20} />, hint: 'Какво да подготвите' });
  }
  return items;
}

// ─────────────────────────── Бутоните, които отварят прозорците ───────────────────────────

const DARK_ICON: Record<DialogTone, string> = {
  gold: 'text-brand-gold', emerald: 'text-emerald-400', sky: 'text-sky-300', slate: 'text-gray-300',
};

/**
 * light — плочките в съдържанието (телефон и таблет, веднага под основната информация);
 * dark — в блока „Резервирайте сега“ (десктоп, стои залепен отстрани докато се скролва).
 * При нечетен брой последната плочка заема целия ред.
 */
export function TourDetailLinks({ items, onOpen, variant }: { items: TourDetailItem[]; onOpen: (kind: TourDetailKind) => void; variant: 'light' | 'dark' }) {
  if (!items.length) return null;
  if (variant === 'dark') {
    return (
      <div className="grid grid-cols-2 gap-2">
        {items.map(item => (
          <button
            key={item.kind}
            type="button"
            onClick={() => onOpen(item.kind)}
            className="group flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2 py-3 text-center transition-all hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-gold odd:last:col-span-2"
          >
            <span className={`transition-transform group-hover:scale-110 [&_svg]:h-4 [&_svg]:w-4 ${DARK_ICON[item.tone]}`} aria-hidden="true">{item.icon}</span>
            <span className="text-[10px] font-bold uppercase leading-tight tracking-wider text-gray-300">{item.label}</span>
          </button>
        ))}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-3">
      {items.map(item => (
        <button
          key={item.kind}
          type="button"
          onClick={() => onOpen(item.kind)}
          className="group flex min-h-[76px] items-center gap-3 rounded-2xl border border-gray-100 bg-white p-3 text-left shadow-sm transition-all hover:border-brand-gold/50 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-gold active:scale-[0.98] odd:last:col-span-2 sm:p-4"
        >
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:h-11 sm:w-11 ${TONES[item.tone]}`} aria-hidden="true">{item.icon}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[14px] font-bold leading-tight text-brand-dark">{item.label}</span>
            <span className="mt-0.5 block text-[12px] leading-tight text-slate-500">{item.hint}</span>
          </span>
          <ChevronRight size={16} aria-hidden="true" className="hidden shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-gold sm:block" />
        </button>
      ))}
    </div>
  );
}

// ─────────────────────────── Малки части ───────────────────────────

const normalize = (s: string) => s.toLowerCase().replace(/[.\s„“"]+/g, ' ').trim();

// Часовете („06.10ч.“, „13:20 ч.“) в текста на полета — с удебелен шрифт, за да се хващат с поглед
function withBoldTimes(text: string) {
  return text.split(/(\d{1,2}[.:]\d{2}\s?ч\.?)/g).map((part, i) =>
    i % 2 ? <strong key={i} className="font-bold text-brand-dark whitespace-nowrap">{part}</strong> : part,
  );
}

function PaymentBadge({ payment }: { payment: ITourExtra['payment'] }) {
  return payment === 'onsite' ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
      <Wallet size={12} aria-hidden="true" /> Плаща се на място
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
      <CalendarCheck size={12} aria-hidden="true" /> Заявява се предварително
    </span>
  );
}

/** Цената по нива — всяко на свой ред: сумата удебелена, условието под нея с по-малък шрифт */
export function PriceTiers({ price, align = 'left' }: { price: string; align?: 'left' | 'right' }) {
  const tiers = splitPriceTiers(price);
  if (!tiers.length) return <p className="text-[15px] font-bold text-slate-500">Цена при запитване</p>;
  return (
    <ul className={`space-y-1.5 ${align === 'right' ? 'sm:text-right' : ''}`}>
      {tiers.map((t, i) => (
        <li key={i} className="leading-tight">
          <span className="text-[17px] font-black text-brand-goldDeep">{t.amount}</span>
          {t.note && <span className="block text-[12px] font-medium leading-snug text-slate-500">{t.note}</span>}
        </li>
      ))}
    </ul>
  );
}

function InquiryFooter({ text, onOpenInquiry, aside }: { text: string; onOpenInquiry: () => void; aside?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className={`text-[13px] leading-snug text-slate-600 ${aside ? '' : 'hidden sm:block'}`}>{aside ?? text}</div>
      <button
        type="button"
        onClick={onOpenInquiry}
        className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-brand-dark px-6 text-[12px] font-black uppercase tracking-widest text-white shadow-lg shadow-brand-dark/20 transition-colors hover:bg-brand-gold hover:text-brand-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-dark"
      >
        <Send size={15} aria-hidden="true" />
        Изпрати запитване
      </button>
    </div>
  );
}

// ─────────────────────────── Прозорците ───────────────────────────

interface TourDetailsDialogsProps {
  tour: ITour;
  open: TourDetailKind | null;
  onClose: () => void;
  onOpenInquiry: () => void;
  /** Към деня в програмата (затваря прозореца и отваря деня) */
  onGoToDay?: (day: number) => void;
}

export default function TourDetailsDialogs({ tour, open, onClose, onOpenInquiry, onGoToDay }: TourDetailsDialogsProps) {
  const details = getTourDetails(tour);
  const meta = (kind: TourDetailKind) => details.find(d => d.kind === kind);
  // От прозореца към запитването: първо затваряме този, после отваряме формата (един модал наведнъж)
  const toInquiry = () => { onClose(); onOpenInquiry(); };

  return (
    <>
      {meta('inclusions') && (
        <TourInfoDialog
          open={open === 'inclusions'} onClose={onClose} tone="emerald" icon={<ListChecks size={22} />}
          eyebrow="Пакетни услуги" title="Какво включва цената"
          footer={<InquiryFooter text="Имате въпрос за пакета? Пишете ни — отговаряме до 24 часа." onOpenInquiry={toInquiry} />}
        >
          <InclusionsBody tour={tour} />
        </TourInfoDialog>
      )}

      {meta('extras') && (
        <TourInfoDialog
          open={open === 'extras'} onClose={onClose} tone="gold" icon={<Star size={22} className="fill-brand-gold" />}
          eyebrow="По желание" title="Допълнителни екскурзии"
          subtitle={<>Срещу допълнително заплащане. В програмата са отбелязани със <Star size={13} className="inline -mt-0.5 fill-brand-gold text-brand-goldDeep" aria-label="звездичка" />.</>}
          footer={<ExtrasFooter tour={tour} onOpenInquiry={toInquiry} />}
        >
          <ExtrasBody tour={tour} onGoToDay={onGoToDay ? (day) => { onClose(); onGoToDay(day); } : undefined} />
        </TourInfoDialog>
      )}

      {meta('flights') && (
        <TourInfoDialog
          open={open === 'flights'} onClose={onClose} tone="sky" icon={<Plane size={22} />}
          eyebrow="Пътуване" title="Полетна информация"
          footer={<InquiryFooter text="Въпрос за полетите или багажа? Ще ви отговорим." onOpenInquiry={toInquiry} />}
        >
          <FlightsBody raw={tour.flightInfo} />
        </TourInfoDialog>
      )}

      {meta('documents') && (
        <TourInfoDialog
          open={open === 'documents'} onClose={onClose} tone="slate" icon={<ScrollText size={22} />}
          eyebrow="Преди пътуването" title="Необходими документи"
          footer={<InquiryFooter text="Не сте сигурни за визата или паспорта? Попитайте ни." onOpenInquiry={toInquiry} />}
        >
          <ol className="space-y-3">
            {splitListText(tour.documents).map((item, i) => (
              <li key={i} className="flex items-start gap-3 text-[15px] leading-relaxed text-slate-700">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-gold/20 text-[12px] font-black text-brand-dark">{i + 1}</span>
                <span>{item}</span>
              </li>
            ))}
          </ol>
        </TourInfoDialog>
      )}
    </>
  );
}

function InclusionsBody({ tour }: { tour: ITour }) {
  const included = splitListText(tour.included);
  const excluded = splitListText(tour.notIncluded || tour.excluded);
  const block = (title: string, items: string[], good: boolean) => items.length > 0 && (
    <section className={`rounded-3xl border p-5 ${good ? 'border-emerald-100 bg-emerald-50/50' : 'border-rose-100 bg-rose-50/50'}`}>
      <h3 className={`mb-4 flex items-center gap-2 border-b pb-2 text-[11px] font-black uppercase tracking-widest ${good ? 'border-emerald-200 text-emerald-800' : 'border-rose-200 text-rose-800'}`}>
        {good ? <CircleCheck size={16} aria-hidden="true" /> : <CircleX size={16} aria-hidden="true" />} {title}
      </h3>
      <ul className="space-y-2.5">
        {items.map((item, i) => (
          <li key={i} className="flex items-start gap-2 text-[14px] leading-relaxed text-slate-700">
            <span aria-hidden="true" className={`font-bold ${good ? 'text-emerald-600' : 'text-rose-500'}`}>{good ? '✓' : '✕'}</span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {block('Включва', included, true)}
      {block('Не включва', excluded, false)}
    </div>
  );
}

function ExtrasBody({ tour, onGoToDay }: { tour: ITour; onGoToDay?: (day: number) => void }) {
  const extras = normalizeExtras(tour.extras);
  // По дни, в реда на програмата; без ден — накрая
  const groups = new Map<number, ITourExtra[]>();
  for (const e of [...extras].sort((a, b) => (a.day ?? 999) - (b.day ?? 999))) {
    const key = e.day ?? 0;
    groups.set(key, [...(groups.get(key) || []), e]);
  }
  return (
    <div className="space-y-6">
      {[...groups].map(([day, items]) => (
        <section key={day}>
          <div className="mb-2 flex items-center justify-between gap-3">
            <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-500">
              {day ? `Ден ${day}` : 'По време на пътуването'}
            </h3>
            {day > 0 && onGoToDay && (
              <button
                type="button"
                onClick={() => onGoToDay(day)}
                className="group inline-flex min-h-9 items-center gap-1 rounded-full px-2 text-[12px] font-bold text-brand-dark underline decoration-brand-gold decoration-2 underline-offset-4 hover:decoration-brand-dark"
              >
                Виж деня в програмата
                <ArrowRight size={13} aria-hidden="true" className="transition-transform group-hover:translate-x-0.5" />
              </button>
            )}
          </div>
          <ul className="space-y-3">
            {items.map(e => {
              const showInfo = e.info && normalize(e.info) !== normalize(e.name);
              return (
                <li key={e.id} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:flex sm:items-start sm:gap-6">
                  <div className="min-w-0 flex-1">
                    <p className="flex items-start gap-2 text-[16px] font-bold leading-snug text-brand-dark">
                      <Star size={15} aria-hidden="true" className="mt-0.5 shrink-0 fill-brand-gold text-brand-goldDeep" />
                      <span>{e.name}</span>
                    </p>
                    {showInfo && <p className="mt-1 pl-[23px] text-[14px] leading-relaxed text-slate-600">{e.info}</p>}
                    <div className="mt-2.5 hidden pl-[23px] sm:block"><PaymentBadge payment={e.payment} /></div>
                  </div>
                  {/* Цената: на телефон под текста — с една цена на един ред с начина на плащане, с няколко (по групи)
                      под него; на по-широк екран в своя колона с фиксирана ширина — дълга цена се пренася на редове
                      в нея, вместо да бута описанието */}
                  <div className={`mt-3 border-t border-dashed border-slate-200 pt-3 pl-[23px] sm:mt-0 sm:block sm:w-44 sm:shrink-0 sm:border-0 sm:pt-0 sm:pl-0 ${splitPriceTiers(e.price).length > 1 ? 'space-y-2.5' : 'flex items-center justify-between gap-3'}`}>
                    <div className="sm:hidden"><PaymentBadge payment={e.payment} /></div>
                    <PriceTiers price={e.price} align="right" />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function ExtrasFooter({ tour, onOpenInquiry }: { tour: ITour; onOpenInquiry: () => void }) {
  const total = advanceExtrasTotal(normalizeExtras(tour.extras));
  return (
    <InquiryFooter
      text="Искате някоя от тях? Отбележете я в запитването."
      onOpenInquiry={onOpenInquiry}
      aside={total !== null ? (
        <>
          <span className="block text-[11px] font-black uppercase tracking-widest text-slate-500">Всички предварителни</span>
          <span className="text-[20px] font-black text-brand-dark">{formatEuro(total)}</span>
        </>
      ) : undefined}
    />
  );
}

function FlightsBody({ raw }: { raw?: string }) {
  const { legs, notes } = parseFlightInfo(raw);
  return (
    <div className="space-y-5">
      {legs.length > 0 && (
        <ol className="relative space-y-4 before:absolute before:bottom-3 before:left-[19px] before:top-3 before:w-px before:bg-sky-100">
          {legs.map((leg, i) => (
            <li key={i} className="relative flex gap-4">
              <span className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-4 border-white bg-sky-50 text-sky-700 shadow-sm" aria-hidden="true">
                <Plane size={16} />
              </span>
              <div className="min-w-0 flex-1 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                <p className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                  {leg.day && <span className="rounded-full bg-brand-cream px-2.5 py-0.5 text-[12px] font-black text-brand-goldDeep">Ден {leg.day}</span>}
                  {leg.date && <span className="text-[13px] font-bold text-slate-500">{leg.date}</span>}
                </p>
                <p className="text-[15px] leading-relaxed text-slate-700">{withBoldTimes(leg.text)}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
      {notes.length > 0 && (
        <aside className="rounded-2xl border border-amber-100 bg-amber-50/60 p-4">
          <p className="mb-2 flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-amber-800">
            <Info size={14} aria-hidden="true" /> Важно за полетите
          </p>
          <ul className="space-y-2 text-[14px] leading-relaxed text-slate-700">
            {notes.map((n, i) => <li key={i}>{withBoldTimes(n)}</li>)}
          </ul>
        </aside>
      )}
    </div>
  );
}
