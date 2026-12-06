// Картинките до името в отзивите — нарисувани портрети (SVG, без снимки): мъж, жена, семейство, двойка,
// турист, туристка, мъж и жена с очила (по-възрастни) — или само първата буква от името.
// Ползват се във формата за отзив, в картите с отзиви и в прозореца за четене.
// avatarId в базата: старите стойности ('none' | 'man' | 'woman' | 'family') си остават същите, затова и старите
// отзиви се показват с новите портрети.

import type { ReactNode } from 'react';

export const REVIEW_AVATARS = [
  { id: 'man', label: 'Мъж' },
  { id: 'woman', label: 'Жена' },
  { id: 'family', label: 'Семейство' },
  { id: 'couple', label: 'Двойка' },
  { id: 'traveler', label: 'Турист' },
  { id: 'traveler-woman', label: 'Туристка' },
  { id: 'grandpa', label: 'Мъж' },
  { id: 'grandma', label: 'Жена' },
  { id: 'none', label: 'Буква' },
] as const;

export type ReviewAvatarId = (typeof REVIEW_AVATARS)[number]['id'];
export const REVIEW_AVATAR_IDS: readonly string[] = REVIEW_AVATARS.map(a => a.id);

const NAVY = '#0f172a';
const GOLD = '#d4af37';

const SKIN = {
  light: ['#f7cfb0', '#e9ad8c'],
  medium: ['#e5ab83', '#cf8d63'],
  tan: ['#c98e66', '#ad7350'],
  deep: ['#8f5b3d', '#74462d'],
} as const;

type HairStyle = 'quiff' | 'short' | 'long' | 'bun' | 'bob' | 'curly' | 'senior' | 'kid' | 'none';

interface Look {
  skin: keyof typeof SKIN;
  hair: string;
  hairShade: string;
  style: HairStyle;
  shirt: string;
  shirtShade: string;
  collar?: string;
  lashes?: boolean;
  beard?: boolean;
  mustache?: boolean;
  glasses?: boolean;
  necklace?: boolean;
  earrings?: boolean;
  hat?: 'cap' | 'sun';
  hatColor?: string;
}

// Косата зад главата (дълга коса, кок, къдрици) — рисува се преди лицето
function HairBack({ look }: { look: Look }) {
  const { hair, hairShade } = look;
  switch (look.style) {
    case 'long':
      return (
        <>
          <path d="M29 44 C27 24 37 15 50 15 C63 15 73 24 71 44 L73 74 C67 79 58 78 55 73 L45 73 C42 78 33 79 27 74 Z" fill={hair} />
          <path d="M64 30 C70 40 70 56 73 74 C69 77 64 77 61 75 C65 62 66 46 64 30 Z" fill={hairShade} opacity="0.55" />
        </>
      );
    case 'bob':
      return <path d="M30 44 C28 26 38 17 50 17 C62 17 72 26 70 44 L71 59 C67 62 62 61 60 57 L40 57 C38 61 33 62 29 59 Z" fill={hair} />;
    case 'bun':
      return <circle cx="50" cy="16" r="8" fill={hair} />;
    case 'curly':
      return (
        <g fill={hair}>
          {[[34, 26, 9], [50, 19, 10], [66, 26, 9], [29, 40, 8.5], [71, 40, 8.5], [30, 54, 7.5], [70, 54, 7.5], [42, 20, 8], [58, 20, 8]].map(([cx, cy, r], i) => (
            <circle key={i} cx={cx} cy={cy} r={r} />
          ))}
        </g>
      );
    default:
      return null;
  }
}

// Косата пред главата (над челото)
function HairFront({ look }: { look: Look }) {
  const { hair, hairShade } = look;
  switch (look.style) {
    case 'quiff':
      return (
        <>
          <path d="M32.5 41 C29 25 38 13 51 12 C61 11.5 69 16 70 25 C71 30 69.5 35 67.5 40 C66 33 62 29.5 56 28.5 C48 27.5 40 29 36 32 C34 34.5 33 37.5 32.5 41 Z" fill={hair} />
          <path d="M40 22 C46 17 56 15 64 18 M44 26 C50 21 58 20 66 23 M38 18 C44 14 52 13 58 14" stroke={hairShade} strokeWidth="1.4" strokeLinecap="round" fill="none" opacity="0.7" />
        </>
      );
    case 'short':
      return <path d="M32.5 39 C31 25 39 18 50 18 C61 18 69 25 67.5 39 C64 32 58 28.5 50 28.5 C42 28.5 36 32 32.5 39 Z" fill={hair} />;
    case 'kid':
      return <path d="M33 39 C31 24 40 18 50 18 C60 18 69 24 67 39 C66 34 63 31 60 30 L58 26 L55 30 L51 26 L48 30 L44 26 L42 31 C38 32 35 35 33 39 Z" fill={hair} />;
    case 'long':
      return <path d="M33 41 C32 26 40 19 50 19 C60 19 68 26 67 40 C62 35 57 29 54 25 C50 32 42 37 33 41 Z" fill={hair} />;
    case 'bob':
      return <path d="M32.5 40 C33 27 41 20 50 20 C59 20 67 27 67.5 40 C61 34 51 31 43 33 C38 34.5 35 37 32.5 40 Z" fill={hair} />;
    case 'bun':
      return <path d="M33 40 C33 27 41 20.5 50 20.5 C59 20.5 67 27 67 40 C63 32.5 57 29 50 29 C43 29 37 32.5 33 40 Z" fill={hair} />;
    case 'curly':
      return (
        <g fill={hair}>
          {[[38, 29, 5.5], [45, 26, 5.5], [52, 25.5, 5.5], [59, 27, 5.5], [64.5, 31, 5]].map(([cx, cy, r], i) => (
            <circle key={i} cx={cx} cy={cy} r={r} />
          ))}
        </g>
      );
    case 'senior':
      return (
        <>
          <path d="M32 44 C31 35 32.5 29 36.5 26 C35.5 32 35.5 38 35.5 45 Z M68 44 C69 35 67.5 29 63.5 26 C64.5 32 64.5 38 64.5 45 Z" fill={hair} />
          <path d="M38 26.5 C43 22.5 57 22.5 62 26.5 C57 24.5 43 24.5 38 26.5 Z" fill={hair} />
        </>
      );
    default:
      return null;
  }
}

function Bust({ look }: { look: Look }) {
  const [skin, shade] = SKIN[look.skin];
  const ink = '#3a2620';
  return (
    <>
      <HairBack look={look} />
      {/* Рамене и блуза (продължават под кръга — при групите всеки е по-малък) */}
      <path d="M8 130 L10 100 C12 83 28 74.5 50 74.5 C72 74.5 88 83 90 100 L92 130 Z" fill={look.shirt} />
      <path d="M74 78.5 C83 83 88 91 90 100 L92 130 L82 130 C82 108 80 92 74 78.5 Z" fill={look.shirtShade} />
      {/* Шия */}
      <path d="M41.5 55 L58.5 55 L59.5 76 Q50 83 40.5 76 Z" fill={skin} />
      <path d="M41.6 57 Q50 66 58.4 57 L58.7 63 Q50 71 41.4 63 Z" fill={shade} opacity="0.75" />
      <path d="M38.5 75.5 Q50 87 61.5 75.5" stroke={look.collar ?? '#ffffff'} strokeWidth="3.2" fill="none" strokeLinecap="round" />
      {look.necklace && (
        <g fill="#fffaf0" stroke="#e5dcc8" strokeWidth="0.3">
          {[[41, 78.5], [44, 81.4], [47.2, 83], [50.5, 83.3], [53.8, 82.6], [56.8, 80.8], [59.4, 78]].map(([cx, cy], i) => <circle key={i} cx={cx} cy={cy} r="1.25" />)}
        </g>
      )}
      {/* Уши и глава */}
      <ellipse cx="32.6" cy="45" rx="3.6" ry="5.2" fill={skin} />
      <ellipse cx="67.4" cy="45" rx="3.6" ry="5.2" fill={shade} />
      <path d="M33 40 C33 26.5 41 20 50 20 C59 20 67 26.5 67 40 C67 52.5 60.5 62.5 50 63.5 C39.5 62.5 33 52.5 33 40 Z" fill={skin} />
      <path d="M58.5 22.5 C64 26.5 67 33 67 40 C67 52.5 60.5 62.5 50 63.5 C56.5 58.5 60 49.5 60 40.5 C60 32.5 59.6 27 58.5 22.5 Z" fill={shade} opacity="0.55" />
      {earringsOrNull(look)}
      {/* Лице */}
      <path d="M39.5 37.2 Q43 35 46.6 36.8 M53.4 36.8 Q57 35 60.5 37.2" stroke={look.hairShade} strokeWidth="1.8" strokeLinecap="round" fill="none" />
      <ellipse cx="43" cy="42.6" rx="2" ry="2.5" fill={ink} />
      <ellipse cx="57" cy="42.6" rx="2" ry="2.5" fill={ink} />
      <circle cx="43.7" cy="41.8" r="0.65" fill="#fff" />
      <circle cx="57.7" cy="41.8" r="0.65" fill="#fff" />
      {look.lashes && <path d="M40.6 41.2 L39.4 40.2 M59.4 41.2 L60.6 40.2" stroke={ink} strokeWidth="1" strokeLinecap="round" />}
      <path d="M50.3 44.5 Q48.6 49 50.8 50" stroke={shade} strokeWidth="1.5" strokeLinecap="round" fill="none" />
      <ellipse cx="39.5" cy="50.3" rx="3" ry="1.7" fill="#f2846f" opacity="0.28" />
      <ellipse cx="60.5" cy="50.3" rx="3" ry="1.7" fill="#f2846f" opacity="0.28" />
      {look.beard && (
        <>
          <path d="M34.5 45 C34.5 58 41.5 66.5 50 66.5 C58.5 66.5 65.5 58 65.5 45 C63.5 52.5 59 56.5 55.5 55.2 C52.5 54.2 47.5 54.2 44.5 55.2 C41 56.5 36.5 52.5 34.5 45 Z" fill={look.hair} />
          <path d="M44 51.6 Q50 48.4 56 51.6 Q50 50.6 44 51.6 Z" fill={look.hair} />
        </>
      )}
      <path d="M44.8 53.2 Q50 58.6 55.2 53.2 Q50 54.6 44.8 53.2 Z" fill="#ffffff" stroke="#b9584c" strokeWidth="1" strokeLinejoin="round" />
      {look.mustache && <path d="M44.2 52 Q47 49.2 50 50.8 Q53 49.2 55.8 52 Q50 51.2 44.2 52 Z" fill={look.hair} />}
      <HairFront look={look} />
      {look.glasses && (
        <g fill="#ffffff" fillOpacity="0.18" stroke="#1f2937" strokeWidth="1.3">
          <circle cx="43" cy="42.6" r="5" />
          <circle cx="57" cy="42.6" r="5" />
          <path d="M48 42 Q50 40.8 52 42 M38 41.6 L33.8 40.4 M62 41.6 L66.2 40.4" fill="none" />
        </g>
      )}
      {look.hat === 'cap' && (
        <>
          <path d="M32.5 34 C32.5 21 40.5 15.5 50 15.5 C59.5 15.5 67.5 21 67.5 34 C60 31 40 31 32.5 34 Z" fill={look.hatColor} />
          <path d="M50 31.2 C59 30 71 30.8 78 34.4 C71 36 59 35 50 34.2 Z" fill={look.hatColor} />
          <path d="M50 31.2 C59 30 71 30.8 78 34.4 C71 34.8 59 33.6 50 33 Z" fill="#000" opacity="0.18" />
          <circle cx="50" cy="16.5" r="1.4" fill="#000" opacity="0.2" />
        </>
      )}
      {look.hat === 'sun' && (
        <>
          <ellipse cx="50" cy="27" rx="29" ry="6.5" fill={look.hatColor} />
          <path d="M36 27 C36 13 64 13 64 27 Z" fill={look.hatColor} />
          <path d="M36.3 23.5 C44 22 56 22 63.7 23.5 L64 27 C56 25.6 44 25.6 36 27 Z" fill={NAVY} />
          <ellipse cx="50" cy="27.5" rx="29" ry="6.5" fill="none" stroke="#000" strokeOpacity="0.08" />
        </>
      )}
    </>
  );
}

function earringsOrNull(look: Look): ReactNode {
  if (!look.earrings) return null;
  return (
    <g fill={GOLD}>
      <circle cx="32.3" cy="51.3" r="1.5" />
      <circle cx="67.7" cy="51.3" r="1.5" />
    </g>
  );
}

const LOOKS: Record<string, Look> = {
  man: { skin: 'light', hair: '#8a5a44', hairShade: '#6b4332', style: 'quiff', shirt: '#f0883e', shirtShade: '#dd7027' },
  woman: { skin: 'medium', hair: '#4a2c20', hairShade: '#2f1b14', style: 'long', shirt: '#2a9d8f', shirtShade: '#21867a', lashes: true, earrings: true },
  traveler: { skin: 'tan', hair: '#3b2a22', hairShade: '#2a1d17', style: 'short', shirt: '#6b8e4e', shirtShade: '#5a7a40', beard: true, hat: 'cap', hatColor: NAVY },
  travelerWoman: { skin: 'deep', hair: '#1f1512', hairShade: '#140d0b', style: 'curly', shirt: '#f4b942', shirtShade: '#e0a12c', lashes: true, earrings: true, hat: 'sun', hatColor: '#e9cf99' },
  grandpa: { skin: 'light', hair: '#d6d3d1', hairShade: '#a8a29e', style: 'senior', shirt: '#475569', shirtShade: '#3b4757', collar: '#dbe4ef', glasses: true, mustache: true },
  grandma: { skin: 'medium', hair: '#d6d3d1', hairShade: '#a8a29e', style: 'bob', shirt: '#c0567a', shirtShade: '#a94667', lashes: true, necklace: true, glasses: true },
  dad: { skin: 'light', hair: '#3b2a22', hairShade: '#2a1d17', style: 'short', shirt: '#3b6ea5', shirtShade: '#2f5b8a' },
  mom: { skin: 'light', hair: '#b4532a', hairShade: '#8e3f1f', style: 'bun', shirt: '#e76f51', shirtShade: '#cf5a3d', lashes: true, earrings: true },
  kid: { skin: 'light', hair: '#c58b4b', hairShade: '#a06f38', style: 'kid', shirt: '#f4c542', shirtShade: '#e0ae2a' },
  partnerMan: { skin: 'medium', hair: '#2b1d17', hairShade: '#1a110d', style: 'quiff', shirt: NAVY, shirtShade: '#1e293b', collar: GOLD },
  partnerWoman: { skin: 'light', hair: '#d9a441', hairShade: '#b88426', style: 'long', shirt: '#f4f1ea', shirtShade: '#e2ddd0', collar: GOLD, lashes: true, earrings: true },
};

// Фонът на всеки портрет — меки цветове в тона на сайта
const BG: Record<string, string> = {
  man: '#fde7d3', woman: '#d9efec', family: '#fdf0c8', couple: '#efe6f6',
  traveler: '#e3eedb', 'traveler-woman': '#fbe9c2', grandpa: '#e2e8f0', grandma: '#f8e1e9',
};

const person = (key: string, x: number, y: number, s: number) => (
  <g key={key + x} transform={`translate(${x} ${y}) scale(${s})`}><Bust look={LOOKS[key]} /></g>
);

// Един човек — малко по-едър, за да запълни кръга
const single = (key: string) => <g transform="translate(-4.5 -1) scale(1.09)"><Bust look={LOOKS[key]} /></g>;

function Art({ id }: { id: string }) {
  switch (id) {
    case 'man': return single('man');
    case 'woman': return single('woman');
    case 'traveler': return single('traveler');
    case 'traveler-woman': return single('travelerWoman');
    case 'grandpa': return single('grandpa');
    case 'grandma': return single('grandma');
    case 'family':
      return <>{person('dad', -9, 14, 0.7)}{person('mom', 39, 18, 0.66)}{person('kid', 24, 44, 0.54)}</>;
    case 'couple':
      return <>{person('partnerMan', -7, 16, 0.72)}{person('partnerWoman', 36, 20, 0.7)}</>;
    default: return null;
  }
}

function Initial({ letter }: { letter: string }) {
  return (
    <>
      <rect width="100" height="100" fill={NAVY} />
      <text x="50" y="50" dy="0.35em" textAnchor="middle" fill={GOLD}
        style={{ fontFamily: 'var(--font-serif), Georgia, serif' }} fontStyle="italic" fontWeight="700" fontSize={letter.length > 1 ? 36 : 54}>
        {letter}
      </text>
    </>
  );
}

// Знак, че портретът е избран — златна отметка в бял кръг долу вдясно
function SelectedMark() {
  return (
    <svg viewBox="0 0 24 24" className="postmark pointer-events-none absolute -bottom-0.5 -right-0.5 h-[34%] w-[34%] max-h-7 max-w-7" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill={GOLD} stroke="#fff" strokeWidth="2" />
      <path d="M7 12.3 l3.2 3.2 l6.6 -6.8" stroke={NAVY} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

interface ReviewStampProps {
  avatarId?: string;
  name?: string;
  /** Размер в px; без него — цялата ширина на родителя */
  size?: number;
  /** Избран (във формата) — показва отметка */
  postmarked?: boolean;
  className?: string;
}

export function initialOf(name?: string): string {
  const letter = name?.trim().charAt(0);
  return letter ? letter.toUpperCase() : 'Аа';
}

export default function ReviewStamp({ avatarId, name, size, postmarked = false, className = '' }: ReviewStampProps) {
  const known = avatarId && avatarId !== 'none' && REVIEW_AVATAR_IDS.includes(avatarId);
  const box = size ? { width: size, height: size } : { width: '100%', aspectRatio: '1 / 1' };
  return (
    <span className={`relative inline-block shrink-0 ${className}`} style={box}>
      <span className="block h-full w-full overflow-hidden rounded-full ring-1 ring-black/5">
        <svg viewBox="0 0 100 100" className="block h-full w-full" aria-hidden="true">
          {known ? (
            <>
              <rect width="100" height="100" fill={BG[avatarId] ?? '#f1f5f9'} />
              <Art id={avatarId} />
            </>
          ) : (
            <Initial letter={initialOf(name)} />
          )}
        </svg>
      </span>
      {postmarked && <SelectedMark />}
    </span>
  );
}
