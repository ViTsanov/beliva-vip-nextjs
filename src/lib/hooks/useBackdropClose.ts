import { useRef } from 'react';
import type React from 'react';

// Затваряне на прозорец с докосване/клик по тъмния фон около него — БЕЗ „призрачния клик“ на телефон.
//
// Защо не onMouseDown: на телефон едно докосване праща touchstart → touchend → mousedown → mouseup → click.
// Ако прозорецът се затвори още на mousedown, той изчезва от екрана, а идващият след него click попада върху
// това, което е било ПОД фона — линк към екскурзия, бутон, менюто… Отваряше се друга страница или тя скачаше
// нагоре „без причина“ (точно така изглеждаше затварянето на прозореца за отзив).
//
// Затова затваряме на click — последното събитие от докосването, след него няма какво да „пропадне“ отдолу.
// И само ако натискането е ЗАПОЧНАЛО върху фона: маркиране на текст в полето, завършено с пръст/мишка извън
// прозореца, не го затваря.
export function useBackdropClose(onClose: () => void, enabled = true) {
  const pressedOnBackdrop = useRef(false);
  return {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      pressedOnBackdrop.current = e.target === e.currentTarget;
    },
    onClick: (e: React.MouseEvent<HTMLElement>) => {
      const fromBackdrop = pressedOnBackdrop.current && e.target === e.currentTarget;
      pressedOnBackdrop.current = false;
      if (fromBackdrop && enabled) onClose();
    },
  };
}
