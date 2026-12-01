import { NextRequest, NextResponse } from "next/server";
import { getAll, add, getById } from "@/lib/db";
import { Opportunity, RegistrationMode } from "@/lib/opportunities";
import { getSessionFromRequest } from "@/lib/auth";

const MODES: RegistrationMode[] = ["both", "participants", "viewers", "none"];

export async function GET() {
  const opportunities = await getAll();
  return NextResponse.json(opportunities);
}

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const {
    title,
    category,
    venue,
    description,
    deadline,
    keepVisibleAfterDeadline,
    subEvents,
    ticketLink,
    registrationMode,
  } = body;

  if (!title || !category || !venue || !description || !deadline) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  // Clean URL slug (e.g. "skill-development-training"). If it's taken,
  // add a short suffix instead of failing.
  const baseSlug =
    String(title).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "event";
  let id = baseSlug;
  if (await getById(id)) {
    id = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
  }

  const opportunity: Opportunity = {
    id,
    title,
    category: String(category).trim(),
    venue,
    description,
    deadline,
    keepVisibleAfterDeadline: !!keepVisibleAfterDeadline,
    subEvents: Array.isArray(subEvents) ? subEvents.filter(Boolean) : undefined,
    ticketLink: ticketLink ? String(ticketLink).trim() : undefined,
    registrationMode: MODES.includes(registrationMode) ? registrationMode : "both",
  };

  await add(opportunity);
  return NextResponse.json(opportunity, { status: 201 });
}