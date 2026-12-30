
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PlayerAvatar from "@/components/stats/PlayerAvatar";
import {
  getAllLines,
  listGames,
  listPlayers,
  listTeams,
  toPublicPlayer,
} from "@/lib/stats-db";
import {
  StatLine,
  Totals,
  formatGameDate,
  sumLines,
} from "@/lib/stats";

export const dynamic = "force-dynamic";

export default async function StatsHome() {
  const [games, allPlayers, teams, lines] = await Promise.all([
    listGames(30),
    listPlayers(),
    listTeams(),
    getAllLines(),
  ]);

  const players = allPlayers.map(toPublicPlayer);

  const byPlayer = new Map<string, StatLine[]>();
  for (const l of lines) {
    byPlayer.set(l.playerId, [
      ...(byPlayer.get(l.playerId) || []),
      l,
    ]);
  }

  const totals = players
    .map((p) => ({
      player: p,
      t: sumLines(byPlayer.get(p.id) || []),
    }))
    .filter((x) => x.t.games > 0);

  const leaders: { title: string; pick: (t: Totals) => number }[] = [
    { title: "Points", pick: (t) => t.pts },
    { title: "Rebounds", pick: (t) => t.reb },
    { title: "Assists", pick: (t) => t.ast },
  ];

  return (
    <main>
      <Navbar />

      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-16">
        <h1 className="font-display text-4xl font-bold text-white sm:text-6xl">
          STATS
        </h1>

        <h2 className="mt-12 font-display text-2xl text-white">
          Games
        </h2>

        <div className="mt-5 space-y-4">
          {games.length === 0 && (
            <p className="text-sm text-white/50">
              No games recorded yet.
            </p>
          )}

          {games.map((g) => (
            <Link
              key={g.id}
              href={`/stats/games/${g.id}`}
              className="flex items-center justify-between gap-4 rounded-md border border-court-line bg-court-panel px-5 py-6 transition hover:border-mainstream-orange sm:px-6 sm:py-7"
            >
              <div className="min-w-0 space-y-3">
                <p className="truncate font-display text-lg text-white sm:text-xl">
                  {g.homeName}{" "}
                  <span className="text-mainstream-orange">
                    {g.homeScore}
                  </span>
                  <span className="mx-2 text-white/30">–</span>
                  <span className="text-mainstream-orange">
                    {g.awayScore}
                  </span>{" "}
                  {g.awayName}
                </p>

                <p className="font-mono text-xs text-white/40">
                  {formatGameDate(g.gameDate)} · {g.competition}
                </p>
              </div>

              <span className="shrink-0 font-mono text-[10px] uppercase tracking-widest text-white/40">
                {g.status === "final"
                  ? "Final"
                  : g.status === "live"
                    ? "Live"
                    : "Upcoming"}
              </span>
            </Link>
          ))}
        </div>

        {totals.length > 0 && (
          <>
            <h2 className="mt-14 font-display text-2xl text-white">
              Leaders
            </h2>

            <div className="mt-4 grid gap-4 md:grid-cols-3">
              {leaders.map(({ title, pick }) => (
                <div
                  key={title}
                  className="rounded-md border border-court-line bg-court-panel p-4"
                >
                  <p className="font-mono text-xs uppercase tracking-widest text-mainstream-orange">
                    {title}
                  </p>

                  <ol className="mt-3 space-y-3">
                    {[...totals]
                      .sort((a, b) => pick(b.t) - pick(a.t))
                      .slice(0, 5)
                      .map(({ player, t }) => (
                        <li key={player.id}>
                          <Link
                            href={`/stats/players/${player.id}`}
                            className="flex items-center gap-3 hover:text-mainstream-orange"
                          >
                            <PlayerAvatar
                              name={player.fullName}
                              photoUrl={player.photoUrl}
                              size={36}
                            />
                            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-white">
                              {player.fullName}
                            </span>
                            <span className="font-display text-xl text-white">
                              {pick(t)}
                            </span>
                          </Link>
                        </li>
                      ))}
                  </ol>
                </div>
              ))}
            </div>
          </>
        )}

        {teams.length > 0 && (
          <>
            <h2 className="mt-14 font-display text-2xl text-white">
              Teams
            </h2>

            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {teams.map((t) => (
                <Link
                  key={t.id}
                  href={`/stats/teams/${t.id}`}
                  className="rounded-md border border-court-line bg-court-panel p-4 transition hover:border-mainstream-orange"
                >
                  <p className="font-display text-lg text-white">
                    {t.name}
                  </p>
                  <p className="font-mono text-xs text-white/40">
                    {t.season ? `${t.season} · ` : ""}
                    {t.playerIds.length} players
                  </p>
                </Link>
              ))}
            </div>
          </>
        )}

        {players.length > 0 && (
          <>
            <h2 className="mt-14 font-display text-2xl text-white">
              Players
            </h2>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
              {players.map((p) => (
                <Link
                  key={p.id}
                  href={`/stats/players/${p.id}`}
                  className="flex items-center gap-3 rounded-md border border-court-line bg-court-panel p-3 transition hover:border-mainstream-orange"
                >
                  <PlayerAvatar
                    name={p.fullName}
                    photoUrl={p.photoUrl}
                    size={40}
                  />
                  <span className="min-w-0 truncate text-sm font-semibold text-white">
                    {p.fullName}
                  </span>
                </Link>
              ))}
            </div>
          </>
        )}
      </div>

      <Footer />
    </main>
  );
}
