// Данните на /destinations, които страницата (сървърът) смята и подава на компонентите на атласа.
export type AtlasCountry = {
  slug: string;
  name: string;
  img: string | null;
  tours: number;
  price: string | null;
  nextDeparture: string | null;
  poli: boolean;
};

export type AtlasContinent = {
  id: string;
  key: string;
  name: string;
  bg: string;
  ink: string;
  shape: string;
  tours: number;
  countries: AtlasCountry[];
};

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const focusRing = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-brand-gold';
