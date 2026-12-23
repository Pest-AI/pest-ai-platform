import { Eyebrow, Reveal } from "./shared";

export type Fact = { value: string; label: string };

/** Institutional band of key reference points, shown under a page hero. */
export function KeyFacts({
  eyebrow,
  facts,
  quote,
}: {
  eyebrow: string;
  facts: Fact[];
  quote?: string;
}) {
  return (
    <section className="border-y border-border bg-paper px-5 py-14 md:px-10 md:py-20">
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <Eyebrow>{eyebrow}</Eyebrow>
          {quote && (
            <p className="max-w-2xl font-display text-xl leading-snug text-forest md:text-right md:text-2xl">
              {quote}
            </p>
          )}
        </Reveal>
        <dl className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-[1.8rem] bg-border lg:grid-cols-4">
          {facts.map((f, i) => (
            <Reveal key={f.label} delay={i * 80} className="min-w-0 bg-paper p-6 md:p-8">
              <dt className="font-display text-3xl font-medium tracking-[-0.04em] text-forest md:text-5xl">
                {f.value}
              </dt>
              <dd className="mt-2 text-sm leading-snug text-ink-soft md:text-base">{f.label}</dd>
            </Reveal>
          ))}
        </dl>
      </div>
    </section>
  );
}
