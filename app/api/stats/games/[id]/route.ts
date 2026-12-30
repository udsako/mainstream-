import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { deleteGame, getGame, getGameLines, saveGame } from "@/lib/stats-db";
import { parseGameInput } from "@/lib/stats";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const game = await getGame(id);
    if (!game) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const lines = await getGameLines(id);
    return NextResponse.json({ game, lines });
  } catch (err) {
    console.error("game GET error:", err);
    return NextResponse.json({ error: "Couldn't load the game." }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const parsed = parseGameInput(await req.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  try {
    await saveGame(id, parsed.value);
    return NextResponse.json({ id });
  } catch (err) {
    if (err instanceof Error && err.message === "Game not found.") {
      return NextResponse.json({ error: "Game not found." }, { status: 404 });
    }
    console.error("game PUT error:", err);
    return NextResponse.json({ error: "Couldn't save the game." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  try {
    await deleteGame(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("game DELETE error:", err);
    return NextResponse.json({ error: "Couldn't remove the game." }, { status: 500 });
  }
}
