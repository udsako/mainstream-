"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { BONUS_AT, periodLabel } from "@/lib/stats";

interface Snapshot {
  competition: string;
  status: "scheduled" | "live" | "final";
  homeName: string;
  awayName: string;
  homeScore: number;
  awayScore: number;
  currentPeriod: number;
  homePeriodFouls: number[];
  awayPeriodFouls: number[];
}

// Full-screen scoreboard for a TV or projector at the venue. Public, no login needed.
export default function DisplayPage() {
  const { id } = useParams<{ id: string }>();
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      fetch(`/api/stats/games/${id}/live`)
        .then((res) => (res.ok ? res.json() : Promise.reject()))
        .then((data) => {
          if (!cancelled) {
            setSnap(data);
            setOffline(false);
          }
        })
        .catch(() => {
          if (!cancelled) setOffline(true);
        });
    load();
    const timer = setInterval(load, 3000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [id]);

  if (!snap) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-black">
        <p className="text-2xl text-white/50">{offline ? "Can't reach the scoreboard…" : "Loading…"}</p>
      </main>
    );
  }

  const fouls = (arr: number[]) => arr[snap.currentPeriod - 1] ?? 0;
  const sides = [
    { name: snap.homeName, score: snap.homeScore, fouls: fouls(snap.homePeriodFouls), hot: true },
    { name: snap.awayName, score: snap.awayScore, fouls: fouls(snap.awayPeriodFouls), hot: false },
  ];

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-black px-6 text-white">
      <p className="font-mono text-lg uppercase tracking-[0.3em] text-white/40">{snap.competition}</p>
      <p className="mt-2 font-display text-5xl text-mainstream-orange sm:text-7xl">
        {snap.status === "final" ? "FINAL" : snap.status === "scheduled" ? "UPCOMING" : periodLabel(snap.currentPeriod)}
      </p>

      <div className="mt-8 grid w-full max-w-6xl grid-cols-2 gap-8">
        {sides.map((s) => (
          <div key={s.name} className="text-center">
            <p className="truncate text-2xl font-semibold uppercase tracking-widest text-white/70 sm:text-4xl">{s.name}</p>
            <p className={`font-display text-[9rem] leading-none sm:text-[14rem] ${s.hot ? "text-mainstream-orange" : "text-white"}`}>
              {s.score}
            </p>
            {snap.status === "live" && (
              <p className={`text-2xl sm:text-4xl ${s.fouls >= BONUS_AT ? "font-bold text-mainstream-orange" : "text-white/50"}`}>
                Fouls {s.fouls}
                {s.fouls >= BONUS_AT ? " · BONUS" : ""}
              </p>
            )}
          </div>
        ))}
      </div>
      {offline && <p className="fixed bottom-4 text-sm text-red-400">Connection lost. Retrying…</p>}
    </main>
  );
}
