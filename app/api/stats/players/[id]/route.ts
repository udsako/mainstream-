import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { deletePlayer, updatePlayer } from "@/lib/stats-db";
import { parsePlayerInput } from "@/lib/stats";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const parsed = parsePlayerInput(await req.json().catch(() => null), true);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  try {
    const player = await updatePlayer(id, parsed.value);
    if (!player) return NextResponse.json({ error: "Player not found." }, { status: 404 });
    return NextResponse.json(player);
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (message.includes("players_email_unique") || message.includes("duplicate key")) {
      return NextResponse.json({ error: "That email is already on the roster." }, { status: 409 });
    }
    console.error("players PATCH error:", err);
    return NextResponse.json({ error: "Couldn't save the player." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  try {
    await deletePlayer(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("players DELETE error:", err);
    return NextResponse.json({ error: "Couldn't remove the player." }, { status: 500 });
  }
}
