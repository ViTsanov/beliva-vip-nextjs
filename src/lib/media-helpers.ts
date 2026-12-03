// src/lib/media-helpers.ts
import { db } from './firebase';
import { collection, getDocs } from 'firebase/firestore';
import { getAdminDb } from './firebaseAdmin';
import { canonicalCountry } from './constants';

// Взима ВСИЧКИ снимки от Media Library наведнъж — извикващият код после търси в тях за няколко държави,
// вместо да прави отделна заявка за всяка (напр. DestinationsSection.tsx показва 8 държави наведнъж).
// Подредени като в самата библиотека (най-новите първи), за да е „първата“ снимка същата, която виждаш там.
//
// САМО за сървърни компоненти: колекцията media НЕ е публично четима в живата база, затова четем през
// Admin SDK (връщаме само име и URL). Ако Admin SDK не е конфигуриран (напр. локално без GA4 ключове),
// пробваме клиентския SDK — при отказ просто няма снимки и страниците падат на снимка от тур.
export async function fetchAllMedia(): Promise<{ name?: string; url?: string }[]> {
  try {
    const snap = await getAdminDb().collection('media').orderBy('createdAt', 'desc').get();
    return snap.docs.map(d => ({ name: d.get('name'), url: d.get('url') }));
  } catch (adminErr) {
    try {
      const mediaSnap = await getDocs(collection(db, "media"));
      return mediaSnap.docs.map(d => ({ name: d.get('name'), url: d.get('url') }));
    } catch (e) {
      console.error("[fetchAllMedia]", adminErr, e);
      return [];
    }
  }
}

// Намира представителна снимка за държава — първата в Media Library с име „<Държава> hero“. Същият
// pattern, който автоматизацията ползва за hero снимките на туровете — тук е за снимката на цялата
// държава (destinations страници, „Дестинации за всеки вкус“), вместо снимка на случаен тур.
// Името може да е и с друго изписване на държавата („Доминикана hero“ → Доминиканска република).
// Ръчно избрани снимки за държави, при които „<Държава> hero“ от Media Library не е подходяща (стояха Rainbow
// Mountain за Чили и т.н.). Печелят пред Media Library навсякъде: атласа, страницата на държавата, началната.
// Снимките са от нашия bucket (вече с готови размери). За да управляваш държавата пак от админа — махни реда.
const COUNTRY_HERO_OVERRIDES: Record<string, string> = {
  'Мексико': 'https://storage.googleapis.com/belivavip-images/i/d9844e39af962337-2000/2000.webp', // Чичен Ица
  'Бразилия': 'https://storage.googleapis.com/belivavip-images/i/79bb9fa125c846f1-2000/2000.webp', // Исус Христос Спасителя, Рио
  'Чили': 'https://storage.googleapis.com/belivavip-images/i/95418238c7a560b4-2000/2000.webp', // Сантяго
};

export function findCountryHeroImage(allMedia: { name?: string; url?: string }[], country: string): string | null {
  const override = COUNTRY_HERO_OVERRIDES[country] ?? COUNTRY_HERO_OVERRIDES[canonicalCountry(country)];
  if (override) return override;
  const countryLower = country.toLowerCase();
  const target = canonicalCountry(country);
  const match = allMedia.find(m => {
    const n = (m.name || '').toLowerCase();
    if (!m.url || !n.includes('hero')) return false;
    return n.includes(countryLower) || canonicalCountry(n.replace(/hero/g, '').trim()) === target;
  });
  return match?.url || null;
}
