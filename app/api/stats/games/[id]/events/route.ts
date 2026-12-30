
import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { getGame, getGameLines } from "@/lib/stats-db";
import {
  appendEvents,
  appendSubstitutions,
  listEvents,
  listSubstitutions,
  markUndone,
  recomputeGame,
  setGameMeta,
  setStartingLineup,
  updateLiveEvent,
  LiveSubstitution,
} from "@/lib/live-db";
import {
  MAX_PERIODS,
  TEAM_EVENT_TYPES,
  parseEventInput,
  Side,
} from "@/lib/stats";

function validPeriod(value: unknown): number {
  const p = Number(value);
  return Number.isInteger(p) && p >= 1 && p <= MAX_PERIODS ? p : 1;
}

function makeActiveLineup(
  roster: { playerId: string; side: Side; started: boolean }[],
  substitutions: LiveSubstitution[]
): Set<string> {
  const active = new Set(
    roster.filter((p) => p.started).map((p) => p.playerId)
  );

  for (const sub of substitutions) {
    active.delete(sub.outgoingPlayerId);
    active.add(sub.incomingPlayerId);
  }

  return active;
}

// The scoreboard loads the game, roster, events, and current lineup here.
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = getSessionFromRequest(req);

  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  const { id } = await params;

  try {
    const game = await getGame(id);

    if (!game) {
      return NextResponse.json(
        { error: "Not found" },
        { status: 404 }
      );
    }

    const [lines, events, substitutions] = await Promise.all([
      getGameLines(id),
      listEvents(id),
      listSubstitutions(id),
    ]);

    const active = makeActiveLineup(
      lines.map((l) => ({
        playerId: l.playerId,
        side: l.side,
        started: l.started,
      })),
      substitutions
    );

    return NextResponse.json({
      game: {
        id: game.id,
        competition: game.competition,
        homeName: game.homeName,
        awayName: game.awayName,
        status: game.status,
        currentPeriod: validPeriod(game.currentPeriod),
      },
      roster: lines.map((l) => ({
        playerId: l.playerId,
        side: l.side,
        started: l.started,
        name: l.player.fullName,
        jersey: l.player.jerseyNumber,
        onCourt: active.has(l.playerId),
      })),
      events,
      substitutions,
    });
  } catch (err) {
    console.error("events GET error:", err);

    return NextResponse.json(
      { error: "Couldn't load the game." },
      { status: 500 }
    );
  }
}

// Receives scoring events and substitutions independently.
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = getSessionFromRequest(req);

  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  const { id } = await params;
  const body = await req.json().catch(() => null);

  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { error: "Invalid request." },
      { status: 400 }
    );
  }

  const rawEvents: unknown[] = Array.isArray(body.events)
    ? body.events
    : [];

  const rawSubstitutions: unknown[] = Array.isArray(body.substitutions)
    ? body.substitutions
    : [];

  const undo: string[] = Array.isArray(body.undo)
    ? body.undo.filter(
        (x: unknown): x is string => typeof x === "string"
      )
    : [];

  if (
    rawEvents.length > 200 ||
    rawSubstitutions.length > 100 ||
    undo.length > 200
  ) {
    return NextResponse.json(
      { error: "Batch too large." },
      { status: 400 }
    );
  }

  let currentPeriod: number | undefined;

  if (body.currentPeriod !== undefined) {
    const p = Number(body.currentPeriod);

    if (
      !Number.isInteger(p) ||
      p < 1 ||
      p > MAX_PERIODS
    ) {
      return NextResponse.json(
        { error: "Invalid quarter." },
        { status: 400 }
      );
    }

    currentPeriod = p;
  }

  const status =
    body.status === "live" || body.status === "final"
      ? body.status
      : undefined;

  try {
    const game = await getGame(id);

    if (!game) {
      return NextResponse.json(
        { error: "Game not found." },
        { status: 404 }
      );
    }

    const roster = await getGameLines(id);

    const sideOf = new Map(
      roster.map((r) => [r.playerId, r.side])
    );

    const sidesWithPlayers = new Set(
      roster.map((r) => r.side)
    );

    // Validate scoring events using the existing scoring rules.
    const events = [];

    for (const raw of rawEvents) {
      const parsed = parseEventInput(raw);

      if (!parsed.ok) {
        return NextResponse.json(
          { error: parsed.error },
          { status: 400 }
        );
      }

      const e = parsed.value;

      if (e.playerId !== null) {
        if (sideOf.get(e.playerId) !== e.side) {
          return NextResponse.json(
            {
              error: "That player isn't on this game's roster.",
            },
            { status: 400 }
          );
        }
      } else if (
          TEAM_EVENT_TYPES.includes(
            e.type as (typeof TEAM_EVENT_TYPES)[number]
          ) &&
          sidesWithPlayers.has(e.side)
        ) {
          return NextResponse.json(
            {
              error: "Points for a side with players must be given to a player.",
            },
            { status: 400 }
          );
        }

      events.push(e);
    }

    // Validate substitutions against the actual active lineup.
    const existingSubs = await listSubstitutions(id);

    const active = makeActiveLineup(
      roster.map((r) => ({
        playerId: r.playerId,
        side: r.side,
        started: r.started,
      })),
      existingSubs
    );

    const substitutions: LiveSubstitution[] = [];

    for (const raw of rawSubstitutions) {
      if (!raw || typeof raw !== "object") {
        return NextResponse.json(
          { error: "Invalid substitution." },
          { status: 400 }
        );
      }

      const item = raw as Record<string, unknown>;

      const sub: LiveSubstitution = {
        id: String(item.id || ""),
        side: item.side as Side,
        outgoingPlayerId: String(item.outgoingPlayerId || ""),
        incomingPlayerId: String(item.incomingPlayerId || ""),
      };

      if (
        !sub.id ||
        !["home", "away"].includes(sub.side) ||
        !sub.outgoingPlayerId ||
        !sub.incomingPlayerId ||
        sub.outgoingPlayerId === sub.incomingPlayerId
      ) {
        return NextResponse.json(
          { error: "Invalid substitution details." },
          { status: 400 }
        );
      }

      if (
        sideOf.get(sub.outgoingPlayerId) !== sub.side ||
        sideOf.get(sub.incomingPlayerId) !== sub.side
      ) {
        return NextResponse.json(
          {
            error: "Both players must belong to the same team's roster.",
          },
          { status: 400 }
        );
      }

      if (!active.has(sub.outgoingPlayerId)) {
        return NextResponse.json(
          {
            error: "The player leaving the court is not currently on court.",
          },
          { status: 400 }
        );
      }

      if (active.has(sub.incomingPlayerId)) {
        return NextResponse.json(
          {
            error: "The replacement player is already on court.",
          },
          { status: 400 }
        );
      }

      active.delete(sub.outgoingPlayerId);
      active.add(sub.incomingPlayerId);

      substitutions.push(sub);
    }

    // These are independent writes. Substitutions never become stat events.
    await appendEvents(id, events);
    await markUndone(id, undo);
    await appendSubstitutions(id, substitutions);
    await setGameMeta(id, { currentPeriod, status });

    // Recompute from scoring events only.
    await recomputeGame(id);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("events POST error:", err);

    return NextResponse.json(
      { error: "Couldn't save the actions." },
      { status: 500 }
    );
  }
}
