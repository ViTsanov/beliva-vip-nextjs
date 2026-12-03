"use client";

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { Compass, Clock as ClockIcon, CheckCircle2, Star, Send, Flame } from 'lucide-react';

import { ITour, IPost } from "@/types";
import TopDestinations from "@/components/TopDestinations";
import ImageModal from '@/components/ImageModal';

// Импортираме новите компоненти
import TourHero from './tour/TourHero';
import TourTabs from './tour/TourTabs';
import TourSidebar from './tour/TourSidebar';
import type { TourDetailKind } from './tour/TourDetailsDialogs';
import SimilarTours from './tour/SimilarTours';
import InquiryDialog from './inquiry/InquiryDialog';
import { hasActivePromo } from '@/lib/promo';
import { formatPrice } from '@/lib/formatPrice';

interface TourClientProps {
  tourData: ITour;
  relatedPostsData: IPost[]; // 👈 Вече е масив от постове
  id: string;
  similarToursData?: ITour[]; // „Вижте още“ — изчислени на сървъра (линковете трябва да са в HTML-а заради Google)
  topDestinationsData?: { destinations: { name: string; image: string }[]; counts: Record<string, number> }; // „Топ дестинации“ — от сървъра
}

export default function TourClient({ tourData, relatedPostsData, id, similarToursData, topDestinationsData }: TourClientProps) {
  const [isFavorite, setIsFavorite] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState<number | null>(null);
  const [showInquiryModal, setShowInquiryModal] = useState(false);
  // Отвореният прозорец с детайли — „Какво включва“, „Допълнителни екскурзии“, „Полети“, „Документи“ (TourDetailsDialogs).
  // Прозорецът сам затваря с Назад и заключва скрола.
  const [openDetail, setOpenDetail] = useState<TourDetailKind | null>(null);
  const [showMobileBar, setShowMobileBar] = useState(false);

  // Show sticky bar after user scrolls past hero (~300px)
  useEffect(() => {
    const onScroll = () => setShowMobileBar(window.scrollY > 300);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Normalise gallery — supports both old (string/string[]) and new ({url,caption}[]) formats
  const gallery: { url: string; caption: string }[] = (() => {
    if (tourData.galleryWithCaptions && tourData.galleryWithCaptions.length > 0) {
      return tourData.galleryWithCaptions;
    }
    if (Array.isArray(tourData.images)) {
      return tourData.images.map((url: string) => ({ url, caption: '' }));
    }
    if (typeof tourData.images === 'string' && tourData.images) {
      return tourData.images.split(',').map((s: string) => ({ url: s.trim(), caption: '' })).filter(g => g.url);
    }
    return [];
  })();
  const galleryImages = gallery.map(g => g.url);

  // Проверка дали екскурзията е водена от Поли (Beliva VIP)
  const isLedByPoli = tourData.categories?.includes('Водена от ПОЛИ');

  // Favorites Logic
  // Проверката в localStorage е генуинно client-only операция (localStorage не съществува при SSR) —
  // не е derived-state анти-патерн, а легитимна синхронизация с външен източник (еднократно при mount).
  useEffect(() => {
    if (tourData) {
        const stored = localStorage.getItem('beliva_favorites');
        if (stored) {
            const favorites = JSON.parse(stored);
            if (favorites.some((f: { id: string }) => f.id === (tourData.tourId || id))) {
                // eslint-disable-next-line react-hooks/set-state-in-effect
                setIsFavorite(true);
            }
        }
    }
  }, [tourData, id]);

  // Отделни точки за „Включва / Не включва“ — общото правило за делене е в src/lib/listItems.ts.

  const toggleFavorite = () => {
    const stored = localStorage.getItem('beliva_favorites');
    let favorites = stored ? JSON.parse(stored) : [];
    const currentId = tourData.tourId || id; 
    if (isFavorite) {
        favorites = favorites.filter((f: { id: string }) => f.id !== currentId);
        setIsFavorite(false);
    } else {
        favorites.push({
            id: currentId,
            title: tourData.title,
            img: tourData.img,
            price: tourData.price,
            country: tourData.country,
            date: tourData.date
        });
        setIsFavorite(true);
    }
    localStorage.setItem('beliva_favorites', JSON.stringify(favorites));
    window.dispatchEvent(new Event("storage"));
    window.dispatchEvent(new Event("favoritesUpdated"));
  };

  if (!tourData) return <div className="min-h-screen flex items-center justify-center font-serif italic text-brand-dark text-2xl animate-pulse">Зареждане на дестинацията...</div>;

  if (tourData.status === 'archived') {
    return (
        <div className="min-h-screen bg-[#f3f4f6] flex items-center justify-center p-6 text-center">
            <div className="max-w-lg w-full bg-white p-12 rounded-[2rem] shadow-2xl border-t-4 border-gray-400">
                <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-8 text-gray-400">
                    <ClockIcon size={48} />
                </div>
                <h1 className="text-3xl font-serif italic text-gray-800 mb-4">Офертата не е активна</h1>
                <p className="text-gray-500 mb-8 leading-relaxed">Тази екскурзия вече е проведена или свалена от продажба.<br/>Моля, разгледайте нашите актуални предложения.</p>
                <Link href="/" className="inline-flex items-center gap-2 bg-brand-dark text-white px-8 py-4 rounded-xl font-bold uppercase text-xs tracking-widest hover:bg-brand-gold hover:text-brand-dark transition-all shadow-lg">
                    <Compass size={18} /> Виж Актуални Оферти
                </Link>
            </div>
        </div>
    );
  }

  return (
    <div className="bg-gray-50 min-h-screen pb-28 lg:pb-0 text-left selection:bg-brand-gold selection:text-white relative">
      
      <TourHero tour={tourData} isFavorite={isFavorite} toggleFavorite={toggleFavorite} />

      <div className="container mx-auto px-4 sm:px-6 -mt-10 relative z-30">
        {/* ✨ НОВ, СТАТИЧЕН БАНЕР "ВОДЕНА ОТ ПОЛИ" ✨ */}
        {isLedByPoli && (
          <div className="mb-8 w-full bg-gradient-to-r from-brand-gold via-[#e8c872] to-brand-gold text-brand-dark py-4 sm:py-5 rounded-3xl shadow-[0_10px_30px_rgba(212,175,55,0.2)] border border-white/40 overflow-hidden relative">
            {/* Декоративен отблясък */}
            <div className="absolute inset-0 bg-white/20 w-1/2 h-full skew-x-12 -translate-x-full animate-[shimmer_3s_infinite] motion-reduce:hidden"></div>
            
            <div className="relative max-w-7xl mx-auto px-4 flex items-center justify-center gap-3">
              <Star size={18} className="animate-pulse motion-reduce:animate-none shrink-0 fill-brand-dark text-brand-dark" />
              <p className="text-xs sm:text-sm font-black uppercase tracking-[0.15em] sm:tracking-[0.2em] text-center">
                Тази екскурзия е водена лично от Поли
              </p>
              <Star size={18} className="animate-pulse motion-reduce:animate-none shrink-0 fill-brand-dark text-brand-dark" />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          
          <div className="lg:col-span-8 space-y-12 pt-10 lg:pt-0">

            <TourTabs 
                tour={tourData} 
                galleryImages={galleryImages} 
                galleryCaptions={gallery.map(g => g.caption)}
                onImageClick={setSelectedImageIndex}
                openDetail={openDetail}
                onOpenDetail={setOpenDetail}
                onCloseDetail={() => setOpenDetail(null)}
                onOpenInquiry={() => setShowInquiryModal(true)}
            />
          </div>

          <div className="lg:col-span-4">
            <div className="sticky top-28 space-y-6 pt-10 lg:pt-0">
                <TourSidebar
                  tour={tourData} 
                  relatedPosts={relatedPostsData} 
                  onOpenInquiry={() => setShowInquiryModal(true)} 
                  onOpenDetail={setOpenDetail}
                />
            </div>
          </div>
          
        </div>
      </div>

      <SimilarTours currentTour={tourData} initialTours={similarToursData} />
      <TopDestinations initialDestinations={topDestinationsData?.destinations} counts={topDestinationsData?.counts} />
      
      <ImageModal isOpen={selectedImageIndex !== null} image={selectedImageIndex !== null ? galleryImages[selectedImageIndex] : ''} caption={selectedImageIndex !== null ? (gallery[selectedImageIndex]?.caption || '') : ''} currentIndex={selectedImageIndex ?? 0} totalCount={galleryImages.length} images={galleryImages} onClose={() => setSelectedImageIndex(null)} onNext={() => setSelectedImageIndex(prev => prev !== null && prev < galleryImages.length - 1 ? prev + 1 : prev)} onPrev={() => setSelectedImageIndex(prev => prev !== null && prev > 0 ? prev - 1 : prev)} hasNext={selectedImageIndex !== null && selectedImageIndex < galleryImages.length - 1} hasPrev={selectedImageIndex !== null && selectedImageIndex > 0} />
      {/* Същата форма като в менюто и на „Контакти“ (имейлът е задължителен, две стъпки), с този тур избран */}
      <InquiryDialog open={showInquiryModal} onClose={() => setShowInquiryModal(false)} defaultTourSlug={tourData.id} source="tour_page" />

      <style jsx global>{`.inquiry-input { width: 100%; padding: 1rem 1.2rem; background: #f3f4f6; border: 2px solid transparent; border-radius: 1rem; outline: none; font-size: 0.95rem; transition: 0.3s; font-weight: 500; color: #1f2937; } .inquiry-input:focus { border-color: #c5a35d; background: #fff; box-shadow: 0 4px 20px rgba(197, 163, 93, 0.1); } .inquiry-input::placeholder { color: #9ca3af; }`}</style>

      {/* ── STICKY MOBILE CTA BAR ── hidden on lg+ (sidebar handles desktop) */}
      <div
        className={`lg:hidden fixed bottom-0 left-0 right-0 z-[90] transition-all duration-500 ${
          showMobileBar && !showInquiryModal && !openDetail
            ? 'translate-y-0 opacity-100'
            : 'translate-y-full opacity-0 pointer-events-none'
        }`}
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {/* Soft shadow fade above the bar */}
        <div className="h-8 bg-gradient-to-t from-black/10 to-transparent pointer-events-none" />

        <div className="bg-white border-t border-gray-100 shadow-[0_-8px_30px_rgba(0,0,0,0.10)] px-4 py-3 flex items-center gap-3">

          {/* Price block */}
          <div className="flex flex-col min-w-0 flex-shrink-0">
            {hasActivePromo(tourData) ? (
              <>
                <span className="text-[10px] font-black uppercase tracking-widest text-gray-400 leading-none mb-0.5">Промо цена</span>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-xs text-gray-400 line-through leading-none">{formatPrice(tourData.price)}</span>
                  <span className="text-xl font-black text-red-500 leading-none">{formatPrice(tourData.discountPrice)}</span>
                </div>
              </>
            ) : (
              <>
                <span className="text-[10px] font-black uppercase tracking-widest text-gray-400 leading-none mb-0.5">Цена от</span>
                <span className="text-xl font-black text-brand-dark leading-none">{formatPrice(tourData.price)}</span>
              </>
            )}
          </div>

          {/* Divider */}
          <div className="w-px h-10 bg-gray-100 flex-shrink-0" />

          {/* Group status pill */}
          {tourData.groupStatus === 'last-places' && (
            <span className="hidden xs:flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-amber-700 bg-amber-50 px-2.5 py-1.5 rounded-full border border-amber-200 shrink-0">
              <Flame size={10} /> Последни места
            </span>
          )}
          {tourData.groupStatus === 'confirmed' && (
            <span className="hidden xs:flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-1.5 rounded-full border border-emerald-200 shrink-0">
              <CheckCircle2 size={10} /> Потвърдена
            </span>
          )}

          {/* CTA button — fills remaining space */}
          {tourData.groupStatus === 'sold-out' ? (
            <button
              disabled
              className="flex-1 flex items-center justify-center gap-2 bg-gray-200 text-gray-400 py-3.5 rounded-2xl font-black uppercase text-xs tracking-widest cursor-not-allowed"
            >
              Изчерпана
            </button>
          ) : (
            <button
              onClick={() => setShowInquiryModal(true)}
              className="flex-1 flex items-center justify-center gap-2 bg-brand-dark text-white py-3.5 rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-brand-gold hover:text-brand-dark active:scale-95 transition-all shadow-lg shadow-brand-dark/20"
            >
              <Send size={15} />
              Запитване
            </button>
          )}
        </div>
      </div>
      {/* ── END STICKY BAR ── */}
    </div>
  );
}