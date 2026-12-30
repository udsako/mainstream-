"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

// Only shows its children to a signed-in admin.
export default function AdminGate({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<"checking" | "in" | "out">("checking");

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => setState(data.user ? "in" : "out"))
      .catch(() => setState("out"));
  }, []);

  if (state === "checking") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-court-black">
        <p className="text-white/50">Loading…</p>
      </main>
    );
  }
  if (state === "out") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-court-black px-4">
        <div className="max-w-sm rounded-md border border-court-line bg-court-panel p-8 text-center">
          <p className="font-display text-2xl text-white">Stat keepers only</p>
          <p className="mt-2 text-sm text-white/50">Log in on the admin page first, then come back to the scoreboard.</p>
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
  return <>{children}</>;
}
