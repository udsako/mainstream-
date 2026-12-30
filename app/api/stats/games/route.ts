import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { listGames, saveGame } from "@/lib/stats-db";
import { parseGameInput } from "@/lib/stats";

export async function GET() {
  try {
    return NextResponse.json(await listGames(200));
  } catch (err) {
    console.error("games GET error:", err);
    return NextResponse.json({ error: "Couldn't load games." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = parseGameInput(await req.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  try {
    const id = await saveGame(null, parsed.value);
    return NextResponse.json({ id }, { status: 201 });
  } catch (err) {
    console.error("games POST error:", err);
    return NextResponse.json({ error: "Couldn't save the game." }, { status: 500 });
  }
}
