export const inputCls =
  "rounded-sm border border-court-line bg-court-black px-3 py-2 text-sm text-white outline-none focus-visible:border-mainstream-orange";
export const labelCls = "mb-1 block text-xs uppercase tracking-widest text-white/50";
export const btnPrimary =
  "rounded-sm bg-mainstream-orange px-5 py-2.5 text-xs font-semibold uppercase tracking-widest text-court-black transition hover:bg-mainstream-hot disabled:opacity-50";
export const btnGhost =
  "rounded-sm border border-court-line px-4 py-2 text-xs uppercase tracking-widest text-white/60 hover:border-mainstream-orange hover:text-mainstream-orange";
export const btnDanger =
  "rounded-sm border border-red-400/40 px-4 py-2 text-xs uppercase tracking-widest text-red-400 hover:bg-red-400/10";

export interface AdminPlayer {
  id: string;
  fullName: string;
  photoUrl: string | null;
  jerseyNumber: number | null;
  email: string | null;
  parentConsent: boolean;
}

export interface AdminTeam {
  id: string;
  name: string;
  kind: "club" | "championship" | "external";
  season: string | null;
  playerIds: string[];
}

export async function readError(res: Response, fallback: string): Promise<string> {
  const data = await res.json().catch(() => null);
  return (data && typeof data.error === "string" && data.error) || fallback;
}
