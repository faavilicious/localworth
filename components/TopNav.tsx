"use client";
import { useEffect, useRef, useState } from "react";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";

export type NavLink = { id: string; label: string };

export const GITHUB_URL = "https://github.com/faavilicious/localworth";

// Scroll smoothly to a section, unless the visitor asked their device for less motion.
export function jumpTo(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
}

// Which of the given sections is in the middle of the screen right now.
export function useActiveSection(ids: string[]) {
  const [active, setActive] = useState<string | null>(null);
  const key = ids.join(",");
  useEffect(() => {
    if (!ids.length || typeof IntersectionObserver === "undefined") return;
    const seen = new Map<string, boolean>();
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) seen.set(e.target.id, e.isIntersecting);
        const first = ids.find((id) => seen.get(id));
        if (first) setActive(first);
      },
      { rootMargin: "-35% 0px -60% 0px" },
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return active;
}

function Links({ links, active }: { links: NavLink[]; active: string | null }) {
  return (
    <>
      {links.map((l) => (
        <a
          key={l.id}
          href={`#${l.id}`}
          className={active === l.id ? "on" : undefined}
          aria-current={active === l.id ? "true" : undefined}
          onClick={(e) => {
            e.preventDefault();
            jumpTo(l.id);
          }}
        >
          {l.label}
        </a>
      ))}
    </>
  );
}

// The menu at the top. On a wallet page its links jump to each part of the result.
export default function TopNav({
  links,
  active,
  wallet,
  onHome,
}: {
  links: NavLink[];
  active: string | null;
  wallet: boolean;
  onHome: () => void;
}) {
  return (
    <nav className={wallet ? "topnav wallet" : "topnav"} aria-label="Main">
      <div className="topnav-inner">
        <a
          className="brand"
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onHome();
          }}
        >
          <Logo size={34} />
          <span className="word">
            Local<span>Worth</span>
          </span>
        </a>
        <div className="navlinks">
          <Links links={links} active={active} />
          {!wallet && (
            <a href={GITHUB_URL} target="_blank" rel="noreferrer">
              GitHub
            </a>
          )}
        </div>
        <ThemeToggle />
      </div>
    </nav>
  );
}

// On phones: a small bar that stays at the top while you scroll a wallet's result.
export function SectionBar({ links, active }: { links: NavLink[]; active: string | null }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current;
    const on = box?.querySelector<HTMLElement>("a.on");
    if (!box || !on) return;
    const left = on.offsetLeft - box.clientWidth / 2 + on.clientWidth / 2;
    box.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
  }, [active]);
  return (
    <nav className="section-bar" aria-label="Wallet sections">
      <div className="section-bar-inner" ref={ref}>
        <Links links={links} active={active} />
      </div>
    </nav>
  );
}
