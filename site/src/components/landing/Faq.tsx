import * as AccordionPrimitive from "@radix-ui/react-accordion";
import { ArrowUpRight, Mail, Phone, Plus } from "lucide-react";
import { faqsFor } from "@/content/faq";
import { EMAIL, Eyebrow, LOCATION, PHONE_DISPLAY, PHONE_TEL, Reveal, WHATSAPP_URL } from "./shared";
import { useI18n } from "@/i18n";

export function Faq() {
  const { tr, locale } = useI18n();
  return (
    <section id="faq" className="scroll-mt-16 bg-paper px-5 py-24 md:px-10 md:py-32">
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="mx-auto max-w-3xl text-center">
          <Eyebrow className="justify-center">
            {tr("Questions fréquentes", "Frequently asked questions")}
          </Eyebrow>
          <h2 className="mt-6 text-[2.4rem] leading-[1.05] md:text-6xl">
            {tr("Tout ce qu'il faut savoir sur", "Everything you need to know about")}{" "}
            <span className="text-leaf">PEST AI.</span>
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-ink-soft">
            {tr(
              "Nos produits, nos solutions, nos données et notre accompagnement : les réponses aux questions que l'on nous pose le plus souvent.",
              "Our products, solutions, data and support: answers to the questions we are asked most often.",
            )}
          </p>
        </Reveal>

        <Reveal delay={120} className="mx-auto mt-14 max-w-4xl">
          <AccordionPrimitive.Root
            type="single"
            collapsible
            defaultValue="faq-0"
            className="space-y-3"
          >
            {faqsFor(locale).map((f, i) => (
              <AccordionPrimitive.Item
                key={f.q}
                value={`faq-${i}`}
                className="group overflow-hidden rounded-[1.5rem] bg-mist ring-1 ring-transparent transition-[background-color,box-shadow] duration-500 hover:ring-leaf/30 data-[state=open]:bg-paper data-[state=open]:shadow-soft data-[state=open]:ring-border"
              >
                <AccordionPrimitive.Header>
                  <AccordionPrimitive.Trigger className="flex w-full cursor-pointer items-center justify-between gap-6 px-6 py-5 text-left md:px-8 md:py-6">
                    <span className="font-display text-lg leading-snug font-semibold tracking-tight text-forest md:text-[1.35rem]">
                      {f.q}
                    </span>
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-paper text-forest ring-1 ring-border transition-[transform,background-color,color] duration-500 group-data-[state=open]:rotate-45 group-data-[state=open]:bg-leaf group-data-[state=open]:text-on-dark group-data-[state=open]:ring-leaf">
                      <Plus className="h-4 w-4" />
                    </span>
                  </AccordionPrimitive.Trigger>
                </AccordionPrimitive.Header>
                <AccordionPrimitive.Content className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
                  <p className="max-w-3xl px-6 pb-7 text-[1.02rem] leading-relaxed text-ink-soft md:px-8">
                    {f.a}
                  </p>
                </AccordionPrimitive.Content>
              </AccordionPrimitive.Item>
            ))}
          </AccordionPrimitive.Root>

          <div className="mt-8 flex flex-col items-start justify-between gap-6 rounded-[1.75rem] bg-forest px-6 py-6 text-on-dark md:flex-row md:items-center md:px-8">
            <div>
              <p className="font-display text-xl font-semibold tracking-tight">
                {tr("Une autre question ?", "Another question?")}
              </p>
              <p className="mt-1 text-[0.95rem] text-on-dark-soft">
                {tr(
                  "Notre équipe vous répond rapidement.",
                  "Our team will get back to you quickly.",
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
              <a
                href={PHONE_TEL}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-on-dark/10 px-4 transition-colors hover:bg-on-dark/20"
              >
                <Phone className="h-4 w-4 text-sun" /> {PHONE_DISPLAY}
              </a>
              <a
                href={`mailto:${EMAIL}`}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-on-dark/10 px-4 transition-colors hover:bg-on-dark/20"
              >
                <Mail className="h-4 w-4 text-sun" /> {EMAIL}
              </a>
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noreferrer"
                className="group inline-flex h-11 items-center gap-2 rounded-full bg-sun px-4 text-sun-foreground transition-transform hover:-translate-y-0.5"
              >
                WhatsApp
                <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:rotate-45" />
              </a>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
