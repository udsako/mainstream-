import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { createLiveGame } from "@/lib/live-db";

// Starts a new live game from the scoreboard setup screen.
export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const roster: { playerId: string; side: "home" | "away"; started: boolean }[] = [];
  const seen = new Set<string>();
  for (const r of Array.isArray(body.roster) ? body.roster : []) {
    if (!r || typeof r.playerId !== "string" || (r.side !== "home" && r.side !== "away")) {
      return NextResponse.json({ error: "Invalid roster." }, { status: 400 });
    }
    if (seen.has(r.playerId)) return NextResponse.json({ error: "A player is listed twice." }, { status: 400 });
    seen.add(r.playerId);
    roster.push({ playerId: r.playerId, side: r.side, started: r.started === true });
  }
  if (roster.length === 0) {
    return NextResponse.json({ error: "Add at least one player to the game." }, { status: 400 });
  }

  try {
    const result = await createLiveGame({
      competition: typeof body.competition === "string" ? body.competition : "",
      gameDate: typeof body.gameDate === "string" ? body.gameDate : "",
      venue: typeof body.venue === "string" ? body.venue : null,
      homeName: typeof body.homeName === "string" ? body.homeName : "",
      awayName: typeof body.awayName === "string" ? body.awayName : "",
      homeTeamId: typeof body.homeTeamId === "string" && body.homeTeamId ? body.homeTeamId : null,
      awayTeamId: typeof body.awayTeamId === "string" && body.awayTeamId ? body.awayTeamId : null,
      roster,
    });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ id: result.id }, { status: 201 });
  } catch (err) {
    console.error("live POST error:", err);
    return NextResponse.json({ error: "Couldn't start the game." }, { status: 500 });
  }
}
