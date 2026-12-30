"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AdminPlayer, AdminTeam, btnDanger, btnGhost, btnPrimary, inputCls, labelCls, readError } from "./shared";

type Side = "home" | "away";

interface LineForm {
  playerId: string;
  side: Side;
  started: boolean;
  minutes: string;
  ftMade: string;
  ftAtt: string;
  fg2Made: string;
  fg2Att: string;
  fg3Made: string;
  fg3Att: string;
  oreb: string;
  dreb: string;
  ast: string;
  stl: string;
  blk: string;
  tov: string;
  pf: string;
}

interface GameForm {
  competition: string;
  gameDate: string;
  venue: string;
  status: "scheduled" | "live" | "final";
  homeName: string;
  awayName: string;
  homeTeamId: string;
  awayTeamId: string;
  homeScore: string;
  awayScore: string;
  homeQ: string[];
  awayQ: string[];
  homeF: string[];
  awayF: string[];
  lines: LineForm[];
}

interface GameRow {
  id: string;
  competition: string;
  gameDate: string;
  homeName: string;
  awayName: string;
  homeScore: number;
  awayScore: number;
  status: string;
}

const PERIODS = ["1", "2", "3", "4", "OT"];

function emptyGame(): GameForm {
  return {
    competition: "Friendly",
    gameDate: new Date().toISOString().slice(0, 10),
    venue: "",
    status: "final",
    homeName: "Mainstream",
    awayName: "",
    homeTeamId: "",
    awayTeamId: "",
    homeScore: "",
    awayScore: "",
    homeQ: ["", "", "", "", ""],
    awayQ: ["", "", "", "", ""],
    homeF: ["", "", "", "", ""],
    awayF: ["", "", "", "", ""],
    lines: [],
  };
}

function blankLine(playerId: string, side: Side): LineForm {
  return {
    playerId,
    side,
    started: false,
    minutes: "",
    ftMade: "",
    ftAtt: "",
    fg2Made: "",
    fg2Att: "",
    fg3Made: "",
    fg3Att: "",
    oreb: "",
    dreb: "",
    ast: "",
    stl: "",
    blk: "",
    tov: "",
    pf: "",
  };
}

const num = (s: string) => (s.trim() === "" ? 0 : Number(s));
const optNum = (s: string) => (s.trim() === "" ? null : Number(s));
const anyFilled = (a: string[]) => a.some((s) => s.trim() !== "");
const sum = (a: string[]) => a.reduce((t, s) => t + num(s), 0);

// Drops blank periods from the end (so an empty OT box isn't saved) but keeps blanks in the middle as 0.
function periods(a: string[]): number[] {
  let last = -1;
  a.forEach((s, i) => {
    if (s.trim() !== "") last = i;
  });
  return a.slice(0, last + 1).map(num);
}

const linePoints = (l: LineForm) => num(l.ftMade) + 2 * num(l.fg2Made) + 3 * num(l.fg3Made);

function pad5(a: number[]): string[] {
  const out = a.map(String);
  while (out.length < 5) out.push("");
  return out.slice(0, 5);
}

const numToStr = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n));

export default function GamesAdmin() {
  const [games, setGames] = useState<GameRow[]>([]);
  const [players, setPlayers] = useState<AdminPlayer[]>([]);
  const [teams, setTeams] = useState<AdminTeam[]>([]);
  const [form, setForm] = useState<GameForm>(emptyGame());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
  try {
    const [g, p, t] = await Promise.all([
      fetch("/api/stats/games", { cache: "no-store" }),
      fetch("/api/stats/players", { cache: "no-store" }),
      fetch("/api/stats/teams", { cache: "no-store" }),
    ]);

    if (!g.ok || !p.ok || !t.ok) {
      setError("Couldn't load games, players or teams.");
      return;
    }

    const [gamesData, playersData, teamsData] = await Promise.all([
      g.json(),
      p.json(),
      t.json(),
    ]);

    setGames(gamesData);
    setPlayers(playersData);
    setTeams(teamsData);
    setError("");
  } catch {
    setError("Couldn't connect while loading games, players or teams.");
  }
}

  useEffect(() => {
    load();
  }, []);

  const playerName = (id: string) => players.find((p) => p.id === id)?.fullName ?? "Unknown player";

  function setLine(playerId: string, patch: Partial<LineForm>) {
    setForm((f) => ({ ...f, lines: f.lines.map((l) => (l.playerId === playerId ? { ...l, ...patch } : l)) }));
  }

  function addPlayer(side: Side, playerId: string) {
    if (!playerId) return;
    setForm((f) => (f.lines.some((l) => l.playerId === playerId) ? f : { ...f, lines: [...f.lines, blankLine(playerId, side)] }));
  }

  function addRoster(side: Side) {
    const teamId = side === "home" ? form.homeTeamId : form.awayTeamId;
    const team = teams.find((t) => t.id === teamId);
    if (!team) return;
    setForm((f) => {
      const have = new Set(f.lines.map((l) => l.playerId));
      const add = team.playerIds.filter((id) => !have.has(id)).map((id) => blankLine(id, side));
      return { ...f, lines: [...f.lines, ...add] };
    });
  }

  function removeLine(playerId: string) {
    setForm((f) => ({ ...f, lines: f.lines.filter((l) => l.playerId !== playerId) }));
  }

  function chooseTeam(side: Side, teamId: string) {
    const team = teams.find((t) => t.id === teamId);
    setForm((f) =>
      side === "home"
        ? { ...f, homeTeamId: teamId, homeName: team ? team.name : f.homeName }
        : { ...f, awayTeamId: teamId, awayName: team ? team.name : f.awayName }
    );
  }

  function finalScore(side: Side): number {
    const q = side === "home" ? form.homeQ : form.awayQ;
    const manual = side === "home" ? form.homeScore : form.awayScore;
    return anyFilled(q) ? sum(q) : num(manual);
  }

  function reset() {
    setEditingId(null);
    setForm(emptyGame());
  }

  async function startEdit(id: string) {
    setError("");
    setNotice("");
    const res = await fetch(`/api/stats/games/${id}`);
    if (!res.ok) {
      setError(await readError(res, "Couldn't load that game."));
      return;
    }
    const { game, lines } = await res.json();
    setEditingId(id);
    setForm({
      competition: game.competition,
      gameDate: game.gameDate,
      venue: game.venue ?? "",
      status: game.status,
      homeName: game.homeName,
      awayName: game.awayName,
      homeTeamId: game.homeTeamId ?? "",
      awayTeamId: game.awayTeamId ?? "",
      homeScore: String(game.homeScore),
      awayScore: String(game.awayScore),
      homeQ: pad5(game.homePeriodScores),
      awayQ: pad5(game.awayPeriodScores),
      homeF: pad5(game.homePeriodFouls),
      awayF: pad5(game.awayPeriodFouls),
      lines: lines.map((l: any) => ({
        playerId: l.playerId,
        side: l.side,
        started: l.started,
        minutes: numToStr(l.minutes),
        ftMade: String(l.ftMade),
        ftAtt: numToStr(l.ftAtt),
        fg2Made: String(l.fg2Made),
        fg2Att: numToStr(l.fg2Att),
        fg3Made: String(l.fg3Made),
        fg3Att: numToStr(l.fg3Att),
        oreb: String(l.oreb),
        dreb: String(l.dreb),
        ast: String(l.ast),
        stl: String(l.stl),
        blk: String(l.blk),
        tov: String(l.tov),
        pf: String(l.pf),
      })),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setSaving(true);

    const payload = {
      competition: form.competition,
      gameDate: form.gameDate,
      venue: form.venue,
      status: form.status,
      homeName: form.homeName,
      awayName: form.awayName,
      homeTeamId: form.homeTeamId || null,
      awayTeamId: form.awayTeamId || null,
      homeScore: finalScore("home"),
      awayScore: finalScore("away"),
      homePeriodScores: anyFilled(form.homeQ) ? periods(form.homeQ) : [],
      awayPeriodScores: anyFilled(form.awayQ) ? periods(form.awayQ) : [],
      homePeriodFouls: anyFilled(form.homeF) ? periods(form.homeF) : [],
      awayPeriodFouls: anyFilled(form.awayF) ? periods(form.awayF) : [],
      lines: form.lines.map((l) => ({
        playerId: l.playerId,
        side: l.side,
        started: l.started,
        minutes: optNum(l.minutes),
        ftMade: num(l.ftMade),
        ftAtt: optNum(l.ftAtt),
        fg2Made: num(l.fg2Made),
        fg2Att: optNum(l.fg2Att),
        fg3Made: num(l.fg3Made),
        fg3Att: optNum(l.fg3Att),
        oreb: num(l.oreb),
        dreb: num(l.dreb),
        ast: num(l.ast),
        stl: num(l.stl),
        blk: num(l.blk),
        tov: num(l.tov),
        pf: num(l.pf),
      })),
    };

    const res = await fetch(editingId ? `/api/stats/games/${editingId}` : "/api/stats/games", {
      method: editingId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setSaving(false);
    if (!res.ok) {
      setError(await readError(res, "Couldn't save the game."));
      return;
    }
    setNotice(editingId ? "Game updated." : "Game saved.");
    reset();
    load();
  }

  async function remove(g: GameRow) {
    if (!confirm(`Remove ${g.homeName} vs ${g.awayName}? All of its player stats are deleted too. This can't be undone.`)) return;
    const res = await fetch(`/api/stats/games/${g.id}`, { method: "DELETE" });
    if (!res.ok) {
      setError(await readError(res, "Couldn't remove the game."));
      return;
    }
    if (editingId === g.id) reset();
    load();
  }

  const numInput = (l: LineForm, key: keyof LineForm, w = "w-14") => (
    <input
      type="number"
      min={0}
      value={l[key] as string}
      onChange={(e) => setLine(l.playerId, { [key]: e.target.value } as Partial<LineForm>)}
      className={`${inputCls} ${w} px-1.5 py-1 text-center`}
    />
  );

  const heads = ["Start", "MIN", "FTM", "FTA", "2PM", "2PA", "3PM", "3PA", "OREB", "DREB", "AST", "STL", "BLK", "TO", "PF", "PTS", "REB", ""];

  function sideSection(side: Side) {
    const name = side === "home" ? form.homeName || "Home" : form.awayName || "Away";
    const teamId = side === "home" ? form.homeTeamId : form.awayTeamId;
    const lines = form.lines.filter((l) => l.side === side);
    const playerPts = lines.reduce((t, l) => t + linePoints(l), 0);
    const score = finalScore(side);
    const used = new Set(form.lines.map((l) => l.playerId));
    const available = players.filter((p) => !used.has(p.id));

    return (
      <div key={side} className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-display text-lg text-white">
            {name} <span className="text-white/40">· player stats</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {teamId && (
              <button type="button" onClick={() => addRoster(side)} className={btnGhost}>
                Add whole team
              </button>
            )}
            <select
              value=""
              onChange={(e) => addPlayer(side, e.target.value)}
              className={`${inputCls} py-1.5 text-xs`}
              aria-label={`Add a player to ${name}`}
            >
              <option value="">+ Add a player…</option>
              {available.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.jerseyNumber !== null ? `${p.jerseyNumber} · ` : ""}
                  {p.fullName}
                </option>
              ))}
            </select>
          </div>
        </div>

        {lines.length === 0 ? (
          <p className="mt-2 text-xs text-white/40">No players added for this side.</p>
        ) : (
          <>
            <div className="mt-2 overflow-x-auto rounded-sm border border-court-line">
              <table className="w-full min-w-[1100px] text-xs text-white">
                <thead>
                  <tr className="bg-court-black text-[11px] uppercase tracking-wider text-white/50">
                    <th className="sticky left-0 z-10 min-w-[10rem] bg-court-black px-2 py-2 text-left">Player</th>
                    {heads.map((h, i) => (
                      <th key={i} className="px-1 py-2 text-center">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l) => (
                    <tr key={l.playerId} className="border-t border-court-line">
                      <td className="sticky left-0 z-10 bg-court-panel px-2 py-1 font-semibold">{playerName(l.playerId)}</td>
                      <td className="px-1 py-1 text-center">
                        <input
                          type="checkbox"
                          checked={l.started}
                          onChange={(e) => setLine(l.playerId, { started: e.target.checked })}
                          aria-label="Started"
                        />
                      </td>
                      {(["minutes", "ftMade", "ftAtt", "fg2Made", "fg2Att", "fg3Made", "fg3Att", "oreb", "dreb", "ast", "stl", "blk", "tov", "pf"] as const).map(
                        (k) => (
                          <td key={k} className="px-1 py-1 text-center">
                            {numInput(l, k)}
                          </td>
                        )
                      )}
                      <td className="px-1 py-1 text-center font-bold text-mainstream-orange">{linePoints(l)}</td>
                      <td className="px-1 py-1 text-center">{num(l.oreb) + num(l.dreb)}</td>
                      <td className="px-1 py-1 text-center">
                        <button type="button" onClick={() => removeLine(l.playerId)} className="text-red-400 hover:underline">
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className={`mt-2 text-xs ${playerPts === score ? "text-white/40" : "text-yellow-400"}`}>
              Players' points add up to {playerPts}; {name}'s final score is {score}.
              {playerPts !== score && " These don't match. Check for a missing player or a typo before saving."}
            </p>
          </>
        )}
      </div>
    );
  }

  const periodRow = (label: string, values: string[], set: (v: string[]) => void) => (
    <div className="flex items-center gap-2">
      <span className="w-20 shrink-0 text-xs text-white/60">{label}</span>
      {PERIODS.map((p, i) => (
        <input
          key={p}
          type="number"
          min={0}
          aria-label={`${label} ${p}`}
          value={values[i]}
          onChange={(e) => set(values.map((v, j) => (j === i ? e.target.value : v)))}
          className={`${inputCls} w-14 px-1.5 py-1 text-center`}
        />
      ))}
    </div>
  );

  return (
    <div>
      <form onSubmit={submit} className="rounded-md border border-court-line bg-court-panel p-5">
        <p className="font-mono text-xs uppercase tracking-widest text-mainstream-orange">
          {editingId ? "Edit game" : "Add game"}
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <label className={labelCls}>Competition</label>
            <input
              className={`${inputCls} w-full`}
              value={form.competition}
              onChange={(e) => setForm({ ...form, competition: e.target.value })}
              required
            />
          </div>
          <div>
            <label className={labelCls}>Date</label>
            <input
              type="date"
              className={`${inputCls} w-full`}
              value={form.gameDate}
              onChange={(e) => setForm({ ...form, gameDate: e.target.value })}
              required
            />
          </div>
          <div>
            <label className={labelCls}>Status</label>
            <select
              className={`${inputCls} w-full`}
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as GameForm["status"] })}
            >
              <option value="final">Final</option>
              <option value="live">Live</option>
              <option value="scheduled">Upcoming</option>
            </select>
          </div>
          <div className="sm:col-span-4">
            <label className={labelCls}>Venue (optional)</label>
            <input
              className={`${inputCls} w-full`}
              value={form.venue}
              onChange={(e) => setForm({ ...form, venue: e.target.value })}
            />
          </div>

          {(["home", "away"] as const).map((side) => (
            <div key={side} className="sm:col-span-2">
              <label className={labelCls}>{side === "home" ? "Home team" : "Away team"}</label>
              <input
                className={`${inputCls} w-full`}
                value={side === "home" ? form.homeName : form.awayName}
                onChange={(e) => setForm(side === "home" ? { ...form, homeName: e.target.value } : { ...form, awayName: e.target.value })}
                placeholder={side === "home" ? "Mainstream" : "Opponent name"}
                required
              />
              <select
                className={`${inputCls} mt-2 w-full text-xs`}
                value={side === "home" ? form.homeTeamId : form.awayTeamId}
                onChange={(e) => chooseTeam(side, e.target.value)}
              >
                <option value="">Not one of our teams (opponent)</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                    {t.season ? ` (${t.season})` : ""}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <p className={labelCls}>Score by quarter</p>
            <div className="flex items-center gap-2 pl-[5.5rem] text-[11px] text-white/40">
              {PERIODS.map((p) => (
                <span key={p} className="w-14 text-center">
                  {p}
                </span>
              ))}
            </div>
            {periodRow(form.homeName || "Home", form.homeQ, (v) => setForm({ ...form, homeQ: v }))}
            {periodRow(form.awayName || "Away", form.awayQ, (v) => setForm({ ...form, awayQ: v }))}
            <div className="flex items-center gap-2 pt-1">
              <span className="w-20 shrink-0 text-xs text-white/60">Final score</span>
              {(["home", "away"] as const).map((side) => {
                const filled = anyFilled(side === "home" ? form.homeQ : form.awayQ);
                return (
                  <input
                    key={side}
                    type="number"
                    min={0}
                    aria-label={`${side} final score`}
                    disabled={filled}
                    value={filled ? String(finalScore(side)) : side === "home" ? form.homeScore : form.awayScore}
                    onChange={(e) => setForm(side === "home" ? { ...form, homeScore: e.target.value } : { ...form, awayScore: e.target.value })}
                    className={`${inputCls} w-20 px-1.5 py-1 text-center disabled:opacity-60`}
                  />
                );
              })}
            </div>
            <p className="text-[11px] text-white/40">Fill the quarters and the final score is added up for you.</p>
          </div>

          <div className="space-y-2">
            <p className={labelCls}>Team fouls by quarter</p>
            <div className="flex items-center gap-2 pl-[5.5rem] text-[11px] text-white/40">
              {PERIODS.map((p) => (
                <span key={p} className="w-14 text-center">
                  {p}
                </span>
              ))}
            </div>
            {periodRow(form.homeName || "Home", form.homeF, (v) => setForm({ ...form, homeF: v }))}
            {periodRow(form.awayName || "Away", form.awayF, (v) => setForm({ ...form, awayF: v }))}
            <p className="text-[11px] text-white/40">Leave blank if team fouls weren't tracked.</p>
          </div>
        </div>

        {sideSection("home")}
        {sideSection("away")}

        {error && <p className="mt-4 text-sm text-red-400">{error}</p>}
        {notice && <p className="mt-4 text-sm text-mainstream-orange">{notice}</p>}

        <div className="mt-6 flex gap-2">
          <button type="submit" disabled={saving} className={btnPrimary}>
            {saving ? "Saving…" : editingId ? "Save changes" : "Save game"}
          </button>
          {editingId && (
            <button type="button" onClick={reset} className={btnGhost}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="mt-8 space-y-2">
        {games.length === 0 && <p className="text-white/50">No games yet.</p>}
        {games.map((g) => (
          <div
            key={g.id}
            className="flex flex-col gap-3 rounded-md border border-court-line bg-court-panel p-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <p className="truncate font-display text-lg text-white">
                {g.homeName} {g.homeScore} – {g.awayScore} {g.awayName}
              </p>
              <p className="font-mono text-xs text-white/40">
                {g.gameDate} · {g.competition} · {g.status}
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Link href={`/stats/games/${g.id}`} className={btnGhost}>
                View
              </Link>
              <button onClick={() => startEdit(g.id)} className={btnGhost}>
                Edit
              </button>
              <button onClick={() => remove(g)} className={btnDanger}>
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
