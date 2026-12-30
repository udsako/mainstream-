"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminPlayer, AdminTeam, btnGhost, btnPrimary, inputCls, labelCls, readError } from "@/components/admin/stats/shared";

type Side = "home" | "away";
interface Pick {
  side: Side;
  started: boolean;
}

export default function NewGameForm() {
  const router = useRouter();
  const [players, setPlayers] = useState<AdminPlayer[]>([]);
  const [teams, setTeams] = useState<AdminTeam[]>([]);
  const [competition, setCompetition] = useState("Friendly");
  const [venue, setVenue] = useState("");
  const [names, setNames] = useState({ home: "Mainstream", away: "" });
  const [teamIds, setTeamIds] = useState({ home: "", away: "" });
  const [picks, setPicks] = useState<Record<string, Pick>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([fetch("/api/stats/players"), fetch("/api/stats/teams")])
      .then(async ([p, t]) => {
        if (!p.ok || !t.ok) throw new Error();
        setPlayers(await p.json());
        setTeams(await t.json());
      })
      .catch(() => setError("Couldn't load players and teams."));
  }, []);

  const nameOf = (id: string) => players.find((p) => p.id === id)?.fullName ?? "Player";

  function choose(side: Side, teamId: string) {
    setTeamIds((t) => ({ ...t, [side]: teamId }));
    const team = teams.find((t) => t.id === teamId);
    if (team) setNames((n) => ({ ...n, [side]: team.name }));
  }

  function addWholeTeam(side: Side) {
    const team = teams.find((t) => t.id === teamIds[side]);
    if (!team) return;
    setPicks((prev) => {
      const next = { ...prev };
      for (const id of team.playerIds) if (!next[id]) next[id] = { side, started: false };
      return next;
    });
  }

  function addPlayer(side: Side, id: string) {
    if (!id) return;
    setPicks((prev) => (prev[id] ? prev : { ...prev, [id]: { side, started: false } }));
  }

  function remove(id: string) {
    setPicks((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }

  async function start(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    const res = await fetch("/api/stats/live", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        competition,
        venue,
        gameDate: new Date().toLocaleDateString("en-CA"),
        homeName: names.home,
        awayName: names.away,
        homeTeamId: teamIds.home || null,
        awayTeamId: teamIds.away || null,
        roster: Object.entries(picks).map(([playerId, p]) => ({ playerId, side: p.side, started: p.started })),
      }),
    });
    if (!res.ok) {
      setSaving(false);
      setError(await readError(res, "Couldn't start the game."));
      return;
    }
    const data = await res.json();
    router.push(`/scoreboard/${data.id}`);
  }

  return (
    <form onSubmit={start} className="rounded-md border border-court-line bg-court-panel p-5">
      <p className="font-mono text-xs uppercase tracking-widest text-mainstream-orange">Start a new game</p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelCls}>Competition</label>
          <input className={`${inputCls} w-full`} value={competition} onChange={(e) => setCompetition(e.target.value)} required />
        </div>
        <div>
          <label className={labelCls}>Venue (optional)</label>
          <input className={`${inputCls} w-full`} value={venue} onChange={(e) => setVenue(e.target.value)} />
        </div>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        {(["home", "away"] as const).map((side) => {
          const mine = Object.entries(picks).filter(([, p]) => p.side === side);
          const used = new Set(Object.keys(picks));
          return (
            <div key={side}>
              <label className={labelCls}>{side === "home" ? "Home team" : "Away team"}</label>
              <input
                className={`${inputCls} w-full`}
                value={names[side]}
                onChange={(e) => setNames({ ...names, [side]: e.target.value })}
                placeholder={side === "home" ? "Mainstream" : "Opponent name"}
                required
              />
              <select className={`${inputCls} mt-2 w-full text-xs`} value={teamIds[side]} onChange={(e) => choose(side, e.target.value)}>
                <option value="">Not one of our teams (score only unless you add players)</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                    {t.season ? ` (${t.season})` : ""}
                  </option>
                ))}
              </select>

              <div className="mt-2 flex flex-wrap gap-2">
                {teamIds[side] && (
                  <button type="button" className={btnGhost} onClick={() => addWholeTeam(side)}>
                    Add whole team
                  </button>
                )}
                <select
                  value=""
                  onChange={(e) => addPlayer(side, e.target.value)}
                  className={`${inputCls} py-1.5 text-xs`}
                  aria-label="Add a player"
                >
                  <option value="">+ Add a player…</option>
                  {players
                    .filter((p) => !used.has(p.id))
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.jerseyNumber !== null ? `${p.jerseyNumber} · ` : ""}
                        {p.fullName}
                      </option>
                    ))}
                </select>
              </div>

              <ul className="mt-3 space-y-1">
                {mine.length === 0 && <li className="text-xs text-white/40">No players: this side will be score only.</li>}
                {mine.map(([id, p]) => (
                  <li key={id} className="flex items-center justify-between gap-2 rounded-sm border border-court-line bg-court-black px-3 py-2 text-sm">
                    <span className="min-w-0 truncate">{nameOf(id)}</span>
                    <span className="flex shrink-0 items-center gap-3 text-xs">
                      <label className="flex items-center gap-1 text-white/70">
                        <input
                          type="checkbox"
                          checked={p.started}
                          onChange={(e) => setPicks({ ...picks, [id]: { ...p, started: e.target.checked } })}
                        />
                        Starter
                      </label>
                      <button type="button" onClick={() => remove(id)} className="text-red-400 hover:underline">
                        Remove
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
              {mine.filter(([, p]) => p.started).length > 5 && (
                <p className="mt-1 text-xs text-yellow-400">More than 5 starters selected. Check this is right.</p>
              )}
            </div>
          );
        })}
      </div>

      {error && <p className="mt-4 text-sm text-red-400">{error}</p>}
      <button type="submit" disabled={saving} className={`${btnPrimary} mt-6`}>
        {saving ? "Starting…" : "Start game"}
      </button>
    </form>
  );
}
