import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { ContactForm } from "@/components/contact/ContactForm";
import { Eyebrow, Reveal } from "./shared";

export function HomeContact() {
  return (
    <section id="ecrire" className="scroll-mt-24 bg-paper px-5 py-16 md:px-10 md:py-24">
      <Reveal className="mx-auto grid max-w-[80rem] gap-10 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
        <div className="lg:pt-4">
          <Eyebrow>Nous écrire</Eyebrow>
          <h2 className="mt-5 text-[2.2rem] leading-[1.05] text-forest md:text-5xl">
            Construisons ensemble l'agriculture de demain.
          </h2>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-ink-soft">
            Une question, un projet ou une envie de découvrir PEST AI OS ? Notre équipe est
            disponible pour échanger avec vous.
          </p>
          <Link
            to="/contact"
            className="group mt-8 inline-flex items-center gap-2 font-semibold text-leaf hover:text-forest"
          >
            Accéder à la page Contact
            <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:rotate-45" />
          </Link>
        </div>
        <div className="rounded-[2rem] border border-border bg-paper p-5 shadow-[0_30px_60px_-40px_var(--forest-deep)] sm:p-8">
          <ContactForm variant="compact" idPrefix="accueil" />
        </div>
      </Reveal>
    </section>
  );
}
