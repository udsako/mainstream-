"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import GamesAdmin from "@/components/admin/stats/GamesAdmin";
import PlayersAdmin from "@/components/admin/stats/PlayersAdmin";
import TeamsAdmin from "@/components/admin/stats/TeamsAdmin";

type Tab = "games" | "players" | "teams";

const TABS: { key: Tab; label: string }[] = [
  { key: "games", label: "Games" },
  { key: "players", label: "Players" },
  { key: "teams", label: "Teams" },
];

export default function AdminStatsPage() {
  const [checking, setChecking] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [tab, setTab] = useState<Tab>("games");

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => setSignedIn(!!data.user))
      .catch(() => setSignedIn(false))
      .finally(() => setChecking(false));
  }, []);

  if (checking) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-court-black">
        <p className="text-white/50">Loading…</p>
      </main>
    );
  }

  if (!signedIn) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-court-black px-4">
        <div className="max-w-sm rounded-md border border-court-line bg-court-panel p-8 text-center">
          <p className="font-display text-2xl text-white">Admins only</p>
          <p className="mt-2 text-sm text-white/50">Log in on the admin page first, then come back here.</p>
          <Link
            href="/admin"
            className="mt-5 inline-block rounded-sm bg-mainstream-orange px-6 py-3 text-xs font-semibold uppercase tracking-widest text-court-black hover:bg-mainstream-hot"
          >
            Go to admin login
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-court-black px-4 py-10 sm:px-6 sm:py-16">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="font-display text-2xl text-white sm:text-3xl">Manage stats</h1>
          <div className="flex items-center gap-4 text-sm">
            <Link href="/admin" className="text-white/50 hover:text-mainstream-orange">
              ← Back to admin
            </Link>
            <Link href="/stats" className="text-white/50 hover:text-mainstream-orange">
              View public stats
            </Link>
          </div>
        </div>

        <div className="mt-6 flex border-b border-court-line" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={`px-5 py-3 text-xs font-semibold uppercase tracking-widest transition ${
                tab === t.key ? "-mb-px border-b-2 border-mainstream-orange text-white" : "text-white/50 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="mt-6">
          {tab === "games" && <GamesAdmin />}
          {tab === "players" && <PlayersAdmin />}
          {tab === "teams" && <TeamsAdmin />}
        </div>
      </div>
    </main>
  );
}
