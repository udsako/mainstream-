
import { supabase } from "./supabase";
import {
  Game,
  GameLine,
  getGame,
  getGameLines,
  lineToRow,
  saveGame,
} from "./stats-db";
import {
  GameInput,
  LiveEvent,
  Side,
  buildFromEvents,
  parseGameInput,
} from "./stats";

// Server-side only.

function eventFromRow(r: any): LiveEvent {
  return {
    id: r.id,
    side: r.side as Side,
    playerId: r.player_id ?? null,
    type: r.type,
    period: r.period,
    undone: !!r.undone,
  };
}

export async function listEvents(gameId: string): Promise<LiveEvent[]> {
  const { data, error } = await supabase
    .from("stat_events")
    .select("*")
    .eq("game_id", gameId)
    .order("seq");

  if (error) throw new Error(error.message);

  return (data || []).map(eventFromRow);
}

// Retried batches are safe: an event id that already exists is skipped.
export async function appendEvents(
  gameId: string,
  events: Omit<LiveEvent, "undone">[]
): Promise<void> {
  if (events.length === 0) return;

  const rows = events.map((e) => ({
    id: e.id,
    game_id: gameId,
    side: e.side,
    player_id: e.playerId,
    type: e.type,
    period: e.period,
  }));

  const { error } = await supabase
    .from("stat_events")
    .upsert(rows, {
      onConflict: "id",
      ignoreDuplicates: true,
    });

  if (error) throw new Error(error.message);
}

export async function markUndone(
  gameId: string,
  ids: string[]
): Promise<void> {
  if (ids.length === 0) return;

  const { error } = await supabase
    .from("stat_events")
    .update({ undone: true })
    .eq("game_id", gameId)
    .in("id", ids);

  if (error) throw new Error(error.message);
}


export async function updateLiveEvent(
  gameId: string,
  event: Omit<LiveEvent, "undone"> 
): Promise<void> {
  const { error } = await supabase
    .from("stat_events")
    .update({
      side: event.side,
      player_id: event.playerId,
      type: event.type,
      period: event.period,
    })
    .eq("game_id", gameId)
    .eq("id", event.id);

  if (error) throw new Error(error.message);
}

export async function setStartingLineup(
  gameId: string,
  side: Side,
  playerIds: string[]
): Promise<void> {
  const { data: roster, error: rosterError } = await supabase
    .from("game_stats")
    .select("player_id")
    .eq("game_id", gameId)
    .eq("side", side);

  if (rosterError) throw new Error(rosterError.message);

  const rosterIds = new Set(
    (roster || []).map((row) => row.player_id)
  );

  if (
    playerIds.length !== 5 ||
    new Set(playerIds).size !== 5 ||
    playerIds.some((id) => !rosterIds.has(id))
  ) {
    throw new Error(
      "Select exactly five players from this team's game roster."
    );
  }

  const { error: resetError } = await supabase
    .from("game_stats")
    .update({ started: false })
    .eq("game_id", gameId)
    .eq("side", side);

  if (resetError) throw new Error(resetError.message);

  const { error: updateError } = await supabase
    .from("game_stats")
    .update({ started: true })
    .eq("game_id", gameId)
    .in("player_id", playerIds);

  if (updateError) throw new Error(updateError.message);
}


// Substitutions are deliberately separate from LiveEvent.
// They never contribute to points, fouls, rebounds, or other player statistics.

export interface LiveSubstitution {
  id: string;
  side: Side;
  outgoingPlayerId: string;
  incomingPlayerId: string;
}

function substitutionFromRow(r: any): LiveSubstitution {
  return {
    id: r.id,
    side: r.side as Side,
    outgoingPlayerId: r.outgoing_player_id,
    incomingPlayerId: r.incoming_player_id,
  };
}

export async function listSubstitutions(
  gameId: string
): Promise<LiveSubstitution[]> {
  const { data, error } = await supabase
    .from("game_substitutions")
    .select("*")
    .eq("game_id", gameId)
    .order("seq", { ascending: true });

  if (error) throw new Error(error.message);

  return (data || []).map(substitutionFromRow);
}

// Retried substitution batches are safe because each substitution has a unique ID.
export async function appendSubstitutions(
  gameId: string,
  substitutions: LiveSubstitution[]
): Promise<void> {
  if (substitutions.length === 0) return;

  const rows = substitutions.map((s) => ({
    id: s.id,
    game_id: gameId,
    side: s.side,
    outgoing_player_id: s.outgoingPlayerId,
    incoming_player_id: s.incomingPlayerId,
  }));

  const { error } = await supabase
    .from("game_substitutions")
    .upsert(rows, {
      onConflict: "id",
      ignoreDuplicates: true,
    });

  if (error) throw new Error(error.message);
}

export async function setGameMeta(
  gameId: string,
  meta: { currentPeriod?: number; status?: Game["status"] }
): Promise<void> {
  const row: Record<string, unknown> = {};

  if (meta.currentPeriod !== undefined) {
    row.current_period = meta.currentPeriod;
  }

  if (meta.status !== undefined) {
    row.status = meta.status;
  }

  if (Object.keys(row).length === 0) return;

  const { error } = await supabase
    .from("games")
    .update(row)
    .eq("id", gameId);

  if (error) throw new Error(error.message);
}

// Rebuilds scores and player statistics from scoring events only.
// Substitutions are intentionally excluded.
export async function recomputeGame(gameId: string): Promise<void> {
  const game = await getGame(gameId);

  if (!game) throw new Error("Game not found.");

  const roster = await getGameLines(gameId);
  const events = await listEvents(gameId);

  const state = buildFromEvents(
    roster.map((r) => ({
      playerId: r.playerId,
      side: r.side,
      started: r.started,
    })),
    events,
    game.currentPeriod
  );

  const minutes = new Map(
    roster.map((r) => [r.playerId, r.minutes])
  );

  if (state.lines.length > 0) {
    const rows = state.lines.map((l) =>
      lineToRow(gameId, {
        ...l,
        minutes: minutes.get(l.playerId) ?? null,
      })
    );

    const { error } = await supabase
      .from("game_stats")
      .upsert(rows, {
        onConflict: "game_id,player_id",
      });

    if (error) throw new Error(error.message);
  }

  const { error: gErr } = await supabase
    .from("games")
    .update({
      home_score: state.homeScore,
      away_score: state.awayScore,
      home_period_scores: state.homePeriodScores,
      away_period_scores: state.awayPeriodScores,
      home_period_fouls: state.homePeriodFouls,
      away_period_fouls: state.awayPeriodFouls,
    })
    .eq("id", gameId);

  if (gErr) throw new Error(gErr.message);
}

export interface NewLiveGame {
  competition: string;
  gameDate: string;
  venue: string | null;
  homeName: string;
  awayName: string;
  homeTeamId: string | null;
  awayTeamId: string | null;
  roster: {
    playerId: string;
    side: Side;
    started: boolean;
  }[];
}

export async function createLiveGame(
  input: NewLiveGame
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const draft: GameInput = {
    competition: input.competition,
    gameDate: input.gameDate,
    venue: input.venue,
    status: "live",
    homeName: input.homeName,
    awayName: input.awayName,
    homeTeamId: input.homeTeamId,
    awayTeamId: input.awayTeamId,
    homeScore: 0,
    awayScore: 0,
    homePeriodScores: [],
    awayPeriodScores: [],
    homePeriodFouls: [],
    awayPeriodFouls: [],
    lines: input.roster.map((r) => ({
      playerId: r.playerId,
      side: r.side,
      started: r.started,
      minutes: null,
      ftMade: 0,
      ftAtt: 0,
      fg2Made: 0,
      fg2Att: 0,
      fg3Made: 0,
      fg3Att: 0,
      oreb: 0,
      dreb: 0,
      ast: 0,
      stl: 0,
      blk: 0,
      tov: 0,
      pf: 0,
    })),
  };

  const parsed = parseGameInput(draft);

  if (!parsed.ok) {
    return { ok: false, error: parsed.error };
  }

  const id = await saveGame(null, parsed.value, "scoreboard");

  return { ok: true, id };
}

export async function listLiveGames(): Promise<Game[]> {
  const { data, error } = await supabase
    .from("games")
    .select("*")
    .eq("status", "live")
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);

  return (data || []).map((r: any) => ({
    id: r.id,
    competition: r.competition,
    gameDate: r.game_date,
    venue: r.venue ?? null,
    status: r.status,
    homeName: r.home_name,
    awayName: r.away_name,
    homeTeamId: r.home_team_id ?? null,
    awayTeamId: r.away_team_id ?? null,
    homeScore: r.home_score,
    awayScore: r.away_score,
    currentPeriod: Number(r.current_period) || 1,
    homePeriodScores: r.home_period_scores ?? [],
    awayPeriodScores: r.away_period_scores ?? [],
    homePeriodFouls: r.home_period_fouls ?? [],
    awayPeriodFouls: r.away_period_fouls ?? [],
    source: r.source,
  }));
}

export type { GameLine };
