import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { createTeam, listTeams, setTeamMembers } from "@/lib/stats-db";
import { TeamKind } from "@/lib/stats";

const KINDS: TeamKind[] = ["club", "championship", "external"];

export async function GET() {
  try {
    return NextResponse.json(await listTeams());
  } catch (err) {
    console.error("teams GET error:", err);
    return NextResponse.json({ error: "Couldn't load teams." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const kind: TeamKind = KINDS.includes(body?.kind) ? body.kind : "club";
  const season = typeof body?.season === "string" && body.season.trim() ? body.season.trim() : null;
  const playerIds: string[] = Array.isArray(body?.playerIds)
    ? body.playerIds.filter((p: unknown): p is string => typeof p === "string")
    : [];
  if (!name) return NextResponse.json({ error: "Enter a team name." }, { status: 400 });

  try {
    const id = await createTeam({ name, kind, season });
    await setTeamMembers(id, playerIds);
    return NextResponse.json({ id }, { status: 201 });
  } catch (err) {
    console.error("teams POST error:", err);
    return NextResponse.json({ error: "Couldn't create the team." }, { status: 500 });
  }
}
