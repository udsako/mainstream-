import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import BoxScore, { BoxSide } from "@/components/stats/BoxScore";
import { getGame, getGameLines } from "@/lib/stats-db";
import { formatGameDate, points, rebounds } from "@/lib/stats";

export const dynamic = "force-dynamic";

const BONUS_AT = 4; // team fouls in a quarter at which the team is in the bonus

function PeriodTable({
  title,
  homeName,
  awayName,
  home,
  away,
  bonusFrom,
}: {
  title: string;
  homeName: string;
  awayName: string;
  home: number[];
  away: number[];
  bonusFrom?: number;
}) {
  const n = Math.max(home.length, away.length);
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
  const row = (name: string, values: number[]) => (
    <tr>
      <td className="border-t border-court-line px-2 py-1.5 text-left font-semibold">{name}</td>
      {Array.from({ length: n }, (_, i) => {
        const v = values[i];
        const hot = bonusFrom !== undefined && v !== undefined && v >= bonusFrom;
        return (
          <td
            key={i}
            className={`border-t border-court-line px-2 py-1.5 text-center ${hot ? "font-bold text-mainstream-orange" : ""}`}
          >
            {v ?? "–"}
          </td>
        );
      })}
      <td className="border-t border-court-line px-2 py-1.5 text-center font-bold">{sum(values)}</td>
    </tr>
  );

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm text-white">
        <thead>
          <tr className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
            <th className="px-2 py-1.5 text-left">{title}</th>
            {Array.from({ length: n }, (_, i) => (
              <th key={i} className="px-2 py-1.5 text-center">
                {i + 1}
              </th>
            ))}
            <th className="px-2 py-1.5 text-center">T</th>
          </tr>
        </thead>
        <tbody>
          {row(homeName, home)}
          {row(awayName, away)}
        </tbody>
      </table>
    </div>
  );
}

export default async function GamePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const game = await getGame(id);
  if (!game) notFound();
  const lines = await getGameLines(id);

  const sides: BoxSide[] = (["home", "away"] as const)
    .map((side) => ({
      key: side,
      name: side === "home" ? game.homeName : game.awayName,
      rows: lines
        .filter((l) => l.side === side)
        .map((l) => ({
          playerId: l.playerId,
          jersey: l.player.jerseyNumber,
          name: l.player.fullName,
          started: l.started,
          pts: points(l),
          oreb: l.oreb,
          dreb: l.dreb,
          reb: rebounds(l),
          ast: l.ast,
          stl: l.stl,
          blk: l.blk,
          tov: l.tov,
          pf: l.pf,
          min: l.minutes,
        }))
        .sort((a, b) => Number(b.started) - Number(a.started) || b.pts - a.pts),
    }))
    .filter((s) => s.rows.length > 0);

  const hasScoring = game.homePeriodScores.length > 0 || game.awayPeriodScores.length > 0;
  const hasFouls = game.homePeriodFouls.length > 0 || game.awayPeriodFouls.length > 0;
  const statusLabel = game.status === "final" ? "Final" : game.status === "live" ? "Live" : "Upcoming";

  return (
    <main>
      <Navbar />
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-16">
        <a href="/stats" className="text-sm text-white/50 hover:text-mainstream-orange">
          ← All stats
        </a>

        <p className="mt-6 font-mono text-xs uppercase tracking-widest text-mainstream-orange">
          {game.competition} · {formatGameDate(game.gameDate)}
          {game.venue ? ` · ${game.venue}` : ""}
        </p>

        <div className="mt-4 rounded-md border border-court-line bg-court-panel p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold uppercase tracking-widest text-white/50">{game.homeName}</p>
              <p className="font-display text-6xl leading-none text-white sm:text-7xl">{game.homeScore}</p>
            </div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/50">{statusLabel}</p>
            <div className="min-w-0 flex-1 text-right">
              <p className="truncate text-xs font-semibold uppercase tracking-widest text-white/50">{game.awayName}</p>
              <p className="font-display text-6xl leading-none text-white sm:text-7xl">{game.awayScore}</p>
            </div>
          </div>

          {(hasScoring || hasFouls) && (
            <div className="mt-5 space-y-4">
              {hasScoring && (
                <PeriodTable
                  title="Score"
                  homeName={game.homeName}
                  awayName={game.awayName}
                  home={game.homePeriodScores}
                  away={game.awayPeriodScores}
                />
              )}
              {hasFouls && (
                <PeriodTable
                  title="Team fouls"
                  homeName={game.homeName}
                  awayName={game.awayName}
                  home={game.homePeriodFouls}
                  away={game.awayPeriodFouls}
                  bonusFrom={BONUS_AT}
                />
              )}
              {hasFouls && (
                <p className="text-xs text-white/40">Orange team fouls = team in the bonus ({BONUS_AT} or more in a quarter).</p>
              )}
            </div>
          )}
        </div>

        <h2 className="mt-10 font-display text-2xl text-white">Box score</h2>
        <div className="mt-3">
          <BoxScore sides={sides} />
        </div>
      </div>
      <Footer />
    </main>
  );
}
