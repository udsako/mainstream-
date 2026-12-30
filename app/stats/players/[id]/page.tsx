import Link from "next/link";
import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PlayerAvatar from "@/components/stats/PlayerAvatar";
import { getPlayer, getPlayerLines } from "@/lib/stats-db";
import { formatGameDate, pct, points, rebounds, resultFor, sumLines } from "@/lib/stats";

export const dynamic = "force-dynamic";

function Split({ label, made, att }: { label: string; made: number; att: number }) {
  return (
    <div className="flex-1 px-2 text-center">
      <p className="text-[11px] font-semibold uppercase tracking-widest text-white/50">{label}</p>
      <p className="text-base font-bold leading-6 text-white">{att > 0 ? `${made}/${att}` : "–"}</p>
      <p className="text-[11px] text-white/50">{att > 0 ? pct(made, att) : ""}</p>
    </div>
  );
}

export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const player = await getPlayer(id);
  if (!player) notFound();

  const lines = await getPlayerLines(id);
  const t = sumLines(lines);
  const log = [...lines].sort((a, b) => b.game.gameDate.localeCompare(a.game.gameDate));
  const missingAttempts = lines.some((l) => l.ftAtt === null || l.fg2Att === null || l.fg3Att === null);

  const small: [string, string | number][] = [
    ["Games", t.games],
    ["Starts", t.starts],
    ["Minutes", t.minutes ?? "–"],
    ["Steals", t.stl],
    ["Blocks", t.blk],
    ["Turnovers", t.tov],
    ["Pers. fouls", t.pf],
    ["Off reb", t.oreb],
    ["Def reb", t.dreb],
  ];

  return (
    <main>
      <Navbar />
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-16">
        <a href="/stats" className="text-sm text-white/50 hover:text-mainstream-orange">
          ← All stats
        </a>

        <div className="mt-6 flex flex-col items-center text-center">
          <div className="relative">
            <PlayerAvatar name={player.fullName} photoUrl={player.photoUrl} size={96} />
            {player.jerseyNumber !== null && (
              <span className="absolute -bottom-1 -right-2 flex h-9 w-9 items-center justify-center rounded-full bg-mainstream-orange font-display text-xl text-court-black">
                {player.jerseyNumber}
              </span>
            )}
          </div>
          <h1 className="mt-4 font-display text-4xl text-white sm:text-5xl">{player.fullName}</h1>
          <p className="mt-1 font-mono text-xs uppercase tracking-widest text-white/50">Mainstream Basketball · Career stats</p>
        </div>

        {lines.length === 0 ? (
          <p className="mt-10 text-center text-sm text-white/50">No games recorded yet.</p>
        ) : (
          <>
            <div className="mt-8 grid grid-cols-3 gap-2">
              {(
                [
                  ["Points", t.pts, true],
                  ["Rebounds", t.reb, false],
                  ["Assists", t.ast, false],
                ] as const
              ).map(([label, value, hot]) => (
                <div key={label} className="rounded-md border border-court-line bg-court-panel px-2 py-3 text-center">
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-white/50">{label}</p>
                  <p className={`font-display text-5xl leading-[3rem] ${hot ? "text-mainstream-orange" : "text-white"}`}>{value}</p>
                  <p className="text-[11px] text-white/50">total</p>
                </div>
              ))}
            </div>

            <div className="mt-2 grid grid-cols-3 gap-2">
              {small.map(([label, value]) => (
                <div key={label} className="rounded-md border border-court-line bg-court-panel px-2 py-2 text-center">
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-white/50">{label}</p>
                  <p className="font-display text-3xl leading-8 text-white">{value}</p>
                </div>
              ))}
            </div>

            <div className="mt-2 flex divide-x divide-court-line rounded-md border border-court-line bg-court-panel py-2">
              <Split label="Free throws" made={t.ft.made} att={t.ft.att} />
              <Split label="2-pointers" made={t.fg2.made} att={t.fg2.att} />
              <Split label="3-pointers" made={t.fg3.made} att={t.fg3.att} />
            </div>
            {missingAttempts && (
              <p className="mt-2 text-xs text-white/40">Shooting splits only count games where attempts were recorded.</p>
            )}

            <h2 className="mt-10 font-display text-2xl text-white">Game log</h2>
            <div className="mt-3 overflow-x-auto rounded-md border border-court-line bg-court-panel">
              <table className="w-full min-w-[560px] text-sm text-white">
                <thead>
                  <tr className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
                    <th className="px-2 py-2 text-left">Date</th>
                    <th className="px-2 py-2 text-left">Opponent</th>
                    <th className="px-2 py-2 text-left">Result</th>
                    {["PTS", "REB", "AST", "STL", "BLK", "PF"].map((h) => (
                      <th key={h} className="px-2 py-2 text-center">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {log.map((l) => {
                    const r = resultFor(l.side, l.game);
                    return (
                      <tr key={l.game.id} className="border-t border-court-line">
                        <td className="px-2 py-2 text-white/70">
                          <Link href={`/stats/games/${l.game.id}`} className="hover:text-mainstream-orange">
                            {formatGameDate(l.game.gameDate)}
                          </Link>
                        </td>
                        <td className="px-2 py-2">{r.opponent}</td>
                        <td className="px-2 py-2 text-white/70">
                          {r.outcome ? `${r.outcome} ${r.us}–${r.them}` : "–"}
                        </td>
                        <td className="px-2 py-2 text-center font-semibold">{points(l)}</td>
                        <td className="px-2 py-2 text-center">{rebounds(l)}</td>
                        <td className="px-2 py-2 text-center">{l.ast}</td>
                        <td className="px-2 py-2 text-center">{l.stl}</td>
                        <td className="px-2 py-2 text-center">{l.blk}</td>
                        <td className="px-2 py-2 text-center">{l.pf}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
      <Footer />
    </main>
  );
}
