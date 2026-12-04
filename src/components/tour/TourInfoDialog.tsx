"use client";

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useBackToClose } from '@/lib/hooks/useBackToClose';
import { useScrollLock } from '@/lib/hooks/useScrollLock';
import { useBackdropClose } from '@/lib/hooks/useBackdropClose';

// Общият прозорец за детайлите на тура: „Какво включва“, „Допълнителни екскурзии“, „Полети“, „Документи“.
// Същото поведение като „Запитване“ (InquiryDialog): на телефон излиза отдолу като лист (палецът стига всичко),
// на по-широк екран е в центъра. Затваря се с X, Escape, клик извън него и бутона Назад; страницата отдолу не
// скролва; Tab обикаля само вътре; при затваряне фокусът се връща на бутона, който го е отворил.
// Плаващите бутони (чат, „нагоре“, бисквитки) се скриват, докато е отворен (data-dialog-open, globals.css).

export type DialogTone = 'gold' | 'emerald' | 'sky' | 'slate';

export const TONES: Record<DialogTone, string> = {
  gold: 'bg-brand-gold/15 text-brand-goldDeep',
  emerald: 'bg-emerald-50 text-emerald-700',
  sky: 'bg-sky-50 text-sky-700',
  slate: 'bg-slate-100 text-brand-dark',
};

interface TourInfoDialogProps {
  open: boolean;
  onClose: () => void;
  icon: ReactNode;
  tone?: DialogTone;
  /** Малкият надпис над заглавието („По желание“, „Пакетни услуги“…) */
  eyebrow?: string;
  title: string;
  /** Един ред под заглавието — брой, кратко обяснение */
  subtitle?: ReactNode;
  children: ReactNode;
  /** Долната лента — CTA бутоните; остава видима, докато съдържанието се скролва */
  footer?: ReactNode;
}

export default function TourInfoDialog({ open, onClose, icon, tone = 'gold', eyebrow, title, subtitle, children, footer }: TourInfoDialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useBackToClose(open, onClose);
  useScrollLock(open);
  const backdrop = useBackdropClose(onClose);

  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const opener = document.activeElement as HTMLElement | null;
    html.dataset.dialogOpen = 'tour-info';
    requestAnimationFrame(() => panelRef.current?.focus({ preventScroll: true }));
    return () => {
      if (html.dataset.dialogOpen === 'tour-info') delete html.dataset.dialogOpen;
      // Връщаме фокуса там, откъдето е отворен (клавиатура / екранен четец), без да мърдаме страницата
      opener?.focus?.({ preventScroll: true });
    };
  }, [open]);

  // Само в браузъра (портал към document.body) — прозорецът се отваря след клик, на сървъра никога не е отворен
  if (!open || typeof document === 'undefined') return null;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== 'Tab') return;
    const focusable = panelRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])');
    if (!focusable || focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  // Порталът е задължителен: прозорецът се рендерира вътре в съдържанието на тура, а там родителят е с
  // space-y-10 (margin-top: 2.5rem на всяко дете). Margin важи и за position: fixed — затова на телефон целият
  // лист беше изместен 40px надолу и бутонът „Изпрати запитване“ излизаше наполовина под екрана.
  return createPortal(
    <>
      <div aria-hidden="true" className="dialog-backdrop-in fixed inset-x-0 top-0 z-[300] h-[100lvh] bg-brand-dark/60" {...backdrop} />
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[301] flex h-[100dvh] items-end justify-center sm:items-center sm:p-4">
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          onKeyDown={handleKeyDown}
          className="dialog-in pointer-events-auto flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-[2rem] bg-white shadow-[0_24px_60px_-12px_rgba(15,23,42,0.5)] outline-none sm:max-h-[88dvh] sm:max-w-2xl sm:rounded-[2rem]"
        >
          {/* Заглавна лента — не скролва */}
          <div className="flex items-start gap-4 border-b border-slate-100 px-5 pb-4 pt-5 sm:px-7 sm:pt-6">
            <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${TONES[tone]}`} aria-hidden="true">
              {icon}
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              {eyebrow && (
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-brand-goldDeep">{eyebrow}</p>
              )}
              <h2 id={titleId} className="font-serif text-2xl italic leading-tight text-brand-dark sm:text-[28px]">{title}</h2>
              {subtitle && <p className="mt-1 text-[13px] leading-snug text-slate-600">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={`Затвори „${title}“`}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-brand-dark transition-colors hover:bg-brand-dark hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-dark"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>

          {/* min-h-0 — без него флекс колоната не дава на съдържанието да се свие и то се изрязва вместо да скролва */}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-7">
            {children}
          </div>

          {footer && (
            <div className="border-t border-slate-100 bg-slate-50/80 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-7">
              {footer}
            </div>
          )}
        </div>
      </div>
    </>,
    document.body,
  );
}
