import Link from "next/link";
import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PlayerAvatar from "@/components/stats/PlayerAvatar";
import { getLinesForPlayers, getPlayersByIds, getTeam } from "@/lib/stats-db";
import { StatLine, sumLines } from "@/lib/stats";

export const dynamic = "force-dynamic";

export default async function TeamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const team = await getTeam(id);
  if (!team) notFound();

  const players = await getPlayersByIds(team.playerIds);
  const lines = await getLinesForPlayers(team.playerIds);
  const byPlayer = new Map<string, StatLine[]>();
  for (const l of lines) byPlayer.set(l.playerId, [...(byPlayer.get(l.playerId) || []), l]);

  const rows = players
    .map((p) => ({ player: p, t: sumLines(byPlayer.get(p.id) || []) }))
    .sort((a, b) => b.t.pts - a.t.pts || a.player.fullName.localeCompare(b.player.fullName));

  const heads = ["GP", "GS", "PTS", "OREB", "DREB", "REB", "AST", "STL", "BLK", "TO", "PF"];

  return (
    <main>
      <Navbar />
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-16">
        <a href="/stats" className="text-sm text-white/50 hover:text-mainstream-orange">
          ← All stats
        </a>
        <p className="mt-6 font-mono text-xs uppercase tracking-widest text-mainstream-orange">
          {team.kind === "club" ? "Club team" : team.kind === "championship" ? "Championship team" : "Team"}
          {team.season ? ` · ${team.season}` : ""}
        </p>
        <h1 className="mt-2 font-display text-4xl text-white sm:text-5xl">{team.name}</h1>

        {rows.length === 0 ? (
          <p className="mt-8 text-sm text-white/50">No players on this team yet.</p>
        ) : (
          <div className="mt-8 overflow-x-auto rounded-md border border-court-line bg-court-panel">
            <table className="w-full min-w-[720px] border-separate border-spacing-0 text-sm text-white">
              <thead>
                <tr className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
                  <th className="sticky left-0 z-10 min-w-[12rem] border-r border-court-line bg-court-panel px-3 py-2 text-left">
                    Player
                  </th>
                  {heads.map((h) => (
                    <th key={h} className="px-2 py-2 text-center">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(({ player, t }) => (
                  <tr key={player.id}>
                    <td className="sticky left-0 z-10 border-r border-t border-court-line bg-court-panel px-3 py-2">
                      <Link href={`/stats/players/${player.id}`} className="flex items-center gap-3 hover:text-mainstream-orange">
                        <PlayerAvatar name={player.fullName} photoUrl={player.photoUrl} size={32} />
                        <span className="truncate font-semibold">
                          {player.jerseyNumber !== null && (
                            <span className="mr-2 font-normal text-white/50">{player.jerseyNumber}</span>
                          )}
                          {player.fullName}
                        </span>
                      </Link>
                    </td>
                    {[t.games, t.starts, t.pts, t.oreb, t.dreb, t.reb, t.ast, t.stl, t.blk, t.tov, t.pf].map((v, i) => (
                      <td key={i} className="border-t border-court-line px-2 py-2 text-center">
                        {v}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-white/40">Totals across all recorded games.</p>
      </div>
      <Footer />
    </main>
  );
}
