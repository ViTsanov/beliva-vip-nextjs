"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import CookieConsent from "./CookieConsent";
import ScrollToTop from "./ScrollToTop";

// Назад/Напред връща клиента точно докъдето е стигнал на страницата.
// Позициите се пазят в sessionStorage по адрес (път + параметри), докато клиентът скролва и в момента на клик
// по линк. При навигация с Назад/Напред (popstate) възстановяваме запазената позиция — щом страницата е
// достатъчно висока (снимките и секциите се дорисуват), иначе опитваме пак на следващия кадър, до ~1 секунда.
// При обикновен клик по линк новата страница започва най-горе, както досега.
const SCROLL_KEY = 'beliva-scroll';
const pageKey = () => window.location.pathname + window.location.search;
let lastPop = { at: 0, href: '' };

function readPositions(): Record<string, number> {
  try {
    return JSON.parse(sessionStorage.getItem(SCROLL_KEY) || '{}');
  } catch {
    return {};
  }
}

function savePosition() {
  // Отворен прозорец е закрепил страницата и scrollY е 0 — това не е истинската позиция (useScrollLock.ts)
  if (document.documentElement.dataset.scrollLocked) return;
  try {
    const all = readPositions();
    delete all[pageKey()];
    all[pageKey()] = Math.round(window.scrollY);
    const keys = Object.keys(all);
    if (keys.length > 60) delete all[keys[0]];
    sessionStorage.setItem(SCROLL_KEY, JSON.stringify(all));
  } catch {
    // частен режим / пълно хранилище — просто без запомняне
  }
}

function restorePosition(y: number) {
  let frames = 0;
  const attempt = () => {
    const reachable = document.documentElement.scrollHeight - window.innerHeight >= y - 2;
    if (reachable || frames++ > 60) window.scrollTo({ top: y, left: 0, behavior: 'instant' });
    else requestAnimationFrame(attempt);
  };
  attempt();
}

export default function LayoutWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // Запомняне на позицията: докато се скролва (с малко закъснение) и веднага при клик по линк
  useEffect(() => {
    let timer = 0;
    const onScroll = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(savePosition, 150);
    };
    const onLinkClick = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest?.('a[href]')) {
        window.clearTimeout(timer);
        savePosition();
      }
    };
    const onPop = () => { lastPop = { at: Date.now(), href: window.location.href }; };
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('click', onLinkClick, true);
    window.addEventListener('popstate', onPop);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('click', onLinkClick, true);
      window.removeEventListener('popstate', onPop);
    };
  }, []);

  // 1. ЛОГИКА ЗА СКРОЛВАНЕ ПРИ ВСЯКА СМЯНА НА ПЪТЯ
  useEffect(() => {
    // Назад/Напред → връщаме запазената позиция вместо най-горе
    const fromHistory = lastPop.href === window.location.href && Date.now() - lastPop.at < 2000;
    if (fromHistory) {
      const y = readPositions()[pageKey()];
      if (typeof y === 'number' && y > 0) restorePosition(y);
      return;
    }

    // Това ще се изпълнява всеки път, когато 'pathname' се промени.
    // Ако адресът сочи секция (напр. /#poli от търсачката) — отиваме при нея, а не най-горе.
    // #tours-grid си има собствено плавно скролване в ToursGrid.
    const hash = decodeURIComponent(window.location.hash.slice(1));
    // #tours-grid: ToursGrid сам скролва плавно до каталога. Тук НЕ скролваме към върха — този ефект (на родителя)
    // се изпълнява СЛЕД ефекта на ToursGrid и иначе отменяше скрола му (понякога страницата оставаше горе).
    if (hash === 'tours-grid') return;
    const target = hash ? document.getElementById(hash) : null;
    // behavior 'instant' — без плавното скролиране от globals.css, което може да бъде изпреварено и да остави
    // новата страница по средата
    if (target) target.scrollIntoView({ behavior: 'instant' });
    else window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]); // 👈 Добавихме 'pathname' като зависимост

  // Списък с пътища, където НЕ искаме навигация и футър. "/checkout" е добавен — тази страница е изцяло
  // самостоятелна (клиентът попълва данни и плаща, навигацията би била само разсейваща вниманието).
  const isHidden = pathname.startsWith("/login-vip") || pathname.startsWith("/admin-beliva-2025") || pathname.startsWith("/checkout") || pathname.startsWith("/operator-view");

  if (isHidden) {
    return <>{children}</>;
  }

  return (
    <>
      <Navbar />
      <main className="min-h-screen"> {/* Добавяме min-h-screen за стабилност */}
        {children}
      </main>
      {/* На началната страница footer-ът се слага върху фона на CTA секцията (brand-mist) —
          така тъмните закръглени ъгли (rounded-t-[3rem]) изглеждат като продължение на нея.
          На останалите страници нямаме CTA секция, затова фонът е прозрачен/кремав. */}
      {pathname === '/' ? (
        <div className="bg-brand-mist">
          <Footer />
        </div>
      ) : (
        <Footer />
      )}
      <CookieConsent />
      <ScrollToTop />
    </>
  );
}