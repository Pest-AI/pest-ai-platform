import { Fingerprint, LockKeyhole, UserCheck } from "lucide-react";
import Image from "next/image";
import type * as React from "react";

import champ from "../../public/brand/connexion-champ.jpg";

const FEATURES = [
  { n: "01", title: "Parcelles & AgroID", text: "Localisez et identifiez vos terres." },
  { n: "02", title: "Suivi des cultures", text: "Consultez vos campagnes." },
  { n: "03", title: "Observations & diagnostics", text: "Retrouvez les informations terrain." },
];

// Points de confiance du bas : répartis sur la largeur disponible (plus de position fixe).
const TRUST = [
  { icon: LockKeyhole, label: "Connexion chiffrée" },
  { icon: UserCheck, label: "Accès sur invitation" },
  { icon: Fingerprint, label: "Un AgroID par parcelle" },
];


/* ── RÉGLAGES DU VOILE SOMBRE (ordinateur) ──
   Vertical : ciel très sombre en haut, champ plus clair au milieu, bas sombre.
   Gauche   : léger renfort derrière les cartes.
   Pour assombrir/éclaircir, changez les valeurs « / 0.xx ». */
const OVERLAY_VERTICAL =
  "linear-gradient(180deg, rgb(9 44 56 / 0.80) 0%, rgb(9 44 56 / 0.74) 22%, rgb(10 38 24 / 0.62) 34%, rgb(10 38 24 / 0.30) 48%, rgb(10 38 24 / 0.20) 62%, rgb(10 38 24 / 0.45) 82%, rgb(10 38 24 / 0.70) 100%)";
const OVERLAY_LEFT = "linear-gradient(90deg, rgb(10 38 24 / 0.35) 0%, rgb(10 38 24 / 0) 60%)";

/** 1 « px de design » = 1/956 de la hauteur de la photo (le design a été mesuré à 956 px de haut). */
const u = (n: number) => `calc(${n} * var(--u))`;

/**
 * Écrans d'accès (connexion, activation).
 * Ordinateur : photo à gauche, panneau blanc pleine hauteur à droite (~33 %).
 * Mobile / tablette : photo en bandeau, formulaire en feuille blanche dessous.
 */
export function AuthLayout({
  children,
  align = "center",
}: {
  children: React.ReactNode;
  align?: "center" | "top";
}) {
  const panelAlign = align === "top" ? "lg:justify-start lg:pt-[41px] lg:pb-10" : "lg:justify-center lg:py-12";

  return (
    <main className="min-h-dvh bg-canvas lg:flex">
      {/* ───────── CÔTÉ GAUCHE : photo ───────── */}
      <div
        className="relative h-[52dvh] min-h-[380px] overflow-hidden lg:sticky lg:top-0 lg:h-dvh lg:min-h-[700px] lg:flex-1"
        style={{ containerType: "size" }}
      >
        <Image
          src={champ}
          alt="Agriculteur consultant la carte de ses parcelles sur une tablette, dans un champ"
          fill
          priority
          placeholder="blur"
          sizes="(min-width: 1024px) 67vw, 100vw"
          className="object-cover object-[72%_center] md:object-[62%_center] lg:object-[70%_center]"
        />

        {/* ── Mobile / tablette ── */}
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(180deg,rgb(255_255_255/0)_30%,rgb(10_38_22/0.55)_62%,rgb(10_38_22/0.85)_100%)] lg:hidden"
        />
        <div className="relative z-10 flex h-full flex-col justify-between px-6 pt-6 pb-14 lg:hidden">
          <Image
            src="/brand/pest-ai-logo.png"
            alt="PEST AI"
            width={340}
            height={391}
            className="h-20 w-auto self-start rounded-2xl bg-white p-2 shadow-card sm:h-24"
          />
          <div>
            <h2 className="font-display text-[28px] leading-[34px] font-bold text-white sm:text-[36px] sm:leading-[42px]">
              Une agriculture plus <span className="text-gold">intelligente</span> pour l&apos;Afrique.
            </h2>
            <p className="mt-4 hidden max-w-md text-[16px] leading-6 text-white/90 sm:block">
              Digitalisez vos parcelles, valorisez vos données, boostez vos rendements.
            </p>
          </div>
        </div>

        {/* ── Ordinateur : tout est positionné en px de design ── */}
        <div aria-hidden className="absolute inset-0 hidden lg:block" style={{ background: `${OVERLAY_LEFT}, ${OVERLAY_VERTICAL}` }} />

        <div className="absolute inset-0 hidden lg:block" style={{ ["--u" as string]: "calc(100cqh / 956)" }}>
          {/* Logo */}
          <Image
            src="/brand/pest-ai-logo.png"
            alt="PEST AI"
            width={340}
            height={391}
            priority
            className="absolute bg-white shadow-card"
            style={{ left: u(71), top: u(16), height: u(88), width: "auto", padding: u(10), borderRadius: u(18) }}
          />

          {/* Titre */}
          <h2
            className="font-display absolute font-bold text-white"
            style={{
              left: u(71),
              top: u(116),
              fontSize: u(58),
              lineHeight: u(67),
              whiteSpace: "nowrap",
              textShadow: "0 2px 12px rgb(0 0 0 / 0.35)",
            }}
          >
            Une agriculture plus <span style={{ color: "#f5b81c" }}>intelligente</span>
            <br />
            pour l&apos;Afrique.
          </h2>

          {/* Trait or */}
          <span
            aria-hidden
            className="absolute rounded-full"
            style={{ left: u(68), top: u(272), width: u(192), height: u(6), background: "#f5b81c" }}
          />

          {/* Sous-titre */}
          <p
            className="absolute font-semibold text-white"
            style={{
              left: u(71),
              top: u(329),
              fontSize: u(25),
              lineHeight: u(35),
              whiteSpace: "nowrap",
              textShadow: "0 1px 8px rgb(0 0 0 / 0.4)",
            }}
          >
            Digitalisez vos parcelles, valorisez vos données,
            <br />
            boostez vos rendements.
          </p>

          {/* Cartes numérotées */}
          {FEATURES.map((f, i) => (
            <div
              key={f.n}
              className="absolute text-white"
              style={{
                left: 0,
                top: u(414 + i * 140),
                width: u(358),
                height: u(90),
                background: "rgb(16 64 40 / 0.5)",
                backdropFilter: "blur(2px)",
                borderRadius: `0 ${u(8)} ${u(8)} 0`,
              }}
            >
              <span
                className="absolute font-bold"
                style={{ left: u(70), top: u(12), fontSize: u(16), lineHeight: u(22), color: "rgb(255 255 0 / 0.85)" }}
              >
                {f.n}
              </span>
              <span
                className="absolute font-semibold whitespace-nowrap"
                style={{ left: u(106), top: u(12), fontSize: u(16.5), lineHeight: u(22) }}
              >
                {f.title}
              </span>
              <span
                className="absolute whitespace-nowrap"
                style={{ left: u(106), top: u(42), fontSize: u(15), lineHeight: u(20), color: "rgb(255 255 255 / 0.9)" }}
              >
                {f.text}
              </span>
            </div>
          ))}

          {/* Vague vert forêt + filet or */}
          <svg
            viewBox="0 0 1141 140"
            preserveAspectRatio="none"
            fill="none"
            className="absolute inset-x-0 bottom-0 w-full"
            style={{ height: u(140) }}
          >
            <path d="M0 17 C 300 -8, 760 -4, 1141 58 L1141 140 L0 140Z" fill="#184429" />
            <path
              d="M0 17 C 300 -8, 760 -4, 1141 58"
              stroke="#e8aa17"
              strokeWidth="3"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {/* Points de confiance : une rangée répartie sur la largeur, sous le filet or */}
          <ul
            className="absolute flex items-center justify-between text-white"
            style={{ left: u(70), right: u(48), top: u(904), transform: "translateY(-50%)", gap: u(24) }}
          >
            {TRUST.map(({ icon: Icon, label }) => (
              <li
                key={label}
                className="flex min-w-0 items-center whitespace-nowrap"
                style={{ gap: u(12), fontSize: u(18.5) }}
              >
                <Icon
                  strokeWidth={1.75}
                  className="shrink-0"
                  style={{ width: u(22), height: u(22), color: "#e8aa17" }}
                  aria-hidden
                />
                <span className="truncate">{label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* ───────── CÔTÉ DROIT : panneau formulaire (inchangé) ───────── */}
      <section
        className={`relative z-10 -mt-8 rounded-t-[28px] bg-canvas px-6 pt-8 pb-10 md:mx-auto md:-mt-16 md:w-full md:max-w-[460px] md:rounded-[28px] md:p-10 md:shadow-[0_40px_80px_-24px_rgb(11_25_41/0.45)] lg:m-0 lg:flex lg:w-[33%] lg:max-w-[580px] lg:min-w-[440px] lg:shrink-0 lg:flex-col lg:rounded-none lg:px-[53px] lg:shadow-none ${panelAlign}`}
      >
        <div className="w-full">{children}</div>
      </section>
    </main>
  );
}
