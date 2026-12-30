"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { periodLabel } from "@/lib/stats";

interface LiveGame {
  id: string;
  homeName: string;
  awayName: string;
  homeScore: number;
  awayScore: number;
  currentPeriod: number;
}

// Shows a thin "LIVE" bar with the score while a game is being scored. Renders nothing otherwise.
// Add <LiveBanner /> near the top of your home page (or in the Navbar).
export default function LiveBanner() {
  const [games, setGames] = useState<LiveGame[]>([]);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      fetch("/api/stats/live-now")
        .then((res) => (res.ok ? res.json() : []))
        .then((data) => {
          if (!cancelled && Array.isArray(data)) setGames(data);
        })
        .catch(() => {});
    load();
    const timer = setInterval(load, 10000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  if (games.length === 0) return null;

  return (
    <div className="border-b border-mainstream-orange/40 bg-mainstream-orange/10">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2 sm:px-6">
        {games.slice(0, 2).map((g) => (
          <Link key={g.id} href={`/stats/games/${g.id}`} className="flex items-center gap-3 text-sm text-white hover:text-mainstream-orange">
            <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-mainstream-orange">
              <span className="h-2 w-2 animate-pulse rounded-full bg-mainstream-orange" />
              Live
            </span>
            <span className="font-semibold">
              {g.homeName} {g.homeScore} – {g.awayScore} {g.awayName}
            </span>
            <span className="text-white/50">{periodLabel(g.currentPeriod)}</span>
          </Link>
        ))}
        {games.length > 2 && <span className="text-xs text-white/50">+{games.length - 2} more</span>}
      </div>
    </div>
  );
}
