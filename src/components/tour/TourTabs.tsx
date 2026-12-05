"use client";

import { useState, useRef, useEffect, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ITour } from "@/types";
import { ArrowRight, Calendar, Clock, Globe, Euro, CalendarDays, ChevronDown, ChevronUp, Image as ImageIcon, ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatPrice } from '@/lib/formatPrice';
import { BLUR_PLACEHOLDER } from '@/lib/blurPlaceholder';
import { preloadLightboxPhoto } from '@/lib/lightboxPhoto';
import { normalizeExtras, splitByExtras, stripExtraMarkers, markedExtraIds, extrasForDay } from '@/lib/tourExtras';
import TourDetailsDialogs, { TourDetailLinks, getTourDetails, type TourDetailKind } from './TourDetailsDialogs';
import ExtraStar from './ExtraStar';
import { hasActivePromo } from '@/lib/promo';

interface TourTabsProps {
  tour: ITour;
  galleryImages: string[];
  galleryCaptions?: string[];
  onImageClick: (index: number) => void;
  /** Кой прозорец с детайли е отворен („Какво включва“, „Допълнителни екскурзии“…) — състоянието е в TourClient,
   *  защото го отваря и блокът „Резервирайте сега“ */
  openDetail: TourDetailKind | null;
  onOpenDetail: (kind: TourDetailKind) => void;
  onCloseDetail: () => void;
  onOpenInquiry: () => void;
}

export default function TourTabs({ tour, galleryImages, galleryCaptions, onImageClick, openDetail, onOpenDetail, onCloseDetail, onOpenInquiry }: TourTabsProps) {
  const [isDescExpanded, setIsDescExpanded] = useState(false);
  const [isGalleryExpanded, setIsGalleryExpanded] = useState(false);
  const [isInfoExpanded, setIsInfoExpanded] = useState(false);
  const [activeDay, setActiveDay] = useState(0);
  const [direction, setDirection] = useState(1); // 1 = forward, -1 = backward

  // Reference точки за плавно връщане към началото на секцията, когато височината й се променя
  // (смяна ден / затваряне на разгънат текст) — иначе четецът остава виснал по средата
  const programRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const infoRef = useRef<HTMLDivElement>(null);
  // Хоризонталната лента с дните и самите бутони — за да центрираме активния ден и да местим лентата със стрелки
  const pillsScrollerRef = useRef<HTMLDivElement>(null);
  const pillRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const scrollToTopOf = (ref: React.RefObject<HTMLDivElement | null>, offset = 90) => {
    requestAnimationFrame(() => {
      if (ref.current) {
        const top = ref.current.getBoundingClientRect().top + window.scrollY - offset;
        window.scrollTo({ top, behavior: 'smooth' });
      }
    });
  };

  const toggleDesc = () => {
    const wasExpanded = isDescExpanded;
    setIsDescExpanded(!wasExpanded);
    // Скролваме обратно само при ЗАТВАРЯНЕ (текстът се смалява и четецът остава някъде долу)—
    // при разгъване височината само расте, няма скачане, така че не е нужно скролване.
    if (wasExpanded) scrollToTopOf(introRef);
  };

  const toggleInfo = () => {
    const wasExpanded = isInfoExpanded;
    setIsInfoExpanded(!wasExpanded);
    if (wasExpanded) scrollToTopOf(infoRef);
  };

  // Универсална нормализация — всички формати → YYYY-MM-DD
  const normDate = (d: any): string | null => {
    if (!d) return null;
    if (typeof d === 'object' && typeof d.toDate === 'function') return d.toDate().toISOString().split('T')[0];
    if (typeof d === 'object' && d.seconds) return new Date(d.seconds * 1000).toISOString().split('T')[0];
    const str = String(d).trim();
    const clean = str.split('T')[0];
    const sep = clean.includes('-') ? '-' : clean.includes('/') ? '/' : clean.includes('.') ? '.' : null;
    if (!sep) return null;
    const parts = clean.split(sep).map((p: string) => p.trim());
    if (parts.length !== 3) return null;
    const [a, b, c] = parts;
    if (a.length === 4) return `${a}-${b.padStart(2,'0')}-${c.padStart(2,'0')}`;
    if (c.length === 4) return `${c}-${b.padStart(2,'0')}-${a.padStart(2,'0')}`;
    return null;
  };
  // Отскан резултат: DD.MM.YYYY
  const displayDate = (d: any): string => {
    const iso = normDate(d);
    if (!iso) return String(d); // ако не може да обработи, връща сурово
    return iso.split('-').reverse().join('.');
  };

  // Сортира всички дати — нормализирани като YYYY-MM-DD, хронологично
  const allDatesISO: string[] = (() => {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const d of [...(tour.dates || []), ...(tour.date ? [tour.date] : [])]) {
      const iso = normDate(d);
      if (iso && !seen.has(iso)) { seen.add(iso); result.push(iso); }
    }
    return result.sort();
  })();

  const hasMultipleDates = allDatesISO.length > 1;
  const programData = tour.itinerary || tour.program || [];
  const extras = normalizeExtras(tour.extras);
  const details = getTourDetails(tour);
  const isPromoActive = hasActivePromo(tour);

  const goToDay = (index: number) => {
    setDirection(index > activeDay ? 1 : -1);
    setActiveDay(index);
    // При всяка смяна на ден скролваме плавно до началото на секцията „Програма“ — новият текст може да е
    // по-къс или по-дълъг, а четецът трябва винаги да започва от началото, а не от където е скролнал за предишния.
    // Целим горния ръб на цялата карта (не лентата с дните), за да се вижда и заглавието „Ден по ден · Програма“.
    scrollToTopOf(programRef, 100);
  };

  // Обновява дали има скрити дни вляво/вдясно — от това зависи дали се показват стрелките.
  const updatePillsScrollState = useCallback(() => {
    const el = pillsScrollerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updatePillsScrollState();
    window.addEventListener('resize', updatePillsScrollState);
    return () => window.removeEventListener('resize', updatePillsScrollState);
  }, [updatePillsScrollState, programData.length]);

  // При всяка смяна на ден (клик върху ден, Следващ/Предишен) центрираме активния бутон в лентата,
  // за да не остава скрит извън екрана. Скролваме САМО лентата хоризонтално (не scrollIntoView),
  // защото той би скролнал и страницата вертикално и би се бил със scrollToTopOf().
  useEffect(() => {
    const scroller = pillsScrollerRef.current;
    const pill = pillRefs.current[activeDay];
    if (!scroller || !pill) return;
    const scrollerRect = scroller.getBoundingClientRect();
    const pillRect = pill.getBoundingClientRect();
    const delta = (pillRect.left - scrollerRect.left) - (scrollerRect.width - pillRect.width) / 2;
    scroller.scrollBy({ left: delta, behavior: 'smooth' });
  }, [activeDay]);

  // Стрелките отстрани на лентата я местят с ~70% от видимата ширина.
  const scrollPills = (dir: 1 | -1) => {
    const el = pillsScrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.7, behavior: 'smooth' });
  };

  // „Виж деня в програмата“ от прозореца с допълнителните екскурзии. Изчакваме прозорецът да се затвори и
  // страницата да се върне на мястото си (useScrollLock), иначе двете превъртания се бият.
  const goToProgramDay = (day: number) => {
    const index = programData.findIndex((d: any, i: number) => (d.day || i + 1) === day);
    if (index >= 0) setTimeout(() => goToDay(index), 60);
  };

  const goNext = () => { if (activeDay < programData.length - 1) goToDay(activeDay + 1); };
  const goPrev = () => { if (activeDay > 0) goToDay(activeDay - 1); };

  return (
    <div className="space-y-10">

      {/* ─── INFO GRID ─── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {!hasMultipleDates && (
          <div className="bg-white p-5 rounded-3xl shadow-xl border-b-4 border-brand-dark group hover:-translate-y-1 transition-all">
            <div className="mb-2 text-gray-400 group-hover:text-brand-gold transition-colors"><Calendar size={24}/></div>
            <p className="text-[10px] uppercase font-black text-gray-400 tracking-widest mb-1">Дата</p>
            <p className="font-bold text-brand-dark text-sm md:text-lg">{displayDate(tour.date)}</p>
          </div>
        )}
        <div className={`bg-white p-5 rounded-3xl shadow-xl border-b-4 border-brand-dark group hover:-translate-y-1 transition-all ${hasMultipleDates ? 'md:col-span-2' : ''}`}>
          <div className="mb-2 text-gray-400 group-hover:text-brand-gold transition-colors"><Clock size={24}/></div>
          <p className="text-[10px] uppercase font-black text-gray-400 tracking-widest mb-1">Продължителност</p>
          <p className="font-bold text-brand-dark text-sm md:text-lg">
            {tour.durationDays ? `${tour.durationDays} дни` : ''}
            {tour.durationDays && tour.nights ? ' / ' : ''}
            {tour.nights ? `${tour.nights} нощувки` : tour.duration}
          </p>
        </div>
        <div className="bg-white p-5 rounded-3xl shadow-xl border-b-4 border-brand-dark group hover:-translate-y-1 transition-all">
          <div className="mb-2 text-gray-400 group-hover:text-brand-gold transition-colors"><Globe size={24}/></div>
          <p className="text-[10px] uppercase font-black text-gray-400 tracking-widest mb-1">Държава</p>
          <p className="font-bold text-brand-dark text-sm md:text-lg">{Array.isArray(tour.country) ? tour.country.join(', ') : tour.country}</p>
        </div>
        <div className="bg-brand-dark p-5 rounded-3xl shadow-xl border-b-4 border-brand-gold group hover:-translate-y-1 transition-all relative overflow-hidden flex flex-col justify-center">
          <div className="absolute top-0 right-0 p-4 opacity-10"><Euro size={64} className="text-white"/></div>
          <div className="mb-2 text-brand-gold relative z-10"><Euro size={24}/></div>
          {isPromoActive ? (
            <div className="relative z-10 flex flex-col">
              <p className="text-[10px] uppercase font-black text-brand-gold/70 tracking-widest mb-0.5">Специална цена</p>
              <span className="text-xs text-gray-400 line-through decoration-red-500/50 decoration-2 font-serif leading-none mt-1">{formatPrice(tour.price)}</span>
              <span className="font-bold text-red-500 text-xl md:text-2xl drop-shadow-sm leading-tight">{formatPrice(tour.discountPrice)}</span>
            </div>
          ) : (
            <div className="relative z-10">
              <p className="text-[10px] uppercase font-black text-brand-gold/70 tracking-widest mb-1">Цена от</p>
              <p className="font-bold text-white text-lg md:text-xl">{formatPrice(tour.price)}</p>
            </div>
          )}
        </div>
      </div>

      {/* ─── ДЕТАЙЛИ ЗА ПЪТУВАНЕТО ─── само на телефон и таблет: на десктоп същите бутони са в залепения отстрани
          блок „Резервирайте сега“ (TourSidebar), а тук той е чак в края на страницата */}
      {details.length > 0 && (
        <section aria-labelledby="tour-details-title" className="lg:hidden">
          <h2 id="tour-details-title" className="mb-3 pl-1 text-[11px] font-black uppercase tracking-[0.2em] text-slate-500">Детайли за пътуването</h2>
          <TourDetailLinks items={details} onOpen={onOpenDetail} variant="light" />
        </section>
      )}

      {/* ─── MULTIPLE DATES ─── */}
      {hasMultipleDates && (
        <div className="bg-white p-8 rounded-3xl shadow-lg border border-gray-100 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-2 h-full bg-brand-gold"></div>
          <div className="flex items-center gap-2 mb-6 text-brand-dark">
            <CalendarDays size={24} className="text-brand-gold"/>
            <span className="text-lg font-bold font-serif italic">Налични дати за пътуване</span>
          </div>

          {/* Ако има datePrices — покажи таблица дата/цена */}
          {tour.datePrices && Object.keys(tour.datePrices).length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left text-[10px] font-black uppercase tracking-widest text-gray-400 pb-3">Дата</th>
                    <th className="text-right text-[10px] font-black uppercase tracking-widest text-gray-400 pb-3">Цена</th>
                  </tr>
                </thead>
                <tbody>
                  {allDatesISO.map((iso) => (
                    <tr key={iso} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50 transition-colors">
                      <td className="py-3">
                        <span className="font-bold text-brand-dark text-base">{displayDate(iso)}</span>
                      </td>
                      <td className="py-3 text-right">
                        {tour.datePrices?.[iso] ? (
                          <span className="font-bold text-brand-gold text-base bg-brand-gold/10 px-3 py-1 rounded-lg">
                            {formatPrice(tour.datePrices[iso])}
                          </span>
                        ) : (
                          <span className="text-gray-400 text-sm">{formatPrice(tour.price)}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            /* Само дати — стандартен изглед */
            <div className="flex flex-wrap gap-3">
              {allDatesISO.map((iso, index) => (
                <span key={index} className="px-6 py-3 bg-gray-50 border border-gray-200 rounded-xl text-brand-dark font-bold text-sm shadow-sm hover:bg-brand-dark hover:text-brand-gold transition-all cursor-default">
                  {displayDate(iso)}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ─── VISITED PLACES ─── */}
      {tour.visitedPlaces && tour.visitedPlaces.length > 0 && (
        <div className="bg-gradient-to-r from-[#fcf9f2] to-white p-6 sm:p-8 rounded-[2rem] border border-brand-gold/20 shadow-sm">
          <p className="text-sm font-serif italic text-brand-dark mb-4 flex items-center gap-2">
            <span className="w-8 h-[1px] bg-brand-gold inline-block"></span>
            В тази екскурзия ще посетите:
          </p>
          <div className="flex flex-wrap gap-2.5">
            {tour.visitedPlaces.map((place: string, idx: number) => (
              <span key={idx} className="bg-white text-brand-dark px-4 py-2 rounded-2xl text-[11px] font-bold uppercase tracking-wider shadow-sm border border-gray-100 flex items-center gap-2 hover:border-brand-gold transition-colors">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-gold"></span>
                {place}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ─── INTRO / ВПЕЧАТЛЕНИЯ ─── */}
      {tour.intro && (
        <div ref={introRef} className="bg-[#fffdf5] p-8 md:p-12 rounded-[2.5rem] shadow-lg border border-brand-gold/10 relative">
          <div className="absolute top-6 left-8 text-6xl text-brand-gold/10 font-serif italic">"</div>
          <h2 className="text-3xl font-serif italic mb-6 text-brand-dark relative z-10">Впечатления</h2>
          <div className={`relative transition-all duration-700 overflow-hidden ${!isDescExpanded ? 'max-h-40' : 'max-h-[5000px]'}`}>
            <p className="leading-relaxed whitespace-pre-wrap text-[18px] text-gray-700 font-light relative z-10">{tour.intro}</p>
            {!isDescExpanded && <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-[#fffdf5] to-transparent z-20"></div>}
          </div>
          <button onClick={toggleDesc} className="mt-6 flex items-center gap-2 text-brand-dark hover:text-brand-gold font-bold text-xs uppercase tracking-widest transition-colors relative z-20">
            {isDescExpanded ? <>Скрий <ChevronUp size={14}/></> : <>Прочети цялото описание <ChevronDown size={14}/></>}
          </button>

          {/* Поли — малък портрет и връзка към „За нас“, за посетителите, които още не я познават */}
          <div className="relative z-20 mt-8 flex items-center gap-4 border-t border-brand-gold/15 pt-6">
            <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full ring-2 ring-brand-gold/40 ring-offset-2 ring-offset-[#fffdf5]">
              <Image
                src="/guides/poly-1.jpg"
                alt="Паулина Алексиева (Поли), основател на Beliva VIP Tour"
                fill
                // Снимката е в цял ръст — увеличаваме я около лицето; по-голям sizes, за да не е размазана
                sizes="400px"
                className="object-cover"
                style={{ objectPosition: '42% 42%', transform: 'scale(4.2)', transformOrigin: '42% 40%' }}
              />
            </div>
            <div className="min-w-0">
              <p className="text-[15px] leading-snug text-brand-dark">
                Подбрано лично от <span className="font-semibold">Поли</span>
                <span className="text-slate-500"> · основател на Beliva VIP Tour</span>
              </p>
              <Link
                href="/about-us"
                className="group mt-1 inline-flex min-h-8 items-center gap-1.5 text-[13px] font-semibold text-brand-dark underline decoration-brand-gold decoration-2 underline-offset-4 transition-[text-decoration-color] hover:decoration-brand-dark"
              >
                Запознайте се с нея
                <ArrowRight size={13} aria-hidden="true" className="transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ─── ПРОГРАМА — НОВ ДИЗАЙН ─── */}
      {programData.length > 0 && (
        <div ref={programRef} className="rounded-[2.5rem] overflow-hidden border border-gray-100 shadow-xl bg-white">

          {/* Section header */}
          <div className="px-4 sm:px-8 md:px-12 pt-9 pb-7 border-b border-gray-100 bg-gradient-to-r from-white to-[#fffdf8] flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
            <div>
              <span className="text-brand-gold text-[10px] font-black uppercase tracking-[0.35em] block mb-1">Ден по ден</span>
              <h2 className="text-3xl md:text-4xl font-serif italic text-brand-dark leading-none">
                Програма
                <span className="text-gray-300 font-normal text-2xl ml-3">· {programData.length} {programData.length === 1 ? 'ден' : 'дни'}</span>
              </h2>
            </div>
            {/* Всички екскурзии по желание на едно място — звездичките в текста показват само по една */}
            {extras.length > 0 && (
              <button
                type="button"
                onClick={() => onOpenDetail('extras')}
                className="group inline-flex min-h-11 items-center gap-2 rounded-full border border-brand-gold/40 bg-white px-4 text-[13px] font-bold text-brand-dark shadow-sm transition-colors hover:border-brand-gold hover:bg-brand-gold/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-gold"
              >
                <Star size={15} aria-hidden="true" className="fill-brand-gold text-brand-goldDeep" />
                Допълнителни екскурзии
                <span className="rounded-full bg-brand-gold/20 px-2 py-0.5 text-[11px] font-black text-brand-goldDeep">{extras.length}</span>
              </button>
            )}
          </div>

          {/* Day pills selector */}
          <div className="relative border-b border-gray-100 bg-gray-50/60">
            {canScrollLeft && (
              <button
                type="button"
                onClick={() => scrollPills(-1)}
                aria-label="Предишни дни"
                className="absolute left-0 top-0 bottom-0 z-10 w-12 flex items-center justify-start pl-2 bg-gradient-to-r from-gray-50 via-gray-50/90 to-transparent text-brand-dark hover:text-brand-gold transition-colors"
              >
                <span className="w-8 h-8 rounded-full bg-white border border-gray-200 shadow-sm flex items-center justify-center">
                  <ChevronLeft size={16} aria-hidden="true" />
                </span>
              </button>
            )}
            {canScrollRight && (
              <button
                type="button"
                onClick={() => scrollPills(1)}
                aria-label="Следващи дни"
                className="absolute right-0 top-0 bottom-0 z-10 w-12 flex items-center justify-end pr-2 bg-gradient-to-l from-gray-50 via-gray-50/90 to-transparent text-brand-dark hover:text-brand-gold transition-colors"
              >
                <span className="w-8 h-8 rounded-full bg-white border border-gray-200 shadow-sm flex items-center justify-center">
                  <ChevronRight size={16} aria-hidden="true" />
                </span>
              </button>
            )}
          <div
            ref={pillsScrollerRef}
            onScroll={updatePillsScrollState}
            className="px-3 sm:px-8 md:px-12 py-4 overflow-x-auto scrollbar-hide scroll-smooth"
          >
            <div className="flex gap-2 min-w-max px-1">
              {programData.map((_: any, i: number) => (
                <button
                  key={i}
                  ref={el => { pillRefs.current[i] = el; }}
                  onClick={() => goToDay(i)}
                  aria-current={activeDay === i ? 'step' : undefined}
                  className={`flex flex-col items-center gap-0.5 px-4 py-2.5 rounded-2xl font-black text-xs transition-all duration-200 border ${
                    activeDay === i
                      ? 'bg-brand-dark text-brand-gold border-brand-dark shadow-md scale-105'
                      : 'bg-white text-gray-400 border-gray-200 hover:border-brand-gold/40 hover:text-brand-dark'
                  }`}
                >
                  <span className={`text-[8px] uppercase tracking-widest font-bold ${activeDay === i ? 'text-brand-gold/60' : 'text-gray-300'}`}>
                    Ден
                  </span>
                  <span className="text-base leading-none font-serif">{i + 1}</span>
                </button>
              ))}
            </div>
          </div>
          </div>

          {/* Day content panel */}
          <div className="relative overflow-hidden" style={{ minHeight: 260 }}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeDay}
                initial={{ opacity: 0, x: direction * 40 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: direction * -40 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="px-4 sm:px-8 md:px-12 py-6 md:py-9"
              >
                {(() => {
                  const day = programData[activeDay];
                  const dayNum = day.day || activeDay + 1;
                  const content = day.content || day.desc || '';
                  return (
                    <div className="md:flex md:gap-10">
                      {/* Голям номер на деня с вертикална линия — само на по-широк екран. На телефон номерът е до
                          заглавието, а текстът е на цялата ширина (колоната отляво стоеше празна под номера и
                          текстът ставаше тесен и много дълъг). */}
                      <div className="hidden md:flex flex-col items-center shrink-0 pt-1">
                        <div className="w-16 h-16 rounded-2xl bg-brand-gold flex items-center justify-center shadow-lg shadow-brand-gold/25">
                          <span className="font-serif font-bold text-brand-dark text-3xl leading-none">{dayNum}</span>
                        </div>
                        <div className="w-px flex-1 bg-brand-gold/20 mt-3" style={{ minHeight: 40 }} />
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-4 mb-4 md:mb-5 md:block">
                          <div className="md:hidden w-12 h-12 shrink-0 rounded-2xl bg-brand-gold flex items-center justify-center shadow-md shadow-brand-gold/25" aria-hidden="true">
                            <span className="font-serif font-bold text-brand-dark text-xl leading-none">{dayNum}</span>
                          </div>
                          <div className="min-w-0">
                            <span className="text-brand-gold text-[9px] font-black uppercase tracking-[0.3em] block mb-1">
                              Ден {dayNum} от {programData.length}
                            </span>
                            <h3 className="text-[22px] md:text-3xl font-serif italic text-brand-dark leading-tight">
                              {day.title}
                            </h3>
                          </div>
                        </div>
                        <div className="h-px bg-brand-gold/20 mb-4 md:mb-5" />
                        <p className="text-gray-600 leading-7 md:leading-8 text-[16px] font-light whitespace-pre-line">
                          {/* [*N] в текста → звездичка с цената на допълнителната екскурзия */}
                          {splitByExtras(content, extras).map((part, i) =>
                            'extra' in part ? <ExtraStar key={i} extra={part.extra} /> : <span key={i}>{part.text}</span>
                          )}
                        </p>
                        {/* Екскурзиите на деня без звездичка в текста — под него */}
                        {(() => {
                          const marked = markedExtraIds(content);
                          const rest = extrasForDay(extras, dayNum).filter(e => !marked.has(e.id));
                          return rest.length > 0 && (
                            <div className="mt-5 flex flex-wrap gap-2">
                              {rest.map(e => <ExtraStar key={e.id} extra={e} withLabel />)}
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  );
                })()}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Пълна програма за Google/screen reader-и — визуално скрито (sr-only), но налично в DOM-а.
              Интерактивният панел по-горе показва само активния ден; без този блок дни 2..N никога
              не се рендират в HTML-а и не се индексират. */}
          <div className="sr-only">
            {programData.map((day: any, i: number) => {
              const dayNum = day.day || i + 1;
              const content = day.content || day.desc || '';
              return (
                <div key={i}>
                  <h3>Ден {dayNum}{day.title ? `: ${day.title}` : ''}</h3>
                  <p>{stripExtraMarkers(content)}</p>
                </div>
              );
            })}
          </div>

          {/* Footer: prev / progress / next */}
          <div className="px-4 sm:px-8 md:px-12 py-5 bg-gray-50/60 border-t border-gray-100 flex items-center gap-3 sm:gap-5">
            <button
              onClick={goPrev}
              disabled={activeDay === 0}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border-2 border-brand-dark text-brand-dark font-black text-[11px] uppercase tracking-widest hover:bg-brand-dark hover:text-brand-gold transition-all disabled:opacity-25 disabled:cursor-not-allowed group shrink-0"
            >
              <ChevronLeft size={15} className="group-hover:-translate-x-0.5 transition-transform" />
              Предишен
            </button>

            {/* Progress bar */}
            <div className="flex-1 flex flex-col items-center gap-1">
              <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-brand-gold rounded-full transition-all duration-400"
                  style={{ width: `${((activeDay + 1) / programData.length) * 100}%` }}
                />
              </div>
              <span className="text-[9px] font-black uppercase tracking-widest text-gray-400">
                {activeDay + 1} / {programData.length} {programData.length === 1 ? 'ден' : 'дни'}
              </span>
            </div>

            <button
              onClick={goNext}
              disabled={activeDay === programData.length - 1}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-brand-dark text-brand-gold font-black text-[11px] uppercase tracking-widest hover:bg-brand-gold hover:text-brand-dark transition-all disabled:opacity-25 disabled:cursor-not-allowed group shrink-0"
            >
              Следващ
              <ChevronRight size={15} className="group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        </div>
      )}

      {/* ─── ДОПЪЛНИТЕЛНА ИНФОРМАЦИЯ ─── */}
      {tour.generalInfo && (
        <div ref={infoRef} className="bg-white p-8 md:p-10 rounded-[3rem] shadow-xl border border-gray-100 relative">
          <h2 className="text-3xl md:text-4xl font-serif italic mb-6 text-brand-dark pl-4 border-l-4 border-brand-gold">Допълнителна информация</h2>
          <div className={`relative transition-all duration-700 overflow-hidden ${!isInfoExpanded ? 'max-h-48' : 'max-h-[10000px]'}`}>
            <p className="leading-relaxed whitespace-pre-wrap text-[16px] text-gray-600 font-light">{tour.generalInfo}</p>
            {!isInfoExpanded && <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-white to-transparent z-20"></div>}
          </div>
          <button onClick={toggleInfo} className="mt-6 flex items-center gap-2 text-brand-gold font-bold text-xs uppercase tracking-widest hover:text-brand-dark transition-colors relative z-30">
            {isInfoExpanded ? <>Скрий информацията <ChevronUp size={14}/></> : <>Виж цялата информация <ChevronDown size={14}/></>}
          </button>
        </div>
      )}

      {/* ─── ГАЛЕРИЯ ─── */}
      {galleryImages.length > 0 && (
        <div className="space-y-6">
          <h2 className="text-3xl font-serif italic text-brand-dark pl-4 border-l-4 border-brand-gold">Галерия</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {galleryImages.map((url: string, index: number) => {
              const isHiddenOnMobile = !isGalleryExpanded && index >= 2;
              return (
                <div
                  key={index}
                  className={`aspect-square rounded-2xl overflow-hidden shadow-lg hover:shadow-2xl transition-all cursor-pointer relative group ${isHiddenOnMobile ? 'hidden md:block' : 'block'}`}
                  onClick={() => onImageClick(index)}
                  // Голямата снимка тръгва още при посочване/докосване — галерията се отваря направо с нея
                  onPointerEnter={() => preloadLightboxPhoto(url)}
                  onPointerDown={() => preloadLightboxPhoto(url)}
                >
                  <Image
                    src={url}
                    alt={galleryCaptions?.[index] || `${tour.title} — снимка ${index + 1}`}
                    fill
                    loading="lazy"
                    placeholder="blur"
                    blurDataURL={BLUR_PLACEHOLDER}
                    sizes="(max-width: 768px) 50vw, 33vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <ImageIcon className="text-white w-10 h-10 drop-shadow-md" />
                  </div>
                </div>
              );
            })}
          </div>
          {galleryImages.length > 2 && (
            <div className="md:hidden flex justify-center mt-4">
              <button onClick={() => setIsGalleryExpanded(!isGalleryExpanded)} className="text-sm font-bold uppercase tracking-wider text-gray-500 hover:text-brand-gold flex items-center gap-1">
                {isGalleryExpanded ? <>Скрий галерията <ChevronUp size={16}/></> : <>Виж още {galleryImages.length - 2} снимки <ChevronDown size={16}/></>}
              </button>
            </div>
          )}
        </div>
      )}

      {/* „Какво включва“, „Допълнителни екскурзии“, „Полети“, „Документи“ — по един прозорец (TourDetailsDialogs) */}
      <TourDetailsDialogs tour={tour} open={openDetail} onClose={onCloseDetail} onOpenInquiry={onOpenInquiry} onGoToDay={goToProgramDay} />

    </div>
  );
}
