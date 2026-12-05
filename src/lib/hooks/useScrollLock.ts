import { useEffect } from 'react';

// Блокира скрола на страницата зад отворен плаващ панел (филтри, търсачка, запитване, отзиви, мобилното меню…),
// докато `locked` е true. Скролът остава възможен само вътре в самия панел.
//
// ЗАЩО ВЕЧЕ НЕ „ЗАКРЕПВАМЕ“ <body> (position: fixed): на iPhone (Safari) началната страница е над 40 000px висока.
// Закрепеното тяло става един огромен слой и паметта на Safari свършва — при затваряне на прозореца за отзив
// страницата се презареждаше сама или излизаше „Възникна повторен проблем…“ (сривът се повтаря). Освен това
// закрепването мести страницата (scrollY става 0) и я връща при затваряне — оттам идваха и скоковете.
//
// Сега страницата си стои на мястото:
// - `overflow: hidden` на <html> — спира скрола с колелцето/клавиатурата, а на iPhone (iOS 16+) и с пръст;
// - за по-старите iPhone и браузъра във Facebook: докосване, което би скролнало страницата, се спира
//   (touchmove → preventDefault), освен ако е вътре в панел, който сам има какво да скролне;
// - мястото на лентата за скрол (desktop) пази `scrollbar-gutter: stable` в globals.css — нищо не помръдва.
// - Брояч: два панела един върху друг не освобождават страницата твърде рано.
// - data-scroll-locked на <html> — менюто (Navbar) не преценява вида си, докато е заключено.

let locks = 0;
let saved: { overflow: string; overscroll: string; paddingRight: string } | null = null;

// Има ли между целта на докосването и страницата елемент, който сам може да се скролне (самият панел)?
function insideScrollable(target: EventTarget | null): boolean {
  let el = target instanceof Element ? target : null;
  while (el && el !== document.body && el !== document.documentElement) {
    const style = getComputedStyle(el);
    const scrollsY = /(auto|scroll)/.test(style.overflowY) && el.scrollHeight > el.clientHeight + 1;
    const scrollsX = /(auto|scroll)/.test(style.overflowX) && el.scrollWidth > el.clientWidth + 1;
    if (scrollsY || scrollsX) return true;
    el = el.parentElement;
  }
  return false;
}

function blockTouchMove(e: TouchEvent) {
  if (e.touches.length > 1) return; // щипване за увеличение — оставяме го
  if (!insideScrollable(e.target)) e.preventDefault();
}

function lock() {
  if (locks++ > 0) return;
  const html = document.documentElement;
  const scrollbarWidth = window.innerWidth - html.clientWidth;
  saved = { overflow: html.style.overflow, overscroll: html.style.overscrollBehavior, paddingRight: html.style.paddingRight };
  html.dataset.scrollLocked = '1';
  html.style.overflow = 'hidden';
  html.style.overscrollBehavior = 'none';
  if (scrollbarWidth > 0 && !CSS.supports('scrollbar-gutter', 'stable')) html.style.paddingRight = `${scrollbarWidth}px`;
  document.addEventListener('touchmove', blockTouchMove, { passive: false });
}

function unlock() {
  if (--locks > 0 || !saved) return;
  const html = document.documentElement;
  html.style.overflow = saved.overflow;
  html.style.overscrollBehavior = saved.overscroll;
  html.style.paddingRight = saved.paddingRight;
  saved = null;
  document.removeEventListener('touchmove', blockTouchMove);
  delete html.dataset.scrollLocked;
  // Менюто пак следи скрола и веднага преценява вида си
  window.dispatchEvent(new Event('scroll'));
}

export function useScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    lock();
    return unlock;
  }, [locked]);
}
