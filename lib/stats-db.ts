import { randomUUID } from "crypto";
import { supabase } from "./supabase";
import { GameInput, GameStatus, PlayerInput, Side, StatLine, TeamKind } from "./stats";

// Server-side only (uses the service role client).

export interface Player {
  id: string;
  fullName: string;
  photoUrl: string | null;
  jerseyNumber: number | null;
  email: string | null;
  parentConsent: boolean;
  createdAt: string;
}

// What the public site may see. Never includes email or consent details.
export interface PublicPlayer {
  id: string;
  fullName: string;
  photoUrl: string | null;
  jerseyNumber: number | null;
}

export interface Team {
  id: string;
  name: string;
  kind: TeamKind;
  season: string | null;
  playerIds: string[];
}

export interface Game {
  id: string;
  competition: string;
  gameDate: string;
  venue: string | null;
  status: GameStatus;
  currentPeriod: number;
  homeName: string;
  awayName: string;
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeScore: number;
  awayScore: number;
  homePeriodScores: number[];
  awayPeriodScores: number[];
  homePeriodFouls: number[];
  awayPeriodFouls: number[];
  source: "manual" | "scoreboard" | "sheet";
}

export interface GameLine extends StatLine {
  player: PublicPlayer;
}

export interface PlayerLine extends StatLine {
  game: Game;
}

// ---------- row mapping ----------

function playerFromRow(r: any): Player {
  return {
    id: r.id,
    fullName: r.full_name,
    photoUrl: r.photo_url ?? null,
    jerseyNumber: r.jersey_number ?? null,
    email: r.email ?? null,
    parentConsent: !!r.parent_consent,
    createdAt: r.created_at,
  };
}

export function toPublicPlayer(p: Player): PublicPlayer {
  return { id: p.id, fullName: p.fullName, photoUrl: p.photoUrl, jerseyNumber: p.jerseyNumber };
}

function publicPlayerFromRow(r: any): PublicPlayer {
  return {
    id: r.id,
    fullName: r.full_name,
    photoUrl: r.photo_url ?? null,
    jerseyNumber: r.jersey_number ?? null,
  };
}

function gameFromRow(r: any): Game {
  return {
    id: r.id,
    competition: r.competition,
    gameDate: r.game_date,
    venue: r.venue ?? null,
    status: r.status,
    currentPeriod: Number(r.current_period) || 1,
    homeName: r.home_name,
    awayName: r.away_name,
    homeTeamId: r.home_team_id ?? null,
    awayTeamId: r.away_team_id ?? null,
    homeScore: r.home_score,
    awayScore: r.away_score,
    homePeriodScores: r.home_period_scores ?? [],
    awayPeriodScores: r.away_period_scores ?? [],
    homePeriodFouls: r.home_period_fouls ?? [],
    awayPeriodFouls: r.away_period_fouls ?? [],
    source: r.source,
  };
}

function lineFromRow(r: any): StatLine {
  return {
    playerId: r.player_id,
    side: r.side as Side,
    started: !!r.started,
    minutes: r.minutes ?? null,
    ftMade: r.ft_made,
    ftAtt: r.ft_att ?? null,
    fg2Made: r.fg2_made,
    fg2Att: r.fg2_att ?? null,
    fg3Made: r.fg3_made,
    fg3Att: r.fg3_att ?? null,
    oreb: r.oreb,
    dreb: r.dreb,
    ast: r.ast,
    stl: r.stl,
    blk: r.blk,
    tov: r.tov,
    pf: r.pf,
  };
}

export function lineToRow(gameId: string, l: StatLine) {
  return {
    game_id: gameId,
    player_id: l.playerId,
    side: l.side,
    started: l.started,
    minutes: l.minutes,
    ft_made: l.ftMade,
    ft_att: l.ftAtt,
    fg2_made: l.fg2Made,
    fg2_att: l.fg2Att,
    fg3_made: l.fg3Made,
    fg3_att: l.fg3Att,
    oreb: l.oreb,
    dreb: l.dreb,
    ast: l.ast,
    stl: l.stl,
    blk: l.blk,
    tov: l.tov,
    pf: l.pf,
  };
}

// Quoted list for a PostgREST "in" filter.
function inList(ids: string[]): string {
  return "(" + ids.map((i) => `"${i.replace(/"/g, "")}"`).join(",") + ")";
}

// ---------- players ----------

export async function listPlayers(): Promise<Player[]> {
  const { data, error } = await supabase.from("players").select("*").order("full_name");
  if (error) throw new Error(error.message);
  return (data || []).map(playerFromRow);
}

export async function getPlayer(id: string): Promise<Player | undefined> {
  const { data, error } = await supabase.from("players").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? playerFromRow(data) : undefined;
}

export async function createPlayer(input: PlayerInput): Promise<Player> {
  const row = {
    id: `p_${randomUUID()}`,
    full_name: input.fullName,
    photo_url: input.photoUrl,
    jersey_number: input.jerseyNumber,
    email: input.email,
    parent_consent: input.parentConsent,
  };
  const { data, error } = await supabase.from("players").insert(row).select("*").single();
  if (error) throw new Error(error.message);
  return playerFromRow(data);
}

export async function updatePlayer(id: string, patch: Partial<PlayerInput>): Promise<Player | undefined> {
  const row: Record<string, unknown> = {};
  if (patch.fullName !== undefined) row.full_name = patch.fullName;
  if (patch.photoUrl !== undefined) row.photo_url = patch.photoUrl;
  if (patch.jerseyNumber !== undefined) row.jersey_number = patch.jerseyNumber;
  if (patch.email !== undefined) row.email = patch.email;
  if (patch.parentConsent !== undefined) row.parent_consent = patch.parentConsent;
  if (Object.keys(row).length === 0) return getPlayer(id);

  const { data, error } = await supabase.from("players").update(row).eq("id", id).select("*").maybeSingle();
  if (error) throw new Error(error.message);
  return data ? playerFromRow(data) : undefined;
}

export async function deletePlayer(id: string): Promise<void> {
  const { error } = await supabase.from("players").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

// ---------- teams ----------

export async function listTeams(): Promise<Team[]> {
  const { data: teams, error } = await supabase.from("teams").select("*").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  const { data: members, error: mErr } = await supabase.from("team_members").select("team_id, player_id");
  if (mErr) throw new Error(mErr.message);

  const byTeam = new Map<string, string[]>();
  for (const m of members || []) {
    const arr = byTeam.get(m.team_id) || [];
    arr.push(m.player_id);
    byTeam.set(m.team_id, arr);
  }
  return (teams || []).map((t: any) => ({
    id: t.id,
    name: t.name,
    kind: t.kind as TeamKind,
    season: t.season ?? null,
    playerIds: byTeam.get(t.id) || [],
  }));
}

export async function getTeam(id: string): Promise<Team | undefined> {
  const { data, error } = await supabase.from("teams").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return undefined;
  const { data: members, error: mErr } = await supabase.from("team_members").select("player_id").eq("team_id", id);
  if (mErr) throw new Error(mErr.message);
  return {
    id: data.id,
    name: data.name,
    kind: data.kind as TeamKind,
    season: data.season ?? null,
    playerIds: (members || []).map((m: any) => m.player_id),
  };
}

export async function createTeam(input: { name: string; kind: TeamKind; season: string | null }): Promise<string> {
  const id = `t_${randomUUID()}`;
  const { error } = await supabase.from("teams").insert({ id, name: input.name, kind: input.kind, season: input.season });
  if (error) throw new Error(error.message);
  return id;
}

export async function updateTeam(
  id: string,
  patch: { name?: string; kind?: TeamKind; season?: string | null }
): Promise<void> {
  const row: Record<string, unknown> = {};
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.kind !== undefined) row.kind = patch.kind;
  if (patch.season !== undefined) row.season = patch.season;
  if (Object.keys(row).length === 0) return;
  const { error } = await supabase.from("teams").update(row).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteTeam(id: string): Promise<void> {
  const { error } = await supabase.from("teams").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

// Adds the new set first, then removes anyone no longer on the team,
// so a failure part-way never leaves a team empty.
export async function setTeamMembers(teamId: string, playerIds: string[]): Promise<void> {
  if (playerIds.length > 0) {
    const { error } = await supabase
      .from("team_members")
      .upsert(playerIds.map((player_id) => ({ team_id: teamId, player_id })), { onConflict: "team_id,player_id" });
    if (error) throw new Error(error.message);
  }
  let del = supabase.from("team_members").delete().eq("team_id", teamId);
  if (playerIds.length > 0) del = del.not("player_id", "in", inList(playerIds));
  const { error: dErr } = await del;
  if (dErr) throw new Error(dErr.message);
}

export async function getPlayersByIds(ids: string[]): Promise<PublicPlayer[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase.from("players").select("*").in("id", ids).order("full_name");
  if (error) throw new Error(error.message);
  return (data || []).map(publicPlayerFromRow);
}

// ---------- games ----------

export async function listGames(limit = 50): Promise<Game[]> {
  const { data, error } = await supabase
    .from("games")
    .select("*")
    .order("game_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data || []).map(gameFromRow);
}

export async function getGame(id: string): Promise<Game | undefined> {
  const { data, error } = await supabase.from("games").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? gameFromRow(data) : undefined;
}

export async function getGameLines(gameId: string): Promise<GameLine[]> {
  const { data, error } = await supabase
    .from("game_stats")
    .select("*, players(id, full_name, photo_url, jersey_number)")
    .eq("game_id", gameId);
  if (error) throw new Error(error.message);
  return (data || []).map((r: any) => ({ ...lineFromRow(r), player: publicPlayerFromRow(r.players) }));
}

export async function getPlayerLines(playerId: string): Promise<PlayerLine[]> {
  const { data, error } = await supabase.from("game_stats").select("*, games(*)").eq("player_id", playerId);
  if (error) throw new Error(error.message);
  return (data || []).map((r: any) => ({ ...lineFromRow(r), game: gameFromRow(r.games) }));
}

export async function getAllLines(): Promise<StatLine[]> {
  const { data, error } = await supabase.from("game_stats").select("*");
  if (error) throw new Error(error.message);
  return (data || []).map(lineFromRow);
}

export async function getLinesForPlayers(playerIds: string[]): Promise<StatLine[]> {
  if (playerIds.length === 0) return [];
  const { data, error } = await supabase.from("game_stats").select("*").in("player_id", playerIds);
  if (error) throw new Error(error.message);
  return (data || []).map(lineFromRow);
}

// Creates (id = null) or updates a game, then makes its stat lines match `input.lines`.
export async function saveGame(
  id: string | null,
  input: GameInput,
  source: Game["source"] = "manual"
): Promise<string> {
  const row = {
    competition: input.competition,
    game_date: input.gameDate,
    venue: input.venue,
    status: input.status,
    home_name: input.homeName,
    away_name: input.awayName,
    home_team_id: input.homeTeamId,
    away_team_id: input.awayTeamId,
    home_score: input.homeScore,
    away_score: input.awayScore,
    home_period_scores: input.homePeriodScores,
    away_period_scores: input.awayPeriodScores,
    home_period_fouls: input.homePeriodFouls,
    away_period_fouls: input.awayPeriodFouls,
  };

  let gameId = id;
  if (gameId === null) {
    gameId = `g_${randomUUID()}`;
    const { error } = await supabase.from("games").insert({ id: gameId, ...row, source });
    if (error) throw new Error(error.message);
  } else {
    const { data, error } = await supabase.from("games").update(row).eq("id", gameId).select("id").maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) throw new Error("Game not found.");
  }

  // Add or update the new lines first, then remove lines for players no longer listed.
  if (input.lines.length > 0) {
    const { error } = await supabase
      .from("game_stats")
      .upsert(input.lines.map((l) => lineToRow(gameId as string, l)), { onConflict: "game_id,player_id" });
    if (error) throw new Error(error.message);
  }
  let del = supabase.from("game_stats").delete().eq("game_id", gameId);
  if (input.lines.length > 0) del = del.not("player_id", "in", inList(input.lines.map((l) => l.playerId)));
  const { error: dErr } = await del;
  if (dErr) throw new Error(dErr.message);

  return gameId;
}

export async function deleteGame(id: string): Promise<void> {
  const { error } = await supabase.from("games").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
