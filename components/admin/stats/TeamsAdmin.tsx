"use client";

import { useEffect, useState } from "react";
import { AdminPlayer, AdminTeam, btnDanger, btnGhost, btnPrimary, inputCls, labelCls, readError } from "./shared";

interface FormState {
  name: string;
  kind: AdminTeam["kind"];
  season: string;
  playerIds: string[];
}

const EMPTY: FormState = { name: "", kind: "club", season: "", playerIds: [] };

export default function TeamsAdmin() {
  const [teams, setTeams] = useState<AdminTeam[]>([]);
  const [players, setPlayers] = useState<AdminPlayer[]>([]);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    const [t, p] = await Promise.all([fetch("/api/stats/teams"), fetch("/api/stats/players")]);
    if (!t.ok || !p.ok) {
      setError("Couldn't load teams or players.");
      return;
    }
    setTeams(await t.json());
    setPlayers(await p.json());
  }

  useEffect(() => {
    load();
  }, []);

  function startEdit(t: AdminTeam) {
    setEditingId(t.id);
    setError("");
    setForm({ name: t.name, kind: t.kind, season: t.season ?? "", playerIds: t.playerIds });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function reset() {
    setEditingId(null);
    setForm(EMPTY);
  }

  function toggle(id: string) {
    setForm((f) => ({
      ...f,
      playerIds: f.playerIds.includes(id) ? f.playerIds.filter((x) => x !== id) : [...f.playerIds, id],
    }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    const res = await fetch(editingId ? `/api/stats/teams/${editingId}` : "/api/stats/teams", {
      method: editingId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: form.name, kind: form.kind, season: form.season, playerIds: form.playerIds }),
    });
    setSaving(false);
    if (!res.ok) {
      setError(await readError(res, "Couldn't save the team."));
      return;
    }
    reset();
    load();
  }

  async function remove(t: AdminTeam) {
    if (!confirm(`Remove ${t.name}? Players and game stats are kept; only the team is deleted.`)) return;
    const res = await fetch(`/api/stats/teams/${t.id}`, { method: "DELETE" });
    if (!res.ok) {
      setError(await readError(res, "Couldn't remove the team."));
      return;
    }
    if (editingId === t.id) reset();
    load();
  }

  return (
    <div>
      <form onSubmit={submit} className="grid gap-4 rounded-md border border-court-line bg-court-panel p-5 sm:grid-cols-3">
        <p className="font-mono text-xs uppercase tracking-widest text-mainstream-orange sm:col-span-3">
          {editingId ? "Edit team" : "Add team"}
        </p>
        <div className="sm:col-span-1">
          <label className={labelCls}>Team name</label>
          <input
            className={`${inputCls} w-full`}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
        </div>
        <div>
          <label className={labelCls}>Type</label>
          <select
            className={`${inputCls} w-full`}
            value={form.kind}
            onChange={(e) => setForm({ ...form, kind: e.target.value as AdminTeam["kind"] })}
          >
            <option value="club">Club team</option>
            <option value="championship">Championship team</option>
            <option value="external">Other</option>
          </select>
        </div>
        <div>
          <label className={labelCls}>Season / edition (optional)</label>
          <input
            className={`${inputCls} w-full`}
            value={form.season}
            onChange={(e) => setForm({ ...form, season: e.target.value })}
            placeholder="2026"
          />
        </div>

        <div className="sm:col-span-3">
          <label className={labelCls}>Players on this team ({form.playerIds.length} selected)</label>
          {players.length === 0 ? (
            <p className="text-sm text-white/50">Add players first, then pick them here.</p>
          ) : (
            <div className="grid max-h-64 gap-1 overflow-y-auto rounded-sm border border-court-line bg-court-black p-3 sm:grid-cols-2 md:grid-cols-3">
              {players.map((p) => (
                <label key={p.id} className="flex items-center gap-2 text-sm text-white/80">
                  <input type="checkbox" checked={form.playerIds.includes(p.id)} onChange={() => toggle(p.id)} />
                  <span className="truncate">
                    {p.jerseyNumber !== null ? `${p.jerseyNumber} · ` : ""}
                    {p.fullName}
                  </span>
                </label>
              ))}
            </div>
          )}
        </div>

        {error && <p className="text-xs text-red-400 sm:col-span-3">{error}</p>}

        <div className="flex gap-2 sm:col-span-3">
          <button type="submit" disabled={saving} className={btnPrimary}>
            {saving ? "Saving…" : editingId ? "Save changes" : "Add team"}
          </button>
          {editingId && (
            <button type="button" onClick={reset} className={btnGhost}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="mt-8 space-y-2">
        {teams.length === 0 && <p className="text-white/50">No teams yet.</p>}
        {teams.map((t) => (
          <div
            key={t.id}
            className="flex flex-col gap-3 rounded-md border border-court-line bg-court-panel p-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <p className="font-display text-lg text-white">{t.name}</p>
              <p className="font-mono text-xs text-white/40">
                {t.kind}
                {t.season ? ` · ${t.season}` : ""} · {t.playerIds.length} players
              </p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => startEdit(t)} className={btnGhost}>
                Edit
              </button>
              <button onClick={() => remove(t)} className={btnDanger}>
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
