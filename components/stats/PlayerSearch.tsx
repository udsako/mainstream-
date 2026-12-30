"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import PlayerAvatar from "./PlayerAvatar";

interface Found {
  id: string;
  fullName: string;
  photoUrl: string | null;
  jerseyNumber: number | null;
}

const normalize = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

// Self-contained: drop <PlayerSearch /> on any page.
export default function PlayerSearch({ autoFocus = false }: { autoFocus?: boolean }) {
  const [players, setPlayers] = useState<Found[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/stats/players")
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data: Found[]) => {
        if (!cancelled) setPlayers(data);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const results = useMemo(() => {
    const q = normalize(query);
    if (!q || !players) return [];
    const words = q.split(/\s+/);
    return players
      .filter((p) => {
        const name = normalize(p.fullName);
        return words.every((w) => name.includes(w)) || String(p.jerseyNumber) === q;
      })
      .slice(0, 8);
  }, [query, players]);

  return (
    <div role="search" className="relative">
      <label htmlFor="player-search" className="sr-only">
        Search for your name
      </label>
      <input
        id="player-search"
        type="search"
        autoFocus={autoFocus}
        autoComplete="off"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search for your name…"
        className="w-full rounded-md border border-court-line bg-court-panel px-4 py-3 text-base text-white outline-none placeholder:text-white/30 focus-visible:border-mainstream-orange"
      />

      {query.trim() !== "" && (
        <div className="mt-2 rounded-md border border-court-line bg-court-panel">
          {failed && <p className="p-4 text-sm text-red-400">Couldn't load players. Please try again.</p>}
          {!failed && players === null && <p className="p-4 text-sm text-white/50">Loading…</p>}
          {!failed && players !== null && results.length === 0 && (
            <p className="p-4 text-sm text-white/50">
              No player found. Check the spelling, or ask a coach to make sure you've been added.
            </p>
          )}
          <ul>
            {results.map((p) => (
              <li key={p.id} className="border-t border-court-line first:border-t-0">
                <Link
                  href={`/stats/players/${p.id}`}
                  className="flex items-center gap-3 px-4 py-3 text-white hover:bg-white/5 hover:text-mainstream-orange"
                >
                  <PlayerAvatar name={p.fullName} photoUrl={p.photoUrl} size={40} />
                  <span className="min-w-0 flex-1 truncate font-semibold">{p.fullName}</span>
                  {p.jerseyNumber !== null && <span className="font-display text-xl text-white/40">#{p.jerseyNumber}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
