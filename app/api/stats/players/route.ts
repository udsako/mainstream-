import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { createPlayer, listPlayers, toPublicPlayer } from "@/lib/stats-db";
import { parsePlayerInput } from "@/lib/stats";

// Admins get the full record; everyone else only gets public fields (no email).
export async function GET(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    const players = await listPlayers();
    return NextResponse.json(session ? players : players.map(toPublicPlayer));
  } catch (err) {
    console.error("players GET error:", err);
    return NextResponse.json({ error: "Couldn't load players." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = parsePlayerInput(await req.json().catch(() => null), false);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  try {
    const v = parsed.value;
    const player = await createPlayer({
      fullName: v.fullName as string,
      photoUrl: v.photoUrl ?? null,
      jerseyNumber: v.jerseyNumber ?? null,
      email: v.email ?? null,
      parentConsent: v.parentConsent ?? false,
    });
    return NextResponse.json(player, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (message.includes("players_email_unique") || message.includes("duplicate key")) {
      return NextResponse.json({ error: "That email is already on the roster." }, { status: 409 });
    }
    console.error("players POST error:", err);
    return NextResponse.json({ error: "Couldn't add the player." }, { status: 500 });
  }
}
