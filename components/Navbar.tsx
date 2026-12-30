
"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";

const MAIN_LINKS = [
  { label: "Home", href: "/" },
  { label: "About Us", href: "/about" },
  { label: "Opportunities", href: "/opportunities" },
  { label: "Our Journey", href: "/our-journey" },
  { label: "Support Us", href: "/support-us" },
  { label: "Contact", href: "/contact" },
];

const BASKETBALL_LINKS = [
  { label: "Players", href: "/stats" },
  { label: "Scoreboard", href: "/scoreboard" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);

  const closeMenu = () => setOpen(false);

  return (
    <header className="sticky top-0 z-50 border-b border-court-line bg-court-black/90 backdrop-blur">
      <nav className="relative mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        {/* Logo */}
        <Link
          href="/"
          onClick={closeMenu}
          className="flex items-center gap-3"
        >
          <Image
            src="/logo.jpg"
            alt="Mainstream Basketball Club logo"
            width={40}
            height={40}
            className="rounded-full"
          />

          <span className="font-display text-xl tracking-wide">
            MAINSTREAM<span className="text-mainstream-orange">.</span>
          </span>
        </Link>

        {/* Menu toggle */}
        <button
          type="button"
          className="flex items-center gap-3 rounded-sm border border-court-line px-4 py-2 text-white transition hover:border-mainstream-orange hover:text-mainstream-orange"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls="main-navigation-menu"
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        >
          <span className="font-body text-xs font-semibold uppercase tracking-widest">
            {open ? "Close" : "Menu"}
          </span>

          <span className="flex w-5 flex-col gap-1.5">
            {open ? (
              <span className="text-xl leading-none">×</span>
            ) : (
              <>
                <span className="h-0.5 w-5 bg-current" />
                <span className="h-0.5 w-5 bg-current" />
                <span className="h-0.5 w-5 bg-current" />
              </>
            )}
          </span>
        </button>
      </nav>

      {/* Dropdown menu */}
      {open && (
        <div
          id="main-navigation-menu"
          className="absolute left-0 right-0 top-full border-b border-court-line bg-court-black shadow-2xl"
        >
          <div className="mx-auto grid max-w-6xl gap-8 px-6 py-7 sm:grid-cols-2 sm:px-8">
            <div>
              <p className="mb-4 font-mono text-xs uppercase tracking-[0.2em] text-mainstream-orange">
                Main Pages
              </p>

              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {MAIN_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      onClick={closeMenu}
                      className="block font-body text-sm uppercase tracking-widest text-white/70 transition hover:translate-x-1 hover:text-mainstream-orange"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="mb-4 font-mono text-xs uppercase tracking-[0.2em] text-mainstream-orange">
                Basketball
              </p>

              <ul className="flex flex-col gap-4">
                {BASKETBALL_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      onClick={closeMenu}
                      className="block font-body text-sm uppercase tracking-widest text-white/70 transition hover:translate-x-1 hover:text-mainstream-orange"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
