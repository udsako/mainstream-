// Pure stat logic: types, validation and totals. No database or framework code here.

export type Side = "home" | "away";
export type GameStatus = "scheduled" | "live" | "final";
export type TeamKind = "club" | "championship" | "external";

export interface StatLine {
  playerId: string;
  side: Side;
  started: boolean;
  minutes: number | null;
  ftMade: number;
  ftAtt: number | null;
  fg2Made: number;
  fg2Att: number | null;
  fg3Made: number;
  fg3Att: number | null;
  oreb: number;
  dreb: number;
  ast: number;
  stl: number;
  blk: number;
  tov: number;
  pf: number;
}

export interface GameInput {
  competition: string;
  gameDate: string;
  venue: string | null;
  status: GameStatus;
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
  lines: StatLine[];
}

export interface PlayerInput {
  fullName: string;
  photoUrl: string | null;
  jerseyNumber: number | null;
  email: string | null;
  parentConsent: boolean;
}

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

// ---------- derived numbers (never typed in by hand) ----------

export const points = (l: Pick<StatLine, "ftMade" | "fg2Made" | "fg3Made">) =>
  l.ftMade + 2 * l.fg2Made + 3 * l.fg3Made;

export const rebounds = (l: Pick<StatLine, "oreb" | "dreb">) => l.oreb + l.dreb;

export function pct(made: number, att: number): string {
  if (att <= 0) return "–";
  return `${Math.round((made / att) * 100)}%`;
}

export interface Shooting {
  made: number;
  att: number;
}

export interface Totals {
  games: number;
  starts: number;
  minutes: number | null;
  pts: number;
  reb: number;
  oreb: number;
  dreb: number;
  ast: number;
  stl: number;
  blk: number;
  tov: number;
  pf: number;
  // Shooting splits only count games where attempts were recorded.
  ft: Shooting;
  fg2: Shooting;
  fg3: Shooting;
}

export function sumLines(lines: StatLine[]): Totals {
  const t: Totals = {
    games: lines.length,
    starts: 0,
    minutes: null,
    pts: 0,
    reb: 0,
    oreb: 0,
    dreb: 0,
    ast: 0,
    stl: 0,
    blk: 0,
    tov: 0,
    pf: 0,
    ft: { made: 0, att: 0 },
    fg2: { made: 0, att: 0 },
    fg3: { made: 0, att: 0 },
  };
  for (const l of lines) {
    if (l.started) t.starts += 1;
    if (l.minutes !== null) t.minutes = (t.minutes ?? 0) + l.minutes;
    t.pts += points(l);
    t.reb += rebounds(l);
    t.oreb += l.oreb;
    t.dreb += l.dreb;
    t.ast += l.ast;
    t.stl += l.stl;
    t.blk += l.blk;
    t.tov += l.tov;
    t.pf += l.pf;
    if (l.ftAtt !== null) {
      t.ft.made += l.ftMade;
      t.ft.att += l.ftAtt;
    }
    if (l.fg2Att !== null) {
      t.fg2.made += l.fg2Made;
      t.fg2.att += l.fg2Att;
    }
    if (l.fg3Att !== null) {
      t.fg3.made += l.fg3Made;
      t.fg3.att += l.fg3Att;
    }
  }
  return t;
}

// ---------- validation ----------

const fail = <T>(error: string): Parsed<T> => ({ ok: false, error });

function readCount(v: unknown, label: string): Parsed<number> {
  if (v === undefined || v === null || v === "") return { ok: true, value: 0 };
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 999) {
    return fail(`${label} must be a whole number from 0 to 999.`);
  }
  return { ok: true, value: n };
}

function readOptionalCount(v: unknown, label: string): Parsed<number | null> {
  if (v === undefined || v === null || v === "") return { ok: true, value: null };
  return readCount(v, label);
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function parseStatLine(raw: unknown): Parsed<StatLine> {
  if (!isObject(raw)) return fail("Each stat line must be an object.");
  if (typeof raw.playerId !== "string" || !raw.playerId) return fail("Every stat line needs a player.");
  if (raw.side !== "home" && raw.side !== "away") return fail("Every stat line needs a side (home or away).");

  const fields = {
    minutes: readOptionalCount(raw.minutes, "Minutes"),
    ftMade: readCount(raw.ftMade, "Free throws made"),
    ftAtt: readOptionalCount(raw.ftAtt, "Free throw attempts"),
    fg2Made: readCount(raw.fg2Made, "2-pointers made"),
    fg2Att: readOptionalCount(raw.fg2Att, "2-point attempts"),
    fg3Made: readCount(raw.fg3Made, "3-pointers made"),
    fg3Att: readOptionalCount(raw.fg3Att, "3-point attempts"),
    oreb: readCount(raw.oreb, "Offensive rebounds"),
    dreb: readCount(raw.dreb, "Defensive rebounds"),
    ast: readCount(raw.ast, "Assists"),
    stl: readCount(raw.stl, "Steals"),
    blk: readCount(raw.blk, "Blocks"),
    tov: readCount(raw.tov, "Turnovers"),
    pf: readCount(raw.pf, "Personal fouls"),
  };
  for (const f of Object.values(fields)) {
    if (!f.ok) return f;
  }
  const v = Object.fromEntries(
    Object.entries(fields).map(([k, f]) => [k, (f as { ok: true; value: number | null }).value])
  ) as Record<keyof typeof fields, number | null>;

  if (v.ftAtt !== null && v.ftAtt < (v.ftMade as number)) return fail("Free throw attempts can't be fewer than makes.");
  if (v.fg2Att !== null && v.fg2Att < (v.fg2Made as number)) return fail("2-point attempts can't be fewer than makes.");
  if (v.fg3Att !== null && v.fg3Att < (v.fg3Made as number)) return fail("3-point attempts can't be fewer than makes.");

  return {
    ok: true,
    value: {
      playerId: raw.playerId,
      side: raw.side,
      started: raw.started === true,
      minutes: v.minutes,
      ftMade: v.ftMade as number,
      ftAtt: v.ftAtt,
      fg2Made: v.fg2Made as number,
      fg2Att: v.fg2Att,
      fg3Made: v.fg3Made as number,
      fg3Att: v.fg3Att,
      oreb: v.oreb as number,
      dreb: v.dreb as number,
      ast: v.ast as number,
      stl: v.stl as number,
      blk: v.blk as number,
      tov: v.tov as number,
      pf: v.pf as number,
    },
  };
}

function readPeriods(v: unknown, label: string): Parsed<number[]> {
  if (v === undefined || v === null) return { ok: true, value: [] };
  if (!Array.isArray(v) || v.length > 8) return fail(`${label} must be a list of up to 8 numbers.`);
  const out: number[] = [];
  for (const item of v) {
    const n = readCount(item, label);
    if (!n.ok) return n;
    out.push(n.value);
  }
  return { ok: true, value: out };
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parseGameInput(raw: unknown): Parsed<GameInput> {
  if (!isObject(raw)) return fail("Invalid request.");

  const competition = typeof raw.competition === "string" ? raw.competition.trim() : "";
  if (!competition) return fail("Enter the competition (for example Friendly or Championship).");
  if (competition.length > 120) return fail("Competition name is too long.");

  const gameDate = typeof raw.gameDate === "string" ? raw.gameDate : "";
  if (!DATE_RE.test(gameDate) || Number.isNaN(Date.parse(gameDate))) return fail("Enter a valid game date.");

  const status = raw.status === "scheduled" || raw.status === "live" || raw.status === "final" ? raw.status : null;
  if (!status) return fail("Status must be scheduled, live or final.");

  const homeName = typeof raw.homeName === "string" ? raw.homeName.trim() : "";
  const awayName = typeof raw.awayName === "string" ? raw.awayName.trim() : "";
  if (!homeName || !awayName) return fail("Enter both team names.");

  const venue = typeof raw.venue === "string" && raw.venue.trim() ? raw.venue.trim().slice(0, 160) : null;
  const homeTeamId = typeof raw.homeTeamId === "string" && raw.homeTeamId ? raw.homeTeamId : null;
  const awayTeamId = typeof raw.awayTeamId === "string" && raw.awayTeamId ? raw.awayTeamId : null;

  const homeScore = readCount(raw.homeScore, "Home score");
  if (!homeScore.ok) return homeScore;
  const awayScore = readCount(raw.awayScore, "Away score");
  if (!awayScore.ok) return awayScore;

  const hps = readPeriods(raw.homePeriodScores, "Home quarter scores");
  if (!hps.ok) return hps;
  const aps = readPeriods(raw.awayPeriodScores, "Away quarter scores");
  if (!aps.ok) return aps;
  const hpf = readPeriods(raw.homePeriodFouls, "Home team fouls");
  if (!hpf.ok) return hpf;
  const apf = readPeriods(raw.awayPeriodFouls, "Away team fouls");
  if (!apf.ok) return apf;

  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
  if (hps.value.length > 0 && sum(hps.value) !== homeScore.value) {
    return fail(`${homeName}'s quarter scores add up to ${sum(hps.value)}, but the final score is ${homeScore.value}.`);
  }
  if (aps.value.length > 0 && sum(aps.value) !== awayScore.value) {
    return fail(`${awayName}'s quarter scores add up to ${sum(aps.value)}, but the final score is ${awayScore.value}.`);
  }

  const rawLines = raw.lines === undefined ? [] : raw.lines;
  if (!Array.isArray(rawLines) || rawLines.length > 60) return fail("Stat lines must be a list of up to 60 players.");
  const lines: StatLine[] = [];
  const seen = new Set<string>();
  for (const item of rawLines) {
    const parsed = parseStatLine(item);
    if (!parsed.ok) return parsed;
    if (seen.has(parsed.value.playerId)) return fail("A player is listed twice in this game.");
    seen.add(parsed.value.playerId);
    lines.push(parsed.value);
  }

  return {
    ok: true,
    value: {
      competition,
      gameDate,
      venue,
      status,
      homeName,
      awayName,
      homeTeamId,
      awayTeamId,
      homeScore: homeScore.value,
      awayScore: awayScore.value,
      homePeriodScores: hps.value,
      awayPeriodScores: aps.value,
      homePeriodFouls: hpf.value,
      awayPeriodFouls: apf.value,
      lines,
    },
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// partial = true is used for edits: only the fields that were sent are checked and returned.
export function parsePlayerInput(raw: unknown, partial: boolean): Parsed<Partial<PlayerInput>> {
  if (!isObject(raw)) return fail("Invalid request.");
  const out: Partial<PlayerInput> = {};

  if (raw.fullName !== undefined || !partial) {
    const name = typeof raw.fullName === "string" ? raw.fullName.trim() : "";
    if (!name) return fail("Enter the player's full name.");
    if (name.length > 80) return fail("That name is too long.");
    out.fullName = name;
  }
  if (raw.photoUrl !== undefined) {
    if (raw.photoUrl === null || raw.photoUrl === "") out.photoUrl = null;
    else if (typeof raw.photoUrl === "string" && /^https?:\/\//i.test(raw.photoUrl.trim()) && raw.photoUrl.length <= 500) {
      out.photoUrl = raw.photoUrl.trim();
    } else return fail("The photo link must start with http:// or https://.");
  }
  if (raw.jerseyNumber !== undefined) {
    if (raw.jerseyNumber === null || raw.jerseyNumber === "") out.jerseyNumber = null;
    else {
      const n = Number(raw.jerseyNumber);
      if (!Number.isInteger(n) || n < 0 || n > 99) return fail("Jersey number must be a whole number from 0 to 99.");
      out.jerseyNumber = n;
    }
  }
  if (raw.email !== undefined) {
    if (raw.email === null || raw.email === "") out.email = null;
    else if (typeof raw.email === "string" && EMAIL_RE.test(raw.email.trim()) && raw.email.length <= 200) {
      out.email = raw.email.trim().toLowerCase();
    } else return fail("Enter a valid email address.");
  }
  if (raw.parentConsent !== undefined) out.parentConsent = raw.parentConsent === true;

  return { ok: true, value: out };
}

// ---------- display helpers ----------

export function formatGameDate(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function resultFor(
  side: Side,
  g: { homeScore: number; awayScore: number; homeName: string; awayName: string; status: GameStatus }
) {
  const us = side === "home" ? g.homeScore : g.awayScore;
  const them = side === "home" ? g.awayScore : g.homeScore;
  const opponent = side === "home" ? g.awayName : g.homeName;
  const outcome = g.status !== "final" ? null : us > them ? "W" : us < them ? "L" : "T";
  return { us, them, opponent, outcome };
}

export function periodLabel(period: number): string {
  if (period <= 0) return "Not started";
  if (period <= 4) return `Q${period}`;
  return `OT${period - 4}`;
}

// ---------- live event scoring ----------

export const BONUS_AT = 5;

export const MAX_PERIODS = 8;

export const TEAM_EVENT_TYPES = [
  "team_pts_1",
  "team_pts_2",
  "team_pts_3",
  "team_foul",
] as const;

export type PlayerEventType =
  | "ft_made"
  | "fg2_made"
  | "fg3_made"
  | "pf"
  | "ft_miss"
  | "fg2_miss"
  | "fg3_miss"
  | "tov"
  | "oreb"
  | "dreb"
  | "ast"
  | "stl"
  | "blk";

export type EventType =
  | PlayerEventType
  | "team_pts_1"
  | "team_pts_2"
  | "team_pts_3"
  | "team_foul";

export interface LiveEvent {
  id: string;
  side: Side;
  playerId: string | null;
  type: EventType;
  period: number;
  undone?: boolean;
}

const VALID_EVENT_TYPES: EventType[] = [
  "ft_made",
  "fg2_made",
  "fg3_made",
  "pf",
  "ft_miss",
  "fg2_miss",
  "fg3_miss",
  "tov",
  "oreb",
  "dreb",
  "ast",
  "stl",
  "blk",
  "team_pts_1",
  "team_pts_2",
  "team_pts_3",
  "team_foul",
];

export function parseEventInput(
  raw: unknown
): Parsed<Omit<LiveEvent, "undone">> {
  if (!isObject(raw)) {
    return fail("Invalid event.");
  }

  if (
    typeof raw.id !== "string" ||
    raw.id.trim().length === 0 ||
    raw.id.length > 120
  ) {
    return fail("Every event needs a valid ID.");
  }

  if (raw.side !== "home" && raw.side !== "away") {
    return fail("Every event needs a valid side.");
  }

  if (
    typeof raw.type !== "string" ||
    !VALID_EVENT_TYPES.includes(raw.type as EventType)
  ) {
    return fail("Invalid event type.");
  }

  const playerId =
    raw.playerId === null || raw.playerId === undefined
      ? null
      : typeof raw.playerId === "string" && raw.playerId.trim()
        ? raw.playerId.trim()
        : undefined;

  if (playerId === undefined) {
    return fail("Invalid player ID.");
  }

  const period = Number(raw.period);

  if (
  !Number.isInteger(period) ||
  period < 1 ||
  period > MAX_PERIODS
) {
  return fail(`Period must be a whole number from 1 to ${MAX_PERIODS}.`);
}

  return {
    ok: true,
    value: {
      id: raw.id.trim(),
      side: raw.side,
      playerId,
      type: raw.type as EventType,
      period,
    },
  };
}

export const EVENT_LABELS: Record<EventType, string> = {
  ft_made: "Free throw made",
  fg2_made: "2-pointer made",
  fg3_made: "3-pointer made",
  pf: "Personal foul",
  ft_miss: "Free throw missed",
  fg2_miss: "2-pointer missed",
  fg3_miss: "3-pointer missed",
  tov: "Turnover",
  oreb: "Offensive rebound",
  dreb: "Defensive rebound",
  ast: "Assist",
  stl: "Steal",
  blk: "Block",
  team_pts_1: "+1 point",
  team_pts_2: "+2 points",
  team_pts_3: "+3 points",
  team_foul: "Team foul",
};

export function mergeEvents(
  serverEvents: LiveEvent[],
  localEvents: LiveEvent[],
  pending: Set<string>,
  undo: Set<string>
): LiveEvent[] {
  const merged = new Map<string, LiveEvent>();

  for (const event of serverEvents) {
    merged.set(event.id, event);
  }

  for (const event of localEvents) {
    if (pending.has(event.id) || !merged.has(event.id)) {
      merged.set(event.id, event);
    }
  }

  for (const id of undo) {
    const event = merged.get(id);
    if (event) {
      merged.set(id, { ...event, undone: true });
    }
  }

  return Array.from(merged.values());
}


export function buildFromEvents(
  roster: { playerId: string; side: Side; started: boolean }[],
  events: LiveEvent[],
  currentPeriod: number
) {
  const lines: StatLine[] = roster.map((player) => ({
    playerId: player.playerId,
    side: player.side,
    started: player.started,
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
  }));

  const lineMap = new Map(lines.map((line) => [line.playerId, line]));

  const homePeriodScores = Array(8).fill(0);
  const awayPeriodScores = Array(8).fill(0);
  const homePeriodFouls = Array(8).fill(0);
  const awayPeriodFouls = Array(8).fill(0);

  let homeScore = 0;
  let awayScore = 0;

  for (const event of events) {
    if (event.undone) continue;

    const periodIndex = Math.max(0, Math.min(7, event.period - 1));

    const periodFouls =
      event.side === "home" ? homePeriodFouls : awayPeriodFouls;

    const periodScores =
      event.side === "home" ? homePeriodScores : awayPeriodScores;

    if (event.type === "team_foul") {
      periodFouls[periodIndex]++;
      continue;
    }

    const line = event.playerId
      ? lineMap.get(event.playerId)
      : undefined;

    switch (event.type) {
      case "team_pts_1":
        periodScores[periodIndex] += 1;
        if (event.side === "home") homeScore += 1;
        else awayScore += 1;
        break;

      case "team_pts_2":
        periodScores[periodIndex] += 2;
        if (event.side === "home") homeScore += 2;
        else awayScore += 2;
        break;

      case "team_pts_3":
        periodScores[periodIndex] += 3;
        if (event.side === "home") homeScore += 3;
        else awayScore += 3;
        break;

      default:
        if (!line) break;

        switch (event.type) {
          case "ft_made":
            line.ftMade++;
            line.ftAtt = (line.ftAtt ?? 0) + 1;
            periodScores[periodIndex] += 1;
            if (event.side === "home") homeScore += 1;
            else awayScore += 1;
            break;

          case "ft_miss":
            line.ftAtt = (line.ftAtt ?? 0) + 1;
            break;

          case "fg2_made":
            line.fg2Made++;
            line.fg2Att = (line.fg2Att ?? 0) + 1;
            periodScores[periodIndex] += 2;
            if (event.side === "home") homeScore += 2;
            else awayScore += 2;
            break;

          case "fg2_miss":
            line.fg2Att = (line.fg2Att ?? 0) + 1;
            break;

          case "fg3_made":
            line.fg3Made++;
            line.fg3Att = (line.fg3Att ?? 0) + 1;
            periodScores[periodIndex] += 3;
            if (event.side === "home") homeScore += 3;
            else awayScore += 3;
            break;

          case "fg3_miss":
            line.fg3Att = (line.fg3Att ?? 0) + 1;
            break;

          case "pf":
            line.pf++;
            periodFouls[periodIndex]++;
            break;

          case "oreb":
            line.oreb++;
            break;

          case "dreb":
            line.dreb++;
            break;

          case "ast":
            line.ast++;
            break;

          case "stl":
            line.stl++;
            break;

          case "blk":
            line.blk++;
            break;

          case "tov":
            line.tov++;
            break;
        }
    }
  }

  return {
    lines,
    homeScore,
    awayScore,
    homePeriodScores,
    awayPeriodScores,
    homePeriodFouls,
    awayPeriodFouls,
    currentPeriod,
  };
}
