import type { SVGProps } from "react";
import { cn } from "@/lib/utils";
import { SOCIAL_LINKS } from "./shared";

type IconProps = SVGProps<SVGSVGElement>;

export function FacebookIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M13.5 21v-7.2h2.4l.4-2.9h-2.8V9.1c0-.8.3-1.4 1.4-1.4h1.5V5.1c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.1H8v2.9h2.5V21h3Z" />
    </svg>
  );
}

export function LinkedinIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M6.94 8.5H3.56V20h3.38V8.5ZM5.25 3A1.97 1.97 0 1 0 5.25 7a1.97 1.97 0 0 0 0-3.94ZM20.44 13.4c0-3.1-1.66-4.55-3.87-4.55a3.35 3.35 0 0 0-3.03 1.66V8.5h-3.37V20h3.37v-5.7c0-1.5.29-2.95 2.14-2.95 1.83 0 1.86 1.71 1.86 3.05V20h3.38L20.44 13.4Z" />
    </svg>
  );
}

export function InstagramIcon(props: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      aria-hidden
      {...props}
    >
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="12" cy="12" r="3.9" />
      <circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function WhatsappIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M12.04 2.5a9.43 9.43 0 0 0-8.1 14.26L2.5 21.5l4.87-1.4A9.43 9.43 0 1 0 12.04 2.5Zm0 17.2a7.77 7.77 0 0 1-3.97-1.09l-.28-.17-2.89.83.86-2.81-.19-.29a7.78 7.78 0 1 1 6.47 3.53Zm4.27-5.82c-.23-.12-1.38-.68-1.6-.76-.21-.08-.37-.12-.52.12-.16.23-.6.76-.74.91-.13.16-.27.18-.5.06-.24-.12-.99-.37-1.89-1.17-.7-.62-1.17-1.39-1.3-1.62-.14-.24-.02-.36.1-.48.11-.1.24-.27.35-.41.12-.14.16-.24.24-.39.08-.16.04-.3-.02-.41-.06-.12-.52-1.26-.72-1.73-.19-.45-.38-.39-.52-.4h-.45a.86.86 0 0 0-.62.3 2.6 2.6 0 0 0-.82 1.93c0 1.14.83 2.24.95 2.4.12.15 1.63 2.49 3.95 3.49.55.24.98.38 1.32.49.55.17 1.06.15 1.46.09.44-.07 1.38-.57 1.57-1.11.2-.55.2-1.02.14-1.12-.06-.1-.21-.16-.45-.28Z" />
    </svg>
  );
}

const SOCIALS = [
  { key: "facebook", label: "Facebook", Icon: FacebookIcon },
  { key: "linkedin", label: "LinkedIn", Icon: LinkedinIcon },
  { key: "instagram", label: "Instagram", Icon: InstagramIcon },
  { key: "whatsapp", label: "WhatsApp", Icon: WhatsappIcon },
] as const;

/** Round social buttons for dark surfaces (footer). Icons without a configured URL are hidden. */
export function SocialLinks({ className }: { className?: string }) {
  return (
    <ul
      className={cn("flex flex-wrap items-center gap-2.5", className)}
      aria-label="PEST AI sur les réseaux sociaux"
    >
      {SOCIALS.map(({ key, label, Icon }) => {
        const href = SOCIAL_LINKS[key];
        if (!href) return null;
        return (
          <li key={key}>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`PEST AI sur ${label} (nouvel onglet)`}
              title={label}
              className="grid h-11 w-11 place-items-center rounded-full bg-on-dark/10 text-on-dark ring-1 ring-line-dark transition-all duration-300 hover:-translate-y-0.5 hover:bg-sun hover:text-sun-foreground hover:ring-sun focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun"
            >
              <Icon className="h-[1.15rem] w-[1.15rem]" />
            </a>
          </li>
        );
      })}
    </ul>
  );
}
