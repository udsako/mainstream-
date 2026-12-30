import { NextResponse } from "next/server";
import { listLiveGames } from "@/lib/live-db";

// Public: the games being scored right now (for the live banner and the scoreboard list).
export async function GET() {
  try {
    const games = await listLiveGames();
    return NextResponse.json(
      games.map((g) => ({
        id: g.id,
        competition: g.competition,
        homeName: g.homeName,
        awayName: g.awayName,
        homeScore: g.homeScore,
        awayScore: g.awayScore,
        currentPeriod: g.currentPeriod,
      }))
    );
  } catch (err) {
    console.error("live-now GET error:", err);
    return NextResponse.json({ error: "Couldn't load live games." }, { status: 500 });
  }
}
