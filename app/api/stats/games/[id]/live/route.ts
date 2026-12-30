
import { NextResponse } from "next/server";
import { getGame } from "@/lib/stats-db";
import { MAX_PERIODS } from "@/lib/stats";

// Public: only the information needed by the venue TV display.
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const g = await getGame(id);

    if (!g) {
      return NextResponse.json(
        { error: "Not found" },
        { status: 404 }
      );
    }

    const rawPeriod = Number(g.currentPeriod);

    const currentPeriod =
      Number.isInteger(rawPeriod) &&
      rawPeriod >= 1 &&
      rawPeriod <= MAX_PERIODS
        ? rawPeriod
        : 1;

    return NextResponse.json({
      id: g.id,
      competition: g.competition,
      status: g.status,
      homeName: g.homeName,
      awayName: g.awayName,
      homeScore: g.homeScore,
      awayScore: g.awayScore,
      currentPeriod,
      homePeriodFouls: g.homePeriodFouls,
      awayPeriodFouls: g.awayPeriodFouls,
    });
  } catch (err) {
    console.error("game live GET error:", err);

    return NextResponse.json(
      { error: "Couldn't load the game." },
      { status: 500 }
    );
  }
}
