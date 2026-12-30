import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { deleteTeam, setTeamMembers, updateTeam } from "@/lib/stats-db";
import { TeamKind } from "@/lib/stats";

const KINDS: TeamKind[] = ["club", "championship", "external"];

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const patch: { name?: string; kind?: TeamKind; season?: string | null } = {};
  if (body.name !== undefined) {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) return NextResponse.json({ error: "Enter a team name." }, { status: 400 });
    patch.name = name;
  }
  if (body.kind !== undefined) {
    if (!KINDS.includes(body.kind)) return NextResponse.json({ error: "Invalid team type." }, { status: 400 });
    patch.kind = body.kind;
  }
  if (body.season !== undefined) {
    patch.season = typeof body.season === "string" && body.season.trim() ? body.season.trim() : null;
  }

  try {
    await updateTeam(id, patch);
    if (Array.isArray(body.playerIds)) {
      await setTeamMembers(
        id,
        body.playerIds.filter((p: unknown): p is string => typeof p === "string")
      );
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("teams PATCH error:", err);
    return NextResponse.json({ error: "Couldn't save the team." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  try {
    await deleteTeam(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("teams DELETE error:", err);
    return NextResponse.json({ error: "Couldn't remove the team." }, { status: 500 });
  }
}
