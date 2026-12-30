
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BONUS_AT,
  EVENT_LABELS,
  buildFromEvents,
  mergeEvents,
  periodLabel,
  points,
} from "@/lib/stats";
import type {
  EventType,
  LiveEvent,
  PlayerEventType,
  Side,
} from "@/lib/stats";

interface RosterPlayer {
  playerId: string;
  side: Side;
  started: boolean;
  name: string;
  jersey: number | null;
  onCourt: boolean;
}

interface GameInfo {
  id: string;
  competition: string;
  homeName: string;
  awayName: string;
  status: string;
  currentPeriod: number;
}

interface LiveSubstitution {
  id: string;
  side: Side;
  outgoingPlayerId: string;
  incomingPlayerId: string;
}

type Sync = "synced" | "syncing" | "waiting" | "error";

const PERIODS = [1, 2, 3, 4, 5];

const ACTIONS: {
  type: PlayerEventType;
  label: string;
  tone: "score" | "plain" | "foul";
}[] = [
  { type: "ft_made", label: "+1 FT", tone: "score" },
  { type: "fg2_made", label: "+2", tone: "score" },
  { type: "fg3_made", label: "+3", tone: "score" },
  { type: "pf", label: "FOUL", tone: "foul" },
  { type: "ft_miss", label: "Miss FT", tone: "plain" },
  { type: "fg2_miss", label: "Miss 2", tone: "plain" },
  { type: "fg3_miss", label: "Miss 3", tone: "plain" },
  { type: "tov", label: "TO", tone: "plain" },
  { type: "oreb", label: "OREB", tone: "plain" },
  { type: "dreb", label: "DREB", tone: "plain" },
  { type: "ast", label: "AST", tone: "plain" },
  { type: "stl", label: "STL", tone: "plain" },
  { type: "blk", label: "BLK", tone: "plain" },
];

const TONE: Record<"score" | "plain" | "foul", string> = {
  score: "bg-mainstream-orange text-court-black hover:bg-mainstream-hot",
  plain:
    "border border-court-line bg-court-black text-white hover:border-mainstream-orange",
  foul:
    "border border-red-400/50 bg-court-black text-red-400 hover:bg-red-400/10",
};

function validPeriod(value: unknown): number {
  const period = Number(value);

  return Number.isInteger(period) && period >= 1 && period <= 8
    ? period
    : 1;
}

function makeId(): string {
  const rnd = () => Math.random().toString(36).slice(2, 10);

  try {
    if (
      typeof crypto !== "undefined" &&
      typeof crypto.randomUUID === "function"
    ) {
      return crypto.randomUUID();
    }
  } catch {
    /* fall through */
  }

  return `ev_${Date.now().toString(36)}_${rnd()}${rnd()}`;
}

// Apply unsynced substitutions on top of the server's current lineup.
function applyPendingSubstitutions(
  source: RosterPlayer[],
  substitutions: LiveSubstitution[]
): RosterPlayer[] {
  const result = source.map((p) => ({
    ...p,
    onCourt: p.onCourt ?? p.started,
  }));

  for (const sub of substitutions) {
    for (const player of result) {
      if (player.playerId === sub.outgoingPlayerId) {
        player.onCourt = false;
      }

      if (player.playerId === sub.incomingPlayerId) {
        player.onCourt = true;
      }
    }
  }

  return result;
}

export default function Console({ gameId }: { gameId: string }) {
  const router = useRouter();
  const storageKey = `ms-live-${gameId}`;

  const [game, setGame] = useState<GameInfo | null>(null);
  const [roster, setRoster] = useState<RosterPlayer[]>([]);
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [period, setPeriod] = useState(1);
  const [pendingCount, setPendingCount] = useState(0);
  const [sync, setSync] = useState<Sync>("synced");
  const [message, setMessage] = useState("");
  const [loadError, setLoadError] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [activeSide, setActiveSide] = useState<Side>("home");
  const [finishing, setFinishing] = useState(false);
  const [finished, setFinished] = useState(false);

  const [substitutionOpen, setSubstitutionOpen] = useState(false);
  const [incomingPlayerId, setIncomingPlayerId] = useState<string | null>(
    null
  );

  const eventsRef = useRef<LiveEvent[]>([]);
  const pendingRef = useRef<Set<string>>(new Set());
  const undoRef = useRef<Set<string>>(new Set());
  const inflightRef = useRef<Set<string>>(new Set());
  const substitutionsRef = useRef<LiveSubstitution[]>([]);
  const periodRef = useRef(1);
  const periodDirtyRef = useRef(false);
  const finishRef = useRef(false);
  const flushingRef = useRef(false);
  const readyRef = useRef(false);

  const commit = useCallback(() => {
    periodRef.current = validPeriod(periodRef.current);

    setEvents([...eventsRef.current]);
    setPeriod(periodRef.current);

    setPendingCount(
      pendingRef.current.size +
        undoRef.current.size +
        substitutionsRef.current.length +
        (periodDirtyRef.current ? 1 : 0)
    );

    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          events: eventsRef.current.filter((e) =>
            pendingRef.current.has(e.id)
          ),
          undo: [...undoRef.current],
          substitutions: substitutionsRef.current,
          period: periodRef.current,
          periodDirty: periodDirtyRef.current,
          finish: finishRef.current,
        })
      );
    } catch {
      /* storage full or blocked */
    }
  }, [storageKey]);

  const flush = useCallback(async () => {
    if (flushingRef.current || !readyRef.current) return;

    const sendEvents = eventsRef.current.filter((e) =>
      pendingRef.current.has(e.id)
    );

    const sendUndo = [...undoRef.current];
    const sendSubstitutions = [...substitutionsRef.current];
    const sentPeriod = validPeriod(periodRef.current);
    const sentFinish = finishRef.current;

    if (
      sendEvents.length === 0 &&
      sendUndo.length === 0 &&
      sendSubstitutions.length === 0 &&
      !periodDirtyRef.current &&
      !sentFinish
    ) {
      setSync("synced");
      return;
    }

    flushingRef.current = true;
    sendEvents.forEach((e) => inflightRef.current.add(e.id));
    setSync("syncing");

    try {
      const res = await fetch(`/api/stats/games/${gameId}/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          events: sendEvents.map((e) => ({
            id: e.id,
            side: e.side,
            playerId: e.playerId,
            type: e.type,
            period: validPeriod(e.period),
          })),
          substitutions: sendSubstitutions,
          undo: sendUndo,
          currentPeriod: sentPeriod,
          status: sentFinish ? "final" : undefined,
        }),
      });

      if (res.ok) {
        sendEvents.forEach((e) => pendingRef.current.delete(e.id));
        sendUndo.forEach((id) => undoRef.current.delete(id));

        const sentSubIds = new Set(sendSubstitutions.map((s) => s.id));

        substitutionsRef.current = substitutionsRef.current.filter(
          (s) => !sentSubIds.has(s.id)
        );

        if (periodRef.current === sentPeriod) {
          periodDirtyRef.current = false;
        }

        setMessage("");

        if (sentFinish) {
          finishRef.current = false;
          setFinished(true);
        }

        const waiting =
          pendingRef.current.size > 0 ||
          undoRef.current.size > 0 ||
          substitutionsRef.current.length > 0 ||
          periodDirtyRef.current;

        setSync(waiting ? "waiting" : "synced");
      } else if (res.status === 401) {
        setSync("error");
        setMessage(
          "Your admin login expired. Log in again at /admin in another tab. Your actions are saved on this device and will send afterwards."
        );
      } else {
        const data = await res.json().catch(() => null);
        setSync("error");
        setMessage(
          `Couldn't save to the server: ${
            data?.error || "unknown error"
          }. Your actions are kept on this device.`
        );
      }
    } catch {
      setSync("waiting");
    } finally {
      sendEvents.forEach((e) => inflightRef.current.delete(e.id));
      flushingRef.current = false;
      commit();
    }
  }, [gameId, commit]);

  const poll = useCallback(async () => {
    if (flushingRef.current || !readyRef.current) return;

    if (
      pendingRef.current.size > 0 ||
      undoRef.current.size > 0 ||
      substitutionsRef.current.length > 0 ||
      periodDirtyRef.current ||
      finishRef.current
    ) {
      return;
    }

    try {
      const res = await fetch(`/api/stats/games/${gameId}/events`);
      if (!res.ok) return;

      const data = await res.json();

      if (
        pendingRef.current.size > 0 ||
        undoRef.current.size > 0 ||
        substitutionsRef.current.length > 0 ||
        periodDirtyRef.current
      ) {
        return;
      }

      eventsRef.current = mergeEvents(
        data.events,
        eventsRef.current,
        pendingRef.current,
        undoRef.current
      );

      periodRef.current = validPeriod(data.game?.currentPeriod);

      setGame({
        ...data.game,
        currentPeriod: periodRef.current,
      });

      setRoster(data.roster || []);
      commit();
    } catch {
      /* offline: try again next time */
    }
  }, [gameId, commit]);

  // First load: server state, followed by locally saved unsynced actions.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(`/api/stats/games/${gameId}/events`);

        if (!res.ok) {
          const data = await res.json().catch(() => null);

          if (!cancelled) {
            setLoadError(
              res.status === 401
                ? "Log in at /admin first."
                : data?.error || "Couldn't load this game."
            );
          }

          return;
        }

        const data = await res.json();
        if (cancelled) return;

        let saved: {
          events?: LiveEvent[];
          undo?: string[];
          substitutions?: LiveSubstitution[];
          period?: number;
          periodDirty?: boolean;
          finish?: boolean;
        } | null = null;

        try {
          saved = JSON.parse(localStorage.getItem(storageKey) || "null");
        } catch {
          saved = null;
        }

        const serverEvents = (data.events || []) as LiveEvent[];
        const serverIds = new Set(serverEvents.map((e) => e.id));
        const serverPeriod = validPeriod(data.game?.currentPeriod);

        const localPending = (saved?.events || [])
          .filter((e) => !serverIds.has(e.id))
          .map((e) => ({
            ...e,
            period: validPeriod(
              e.period ?? saved?.period ?? serverPeriod
            ),
          }));

        localPending.forEach((e) => pendingRef.current.add(e.id));
        (saved?.undo || []).forEach((id) => undoRef.current.add(id));

        const serverSubIds = new Set(
          ((data.substitutions || []) as LiveSubstitution[]).map(
            (s) => s.id
          )
        );

        substitutionsRef.current = (saved?.substitutions || []).filter(
          (s) => !serverSubIds.has(s.id)
        );

        eventsRef.current = mergeEvents(
          serverEvents,
          localPending,
          pendingRef.current,
          undoRef.current
        );

        if (saved?.periodDirty) {
          periodRef.current = validPeriod(saved.period);
          periodDirtyRef.current = true;
        } else {
          periodRef.current = serverPeriod;
        }

        finishRef.current = !!saved?.finish;

        setGame({
          ...data.game,
          currentPeriod: serverPeriod,
        });

        setRoster(
          applyPendingSubstitutions(
            data.roster || [],
            substitutionsRef.current
          )
        );

        const firstSide = (data.roster as RosterPlayer[]).some(
          (r) => r.side === "home"
        )
          ? "home"
          : "away";

        setActiveSide(firstSide);

        readyRef.current = true;

        commit();
        flush();
      } catch {
        if (!cancelled) {
          setLoadError(
            "Couldn't reach the server. Check your connection and refresh."
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [gameId, storageKey, commit, flush]);

  useEffect(() => {
    const timer = setInterval(async () => {
      await flush();
      await poll();
    }, 4000);

    const online = () => flush();

    window.addEventListener("online", online);

    return () => {
      clearInterval(timer);
      window.removeEventListener("online", online);
    };
  }, [flush, poll]);

  useEffect(() => {
    if (finished) {
      router.push(`/stats/games/${gameId}`);
    }
  }, [finished, gameId, router]);

  const flushSoon = useCallback(() => {
    setTimeout(() => {
      flush();
    }, 250);
  }, [flush]);

  function record(
    type: EventType,
    side: Side,
    playerId: string | null
  ) {
    const eventPeriod = validPeriod(periodRef.current);

    const e: LiveEvent = {
      id: makeId(),
      side,
      playerId,
      type,
      period: eventPeriod,
      undone: false,
    };

    eventsRef.current = [...eventsRef.current, e];
    pendingRef.current.add(e.id);

    try {
      navigator.vibrate?.(12);
    } catch {
      /* not supported */
    }

    commit();
    setSync("waiting");
    flushSoon();
  }

  function undo(id: string) {
    const e = eventsRef.current.find((x) => x.id === id);
    if (!e) return;

    if (
      pendingRef.current.has(id) &&
      !inflightRef.current.has(id)
    ) {
      eventsRef.current = eventsRef.current.filter((x) => x.id !== id);
      pendingRef.current.delete(id);
    } else {
      eventsRef.current = eventsRef.current.map((x) =>
        x.id === id ? { ...x, undone: true } : x
      );

      undoRef.current.add(id);
    }

    commit();
    setSync("waiting");
    flushSoon();
  }

  function changePeriod(n: number) {
    periodRef.current = validPeriod(n);
    periodDirtyRef.current = true;

    commit();
    setSync("waiting");
    flushSoon();
  }

  function finishGame() {
    if (!confirm("End this game? The score becomes final.")) return;

    finishRef.current = true;
    setFinishing(true);

    commit();
    flush();
  }

  function confirmSubstitution() {
    if (!selectedPlayer || !incomingPlayerId) return;

    const incoming = roster.find(
      (p) => p.playerId === incomingPlayerId
    );

    if (
      !incoming ||
      incoming.side !== selectedPlayer.side ||
      incoming.onCourt ||
      !selectedPlayer.onCourt
    ) {
      return;
    }

    const substitution: LiveSubstitution = {
      id: makeId(),
      side: selectedPlayer.side,
      outgoingPlayerId: selectedPlayer.playerId,
      incomingPlayerId: incoming.playerId,
    };

    substitutionsRef.current = [
      ...substitutionsRef.current,
      substitution,
    ];

    setRoster((current) =>
      applyPendingSubstitutions(current, [substitution])
    );

    setSubstitutionOpen(false);
    setIncomingPlayerId(null);
    setSelected(null);

    commit();
    setSync("waiting");
    flushSoon();
  }

  const rosterEntries = useMemo(
    () =>
      roster.map((r) => ({
        playerId: r.playerId,
        side: r.side,
        started: r.started,
      })),
    [roster]
  );

  const state = useMemo(
    () => buildFromEvents(rosterEntries, events, period),
    [rosterEntries, events, period]
  );

  const lineOf = useMemo(
    () => new Map(state.lines.map((l) => [l.playerId, l])),
    [state]
  );

  const playerOf = useMemo(
    () => new Map(roster.map((r) => [r.playerId, r])),
    [roster]
  );

  if (loadError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-court-black px-4">
        <p className="max-w-sm text-center text-white/70">
          {loadError}
        </p>
      </main>
    );
  }

  if (!game) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-court-black">
        <p className="text-white/50">Loading game…</p>
      </main>
    );
  }

  const sideName = (s: Side) =>
    s === "home" ? game.homeName : game.awayName;

  const sidesWithPlayers = (["home", "away"] as const).filter((s) =>
    roster.some((r) => r.side === s)
  );

  const quickSides = (["home", "away"] as const).filter(
    (s) => !sidesWithPlayers.includes(s)
  );

  const foulsNow = (s: Side) =>
    (s === "home"
      ? state.homePeriodFouls
      : state.awayPeriodFouls)[period - 1] ?? 0;

  const shownSide = sidesWithPlayers.includes(activeSide)
    ? activeSide
    : sidesWithPlayers[0];

  const players = roster.filter((r) => r.side === shownSide);
  const selectedPlayer = selected ? playerOf.get(selected) : undefined;

  const benchPlayers = selectedPlayer
    ? roster.filter(
        (p) =>
          p.side === selectedPlayer.side &&
          !p.onCourt &&
          p.playerId !== selectedPlayer.playerId
      )
    : [];

  const recent = [...events]
    .filter((e) => !e.undone)
    .slice(-6)
    .reverse();

  const syncLabel =
    sync === "synced"
      ? "Saved"
      : sync === "syncing"
        ? "Saving…"
        : sync === "error"
          ? "Problem saving"
          : `${pendingCount} waiting to send`;

  const syncTone =
    sync === "synced"
      ? "text-white/50"
      : sync === "error"
        ? "text-red-400"
        : "text-mainstream-orange";

  return (
    <main className="min-h-screen bg-court-black px-3 pb-80 pt-4 text-white">
      <div className="mx-auto max-w-3xl">
        <div className="flex items-center justify-between text-xs">
          <Link
            href="/scoreboard"
            className="text-white/50 hover:text-mainstream-orange"
          >
            ← Games
          </Link>

          <span
            className={`font-mono uppercase tracking-widest ${syncTone}`}
          >
            {syncLabel}
          </span>
        </div>

        {message && (
          <p className="mt-2 rounded-sm border border-red-400/40 bg-red-400/10 p-2 text-xs text-red-300">
            {message}
          </p>
        )}

        <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-md border border-court-line bg-court-panel p-3">
          {(["home", "away"] as const).map((s) => (
            <div key={s} className={s === "away" ? "text-right" : ""}>
              <p className="truncate text-xs font-semibold uppercase tracking-widest text-white/50">
                {sideName(s)}
              </p>

              <p
                className={`font-display text-6xl leading-none ${
                  s === "home"
                    ? "text-mainstream-orange"
                    : "text-white"
                }`}
              >
                {s === "home" ? state.homeScore : state.awayScore}
              </p>

              <p
                className={`mt-1 text-xs ${
                  foulsNow(s) >= BONUS_AT
                    ? "font-bold text-mainstream-orange"
                    : "text-white/50"
                }`}
              >
                Fouls {foulsNow(s)}
                {foulsNow(s) >= BONUS_AT ? " · BONUS" : ""}
              </p>
            </div>
          ))}

          <div className="text-center">
            <p className="font-mono text-[10px] uppercase tracking-widest text-white/40">
              {game.competition}
            </p>
            <p className="font-display text-3xl leading-none">
              {periodLabel(period)}
            </p>
          </div>
        </div>

        <div
          className="mt-2 flex gap-1"
          role="group"
          aria-label="Quarter"
        >
          {PERIODS.map((p) => {
            const isActive = period === p;

            return (
              <button
                key={p}
                type="button"
                onClick={() => changePeriod(p)}
                aria-pressed={isActive}
                className={`h-11 flex-1 rounded-sm text-xs font-semibold uppercase tracking-widest transition-colors ${
                  isActive
                    ? "!bg-mainstream-orange !text-court-black hover:!bg-mainstream-orange focus:!bg-mainstream-orange"
                    : "border border-court-line text-white/60 hover:bg-court-panel hover:text-white"
                }`}
              >
                {periodLabel(p)}
              </button>
            );
          })}
        </div>

        {quickSides.map((s) => (
          <div
            key={s}
            className="mt-3 rounded-md border border-court-line bg-court-panel p-3"
          >
            <p className="text-xs font-semibold uppercase tracking-widest text-white/50">
              {sideName(s)} · score only
            </p>

            <div className="mt-2 grid grid-cols-4 gap-2">
              {(["team_pts_1", "team_pts_2", "team_pts_3"] as const).map(
                (t, i) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => record(t, s, null)}
                    className="h-12 rounded-sm bg-mainstream-orange text-sm font-bold text-court-black hover:bg-mainstream-hot"
                  >
                    +{i + 1}
                  </button>
                )
              )}

              <button
                type="button"
                onClick={() => record("team_foul", s, null)}
                className="h-12 rounded-sm border border-red-400/50 text-sm font-bold text-red-400 hover:bg-red-400/10"
              >
                Foul
              </button>
            </div>
          </div>
        ))}

        {sidesWithPlayers.length > 1 && (
          <div
            className="mt-3 flex border-b border-court-line"
            role="tablist"
          >
            {sidesWithPlayers.map((s) => (
              <button
                key={s}
                type="button"
                role="tab"
                aria-selected={shownSide === s}
                onClick={() => {
                  setActiveSide(s);
                  setSelected(null);
                }}
                className={`h-11 flex-1 text-xs font-semibold uppercase tracking-widest ${
                  shownSide === s
                    ? "-mb-px border-b-2 border-mainstream-orange text-white"
                    : "text-white/50"
                }`}
              >
                {sideName(s)}
              </button>
            ))}
          </div>
        )}

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {players.map((p) => {
            const l = lineOf.get(p.playerId);
            const isOn = selected === p.playerId;
            const fouledOut = (l?.pf ?? 0) >= 5;

            return (
              <button
                key={p.playerId}
                type="button"
                onClick={() => setSelected(isOn ? null : p.playerId)}
                aria-pressed={isOn}
                className={`min-h-[4rem] rounded-md border p-2 text-left transition ${
                  isOn
                    ? "border-mainstream-orange bg-mainstream-orange/15"
                    : "border-court-line bg-court-panel hover:border-white/30"
                }`}
              >
                <span className="flex items-center gap-2">
                  <span className="font-display text-xl text-white/40">
                    {p.jersey ?? ""}
                  </span>

                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                    {p.name}
                    {p.started ? "*" : ""}
                  </span>
                </span>

                <span className="mt-1 flex items-center justify-between gap-2 text-xs">
                  <span className="text-white/60">
                    {l ? points(l) : 0} pts · {l?.pf ?? 0} PF
                  </span>

                  <span
                    className={
                      p.onCourt
                        ? "font-bold text-mainstream-orange"
                        : "text-white/35"
                    }
                  >
                    {p.onCourt ? "ON COURT" : "BENCH"}
                  </span>
                </span>

                {fouledOut && (
                  <span className="mt-1 block text-xs font-bold text-red-400">
                    5 FOULS
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <p className="mt-2 text-xs text-white/40">
          * Starter · Tap a player to record an action or make a substitution.
        </p>

        <h2 className="mt-6 font-display text-xl">
          Recent actions
        </h2>

        <ul className="mt-2 space-y-1">
          {recent.length === 0 && (
            <li className="text-sm text-white/40">Nothing yet.</li>
          )}

          {recent.map((e) => (
            <li
              key={e.id}
              className="flex items-center justify-between gap-2 rounded-sm border border-court-line bg-court-panel px-3 py-2 text-sm"
            >
              <span className="min-w-0 truncate">
                <span className="font-semibold">
                  {e.playerId
                    ? playerOf.get(e.playerId)?.name ?? "Player"
                    : sideName(e.side)}
                </span>

                <span className="text-white/60">
                  {" · "}
                  {EVENT_LABELS[e.type]}
                  {" · "}
                  {periodLabel(validPeriod(e.period))}
                </span>
              </span>

              <button
                type="button"
                onClick={() => undo(e.id)}
                className="h-9 shrink-0 rounded-sm border border-court-line px-3 text-xs uppercase tracking-widest text-white/70 hover:border-red-400 hover:text-red-400"
              >
                Undo
              </button>
            </li>
          ))}
        </ul>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={finishGame}
            disabled={finishing}
            className="h-11 rounded-sm border border-red-400/50 px-5 text-xs font-semibold uppercase tracking-widest text-red-400 hover:bg-red-400/10 disabled:opacity-50"
          >
            {finishing ? "Finishing…" : "End game"}
          </button>

          <a
            href={`/scoreboard/${gameId}/display`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs uppercase tracking-widest text-white/50 hover:text-mainstream-orange"
          >
            Open TV display ↗
          </a>
        </div>
      </div>

      {/* PLAYER ACTION PANEL */}
      {selectedPlayer && !substitutionOpen && (
        <div className="fixed inset-x-0 bottom-0 z-30 max-h-[85dvh] overflow-y-auto border-t border-mainstream-orange/50 bg-court-panel p-3 pb-6 shadow-[0_-8px_24px_rgba(0,0,0,0.5)]">
          <div className="mx-auto max-w-3xl">
            <div className="mb-2 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {selectedPlayer.jersey !== null
                    ? `#${selectedPlayer.jersey} `
                    : ""}
                  {selectedPlayer.name}
                </p>
                <span className="text-[10px] uppercase tracking-widest text-white/40">
                  {selectedPlayer.onCourt ? "ON COURT" : "BENCH"}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setSelected(null)}
                className="h-9 shrink-0 rounded-sm border border-court-line px-3 text-xs font-semibold uppercase tracking-widest text-white/60"
              >
                Done
              </button>
            </div>

            {/* SUBSTITUTION CONTROLS ARE NOW ABOVE THE STAT BUTTONS */}
            <div className="mb-3">
              <button
                type="button"
                disabled={!selectedPlayer.onCourt || benchPlayers.length === 0}
                onClick={() => {
                  setIncomingPlayerId(null);
                  setSubstitutionOpen(true);
                }}
                className="h-12 w-full rounded-sm bg-mainstream-orange text-xs font-bold uppercase tracking-widest text-court-black hover:bg-mainstream-hot disabled:cursor-not-allowed disabled:opacity-40"
              >
                Substitute Player
              </button>

              {selectedPlayer.onCourt && benchPlayers.length === 0 && (
                <p className="mt-2 text-center text-xs text-white/40">
                  No available bench players for this team.
                </p>
              )}

              {!selectedPlayer.onCourt && (
                <p className="mt-2 text-center text-xs text-white/40">
                  Select an on-court player to make a substitution.
                </p>
              )}
            </div>

            <div className="grid grid-cols-4 gap-2">
              {ACTIONS.map((a) => (
                <button
                  key={a.type}
                  type="button"
                  onClick={() =>
                    record(
                      a.type,
                      selectedPlayer.side,
                      selectedPlayer.playerId
                    )
                  }
                  className={`h-11 rounded-sm text-xs font-bold sm:text-sm ${TONE[a.tone]}`}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBSTITUTION POPUP */}
      {substitutionOpen && selectedPlayer && (
        <div className="fixed inset-0 z-40 flex items-end justify-center overflow-y-auto bg-black/75 p-3 sm:items-center">
          <div className="my-auto max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-md border border-mainstream-orange/50 bg-court-panel p-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-mainstream-orange">
                  Player substitution
                </p>

                <h2 className="mt-1 font-display text-2xl">
                  Choose replacement
                </h2>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSubstitutionOpen(false);
                  setIncomingPlayerId(null);
                }}
                className="h-9 w-9 shrink-0 rounded-sm border border-court-line text-white/60 hover:text-white"
                aria-label="Close substitution popup"
              >
                ×
              </button>
            </div>

            <div className="mt-4 rounded-sm border border-court-line bg-court-black p-3">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-white/40">
                Leaving the court
              </p>

              <p className="mt-1 font-semibold">
                {selectedPlayer.jersey !== null
                  ? `#${selectedPlayer.jersey} `
                  : ""}
                {selectedPlayer.name}
              </p>
            </div>

            <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-white/50">
              Available bench players
            </p>

            <div className="mt-2 max-h-64 space-y-2 overflow-y-auto">
              {benchPlayers.map((p) => {
                const isChosen = incomingPlayerId === p.playerId;

                return (
                  <button
                    key={p.playerId}
                    type="button"
                    onClick={() => setIncomingPlayerId(p.playerId)}
                    aria-pressed={isChosen}
                    className={`flex min-h-14 w-full items-center gap-3 rounded-sm border p-3 text-left ${
                      isChosen
                        ? "border-mainstream-orange bg-mainstream-orange/10"
                        : "border-court-line bg-court-black hover:border-white/40"
                    }`}
                  >
                    <span className="font-display text-xl text-white/40">
                      {p.jersey ?? ""}
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">
                        {p.name}
                      </span>
                      <span className="text-xs text-white/40">
                        {lineOf.get(p.playerId)
                          ? `${points(lineOf.get(p.playerId)!)} pts`
                          : "0 pts"}
                      </span>
                    </span>

                    {isChosen && (
                      <span className="text-xs font-bold text-mainstream-orange">
                        SELECTED
                      </span>
                    )}
                  </button>
                );
              })}

              {benchPlayers.length === 0 && (
                <p className="rounded-sm border border-court-line p-4 text-center text-sm text-white/40">
                  There are no players available on the bench.
                </p>
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!incomingPlayerId}
                onClick={confirmSubstitution}
                className="h-12 rounded-sm bg-mainstream-orange text-xs font-bold uppercase tracking-widest text-court-black hover:bg-mainstream-hot disabled:cursor-not-allowed disabled:opacity-40"
              >
                Confirm substitution
              </button>

              <button
                type="button"
                onClick={() => {
                  setSubstitutionOpen(false);
                  setIncomingPlayerId(null);
                }}
                className="h-12 rounded-sm border border-court-line text-xs font-semibold uppercase tracking-widest text-white/60"
              >
                Cancel
              </button>
            </div>

            <p className="mt-3 text-center text-[11px] text-white/35">
              Substitutions do not change player statistics.
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
