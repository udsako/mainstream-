
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AdminGate from "@/components/scoreboard/AdminGate";
import NewGameForm from "@/components/scoreboard/NewGameForm";
import { periodLabel } from "@/lib/stats";

interface LiveGame {
  id: string;
  competition: string;
  homeName: string;
  awayName: string;
  homeScore: number;
  awayScore: number;
  currentPeriod: number;
}

export default function ScoreboardHome() {
  const router = useRouter();
  const [live, setLive] = useState<LiveGame[]>([]);

  useEffect(() => {
    fetch("/api/stats/live-now")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => Array.isArray(data) && setLive(data))
      .catch(() => {});
  }, []);

  const handleBack = () => {
    if (window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  };

  return (
    <AdminGate>
      <main className="min-h-screen bg-court-black px-4 py-10 sm:px-6 sm:py-16">
        <div className="mx-auto max-w-4xl">

          {/* Back button */}
          <button
            type="button"
            onClick={handleBack}
            className="mb-8 inline-flex items-center gap-2 font-body text-xs uppercase tracking-widest text-white/50 transition hover:text-mainstream-orange"
          >
            <span className="text-lg">←</span>
            Back to previous page
          </button>

          <div className="flex items-center justify-between">
            <h1 className="font-display text-3xl text-white">
              Scoreboard
            </h1>
          </div>

          {live.length > 0 && (
            <div className="mt-6">
              <p className="font-mono text-xs uppercase tracking-widest text-mainstream-orange">
                Games being scored now
              </p>

              <div className="mt-2 space-y-2">
                {live.map((g) => (
                  <div
                    key={g.id}
                    className="flex flex-col gap-3 rounded-md border border-court-line bg-court-panel p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-display text-lg text-white">
                        {g.homeName} {g.homeScore} – {g.awayScore} {g.awayName}
                      </p>

                      <p className="font-mono text-xs text-white/40">
                        {g.competition} · {periodLabel(g.currentPeriod)}
                      </p>
                    </div>

                    <div className="flex gap-2">
                      <Link
                        href={`/scoreboard/${g.id}`}
                        className="rounded-sm bg-mainstream-orange px-4 py-2 text-xs font-semibold uppercase tracking-widest text-court-black hover:bg-mainstream-hot"
                      >
                        Open scoreboard
                      </Link>

                      <a
                        href={`/scoreboard/${g.id}/display`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-sm border border-court-line px-4 py-2 text-xs uppercase tracking-widest text-white/60 hover:border-mainstream-orange hover:text-mainstream-orange"
                      >
                        TV display
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-8">
            <NewGameForm />
          </div>
        </div>
      </main>
    </AdminGate>
  );
}
