
"use client";

import { useState } from "react";
import Link from "next/link";

export interface BoxRow {
  playerId: string;
  jersey: number | null;
  name: string;
  started: boolean;
  pts: number;
  oreb: number;
  dreb: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
  tov: number;
  pf: number;
  min: number | null;
}

export interface BoxSide {
  key: string;
  name: string;
  rows: BoxRow[];
}

const COLUMNS: { key: keyof BoxRow; label: string; title: string }[] = [
  { key: "pts", label: "PTS", title: "Points" },
  { key: "oreb", label: "OREB", title: "Offensive rebounds" },
  { key: "dreb", label: "DREB", title: "Defensive rebounds" },
  { key: "reb", label: "REB", title: "Total rebounds" },
  { key: "ast", label: "AST", title: "Assists" },
  { key: "stl", label: "STL", title: "Steals" },
  { key: "blk", label: "BLK", title: "Blocks" },
  { key: "tov", label: "TO", title: "Turnovers" },
  { key: "pf", label: "PF", title: "Personal fouls" },
  { key: "min", label: "MIN", title: "Minutes played" },
];

export default function BoxScore({ sides }: { sides: BoxSide[] }) {
  const [active, setActive] = useState(0);

  if (sides.length === 0) {
    return (
      <p className="text-sm text-white/50">
        No player stats have been recorded for this game yet.
      </p>
    );
  }

  const side = sides[Math.min(active, sides.length - 1)];
  const total = (key: keyof BoxRow) =>
    side.rows.reduce(
      (sum, r) => sum + ((r[key] as number | null) ?? 0),
      0
    );

  const hasMinutes = side.rows.some((r) => r.min !== null);

  return (
    <div>
      {sides.length > 1 && (
        <div className="flex border-b border-court-line" role="tablist">
          {sides.map((s, i) => (
            <button
              key={s.key}
              role="tab"
              aria-selected={i === active}
              onClick={() => setActive(i)}
              className={`flex-1 px-2 py-3 text-xs font-semibold uppercase tracking-widest transition ${
                i === active
                  ? "-mb-px border-b-2 border-mainstream-orange text-white"
                  : "text-white/50 hover:text-white"
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>
      )}

      <div className="mt-4 overflow-x-auto rounded-md border border-court-line bg-court-panel">
        <table className="w-full min-w-[600px] border-separate border-spacing-0 text-sm">
          <thead>
            <tr className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
              <th className="sticky left-0 z-10 w-9 min-w-[2.25rem] bg-court-panel px-1.5 py-2 text-left">
                #
              </th>

              <th className="sticky left-9 z-10 w-[6.5rem] min-w-[6.5rem] border-r border-court-line bg-court-panel px-2 py-2 text-left">
                Player
              </th>

              {COLUMNS.map((c) => (
                <th
                  key={c.key}
                  title={c.title}
                  className="whitespace-nowrap px-2 py-2 text-center"
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {side.rows.map((r) => (
              <tr key={r.playerId} className="text-white">
                <td className="sticky left-0 z-10 border-t border-court-line bg-court-panel px-1.5 py-2 text-white/50">
                  {r.jersey ?? ""}
                </td>

                <td className="sticky left-9 z-10 w-[6.5rem] min-w-[6.5rem] border-r border-t border-court-line bg-court-panel px-2 py-2 font-semibold">
                  <Link
                    href={`/stats/players/${r.playerId}`}
                    title={r.name}
                    className="block max-w-[6rem] truncate hover:text-mainstream-orange"
                  >
                    {r.name}
                    {r.started ? "*" : ""}
                  </Link>
                </td>

                {COLUMNS.map((c) => (
                  <td
                    key={c.key}
                    className="whitespace-nowrap border-t border-court-line px-2 py-2 text-center"
                  >
                    {r[c.key] === null ? "–" : (r[c.key] as number)}
                  </td>
                ))}
              </tr>
            ))}

            <tr className="font-bold text-mainstream-orange">
              <td className="sticky left-0 z-10 border-t border-court-line bg-court-panel px-1.5 py-2" />

              <td className="sticky left-9 z-10 w-[6.5rem] min-w-[6.5rem] border-r border-t border-court-line bg-court-panel px-2 py-2">
                TEAM
              </td>

              {COLUMNS.map((c) => (
                <td
                  key={c.key}
                  className="whitespace-nowrap border-t border-court-line px-2 py-2 text-center"
                >
                  {c.key === "min" && !hasMinutes ? "–" : total(c.key)}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      <p className="mt-3 text-xs text-white/40">
        * Starter · Tap a player to see their profile · Swipe the table for more stats
      </p>
    </div>
  );
}
