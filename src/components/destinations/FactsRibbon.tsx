// Леко наклонената тъмносиня лента с факти между главите. Текстът бавно се плъзга (.atlas-marquee в globals.css);
// при „намалено движение“ стои на място. Второто копие на текста е само за безкрайното плъзгане — скрито за четците.
export default function FactsRibbon({ facts }: { facts: string[] }) {
  if (facts.length === 0) return null;
  const row = (hidden: boolean) => (
    <ul aria-hidden={hidden || undefined} className="flex shrink-0 items-center gap-8 pr-8 md:gap-10 md:pr-10">
      {facts.map((f, i) => (
        <li key={i} className="flex shrink-0 items-center gap-8 md:gap-10">
          <span className="whitespace-nowrap font-serif text-[22px] italic text-white md:text-[30px]">{f}</span>
          <span aria-hidden="true" className="text-brand-gold">✦</span>
        </li>
      ))}
    </ul>
  );
  return (
    <section aria-label="Любопитни факти" className="overflow-hidden py-10 md:py-16">
      <div className="-mx-10 -rotate-[2.5deg] bg-brand-dark py-5 md:py-7">
        <div className="atlas-marquee flex w-max">
          {row(false)}
          {row(true)}
        </div>
      </div>
    </section>
  );
}
