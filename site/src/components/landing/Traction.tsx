import heifer from "@/assets/site/partner_heifer.png.asset.json";
import ayute from "@/assets/site/partner_ayute.png.asset.json";
import afritech from "@/assets/site/partner_afritech.png.asset.json";
import ignite from "@/assets/site/partner_ignite.png.asset.json";
import hask from "@/assets/site/partner_hask.png.asset.json";
import puzzle from "@/assets/site/partner_puzzle.png.asset.json";
import cjhub from "@/assets/site/partner_cjhub.png.asset.json";
import gggi from "@/assets/site/partner_gggi.png.asset.json";
import pnud from "@/assets/site/partner_pnud.png.asset.json";
import unipod from "@/assets/site/partner_unipod.png.asset.json";
import kic from "@/assets/site/partner_kic.png.asset.json";
import hec from "@/assets/site/partner_hec.png.asset.json";
import { Counter, Eyebrow, Reveal } from "./shared";
import { FIGURES as F } from "@/content/figures";

const FIGURES = [
  { to: F.parcels, prefix: "", suffix: "+", label: "parcelles agricoles intégrées" },
  { to: F.hectares, prefix: "", suffix: "+", label: "hectares digitalisés" },
  {
    to: F.yieldGainPercent,
    prefix: "+",
    suffix: " %",
    label: "d'amélioration de rendement observée sur les exploitations accompagnées",
  },
];

const PARTNERS: { name: string; src: string; wide?: boolean }[] = [
  { name: "PNUD", src: pnud.url },
  { name: "Heifer International Sénégal", src: heifer.url },
  { name: "GGGI", src: gggi.url },
  { name: "AYuTe Africa Challenge", src: ayute.url },
  { name: "Afritech", src: afritech.url },
  { name: "UniPod, powered by Timbuktoo", src: unipod.url },
  { name: "Kosmos Innovation Center", src: kic.url },
  { name: "Ignite", src: ignite.url },
  { name: "CJ Hub Sénégal", src: cjhub.url },
  { name: "HASK", src: hask.url },
  { name: "Puzzle", src: puzzle.url },
  { name: "HEC Challenge+ Afrique", src: hec.url, wide: true },
];

export function Traction() {
  return (
    <section id="traction" className="bg-mist py-20 md:py-28">
      <div className="mx-auto max-w-[88rem] px-5 md:px-10">
        <div>
          <Reveal className="mx-auto max-w-3xl text-center">
            <Eyebrow className="justify-center">Sur le terrain</Eyebrow>
            <h2 className="mt-5 text-4xl leading-[1.05] md:text-6xl">
              Une infrastructure née dans les champs, pas dans un laboratoire.
            </h2>
            <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-ink-soft">
              PEST AI se construit parcelle après parcelle, aux côtés des producteurs, à partir
              d'environnements agricoles réels et de l'expérience du terrain.
            </p>
          </Reveal>

          <div className="mt-14 grid divide-y divide-border border-y border-border md:mt-20 md:grid-cols-3 md:divide-x md:divide-y-0">
            {FIGURES.map((f, i) => (
              <Reveal key={f.label} delay={i * 120} className="px-6 py-9 text-center md:py-12">
                <p className="font-display text-6xl font-medium tracking-[-0.05em] text-forest lg:text-7xl">
                  <Counter to={f.to} prefix={f.prefix} suffix={f.suffix} />
                </p>
                <p className="mx-auto mt-3 max-w-[16rem] text-lg leading-snug text-ink-soft">
                  {f.label}
                </p>
              </Reveal>
            ))}
          </div>
        </div>

        <div className="mt-20">
          <p className="text-center text-sm font-medium text-ink-soft">
            Ils nous ont fait confiance
          </p>
          <div className="mask-fade-x mt-7 overflow-hidden">
            <div className="flex w-max animate-marquee items-center gap-14">
              {[...PARTNERS, ...PARTNERS].map((p, i) => (
                <img
                  key={`${p.name}-${i}`}
                  src={p.src}
                  alt={i < PARTNERS.length ? p.name : ""}
                  aria-hidden={i >= PARTNERS.length}
                  loading="lazy"
                  className={`h-10 w-auto object-contain ${p.wide ? "max-w-[13rem]" : "max-w-[9rem]"} mix-blend-multiply opacity-75 grayscale transition hover:opacity-100 hover:grayscale-0 md:h-12`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
