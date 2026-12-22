import { ChevronLeft } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type * as React from "react";

import { initials } from "@/components/app-shell";
import { Logo } from "@/components/logo";
import { LogoutButton } from "@/components/logout-button";

import panorama from "../../public/brand/espaces-panorama.jpg";

/**
 * Page hors espace de travail (lot 31 : Mon profil, Aide et support) : le même bandeau que
 * « Choisissez votre espace », puis une colonne centrale. On y revient à son espace par
 * « Retour ».
 */
export function StandalonePage({
  user,
  overline,
  title,
  subtitle,
  back = { href: "/espaces", label: "Mes espaces" },
  children,
}: {
  user: { first_name: string; last_name: string };
  overline?: string;
  title: string;
  subtitle?: string;
  back?: { href: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <div className="relative min-h-dvh overflow-hidden bg-surface">
      <div className="relative h-[270px] sm:h-[300px]">
        <Image
          src={panorama}
          alt=""
          fill
          priority
          placeholder="blur"
          sizes="100vw"
          className="object-cover object-[18%_center] md:object-center"
        />
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(90deg,rgb(16_68_38/0.6),rgb(16_68_38/0.2)_55%,rgb(16_68_38/0)_75%)]"
        />
        <svg aria-hidden viewBox="0 0 1440 80" preserveAspectRatio="none" className="absolute -bottom-px left-0 h-10 w-full sm:h-16">
          <path d="M0 40 C 260 80, 520 0, 820 26 S 1260 70, 1440 10 L1440 80 L0 80Z" className="fill-surface" />
        </svg>
        <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-4 pt-5 sm:px-8 sm:pt-7">
          <Logo inverted size="lg" />
          <div className="flex items-center gap-2.5 rounded-full bg-night/35 py-1 pr-1 pl-1 text-white ring-1 ring-white/15 backdrop-blur-md sm:pr-1.5">
            <span className="grid size-9 place-items-center rounded-full bg-leaf font-display text-[12px] font-bold">
              {initials(user.first_name, user.last_name)}
            </span>
            <span className="hidden text-[14px] font-semibold sm:inline">
              {user.first_name} {user.last_name}
            </span>
            <LogoutButton onDark />
          </div>
        </header>
        <div className="relative z-10 mx-auto max-w-6xl px-4 pt-6 sm:px-8 lg:px-[72px]">
          <Link
            href={back.href}
            className="inline-flex h-8 items-center gap-1 rounded-full bg-white/15 pr-3 pl-2 text-[13px] font-semibold text-white backdrop-blur-sm hover:bg-white/25"
          >
            <ChevronLeft className="size-4" aria-hidden />
            {back.label}
          </Link>
          {overline ? <p className="mt-4 text-[15px] font-medium text-white/90">{overline}</p> : null}
          <h1 className="mt-1 text-[30px] leading-9 font-bold text-white sm:text-[40px] sm:leading-[48px]">{title}</h1>
          {subtitle ? <p className="mt-1.5 max-w-xl text-[15px] text-white/85">{subtitle}</p> : null}
        </div>
      </div>
      <main className="relative z-10 mx-auto max-w-3xl px-4 pt-6 pb-20 sm:px-6 sm:pt-8">{children}</main>
    </div>
  );
}
