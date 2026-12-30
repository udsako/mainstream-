"use client";

import { useEffect, useState } from "react";
import PlayerAvatar from "@/components/stats/PlayerAvatar";
import { AdminPlayer, btnDanger, btnGhost, btnPrimary, inputCls, labelCls, readError } from "./shared";

interface FormState {
  fullName: string;
  jerseyNumber: string;
  email: string;
  photoUrl: string;
  parentConsent: boolean;
}

const EMPTY: FormState = { fullName: "", jerseyNumber: "", email: "", photoUrl: "", parentConsent: false };

function toPayload(f: FormState) {
  return {
    fullName: f.fullName,
    jerseyNumber: f.jerseyNumber.trim() === "" ? null : Number(f.jerseyNumber),
    email: f.email.trim() || null,
    photoUrl: f.photoUrl.trim() || null,
    parentConsent: f.parentConsent,
  };
}

export default function PlayersAdmin() {
  const [players, setPlayers] = useState<AdminPlayer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState<FormState>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  async function load() {
  try {
    const res = await fetch("/api/stats/players", {
      cache: "no-store",
    });

    if (!res.ok) {
      setError(await readError(res, "Couldn't load players."));
      return;
    }

    setPlayers(await res.json());
    setError("");
  } catch {
    setError("Couldn't connect while loading players.");
  } finally {
    setLoading(false);
  }
}

  useEffect(() => {
    load();
  }, []);

  function startEdit(p: AdminPlayer) {
    setEditingId(p.id);
    setError("");
    setForm({
      fullName: p.fullName,
      jerseyNumber: p.jerseyNumber === null ? "" : String(p.jerseyNumber),
      email: p.email ?? "",
      photoUrl: p.photoUrl ?? "",
      parentConsent: p.parentConsent,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function reset() {
    setEditingId(null);
    setForm(EMPTY);
  }

  async function uploadPhoto(file: File) {
    setUploading(true);
    setError("");
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/stats/upload", { method: "POST", body: fd });
    setUploading(false);
    if (!res.ok) {
      setError(await readError(res, "Upload failed."));
      return;
    }
    const data = await res.json();
    setForm((f) => ({ ...f, photoUrl: data.url }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    const res = await fetch(editingId ? `/api/stats/players/${editingId}` : "/api/stats/players", {
      method: editingId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(toPayload(form)),
    });
    setSaving(false);
    if (!res.ok) {
      setError(await readError(res, "Couldn't save the player."));
      return;
    }
    reset();
    await load();
  }

  async function remove(p: AdminPlayer) {
    if (!confirm(`Remove ${p.fullName}? Their stats in every game will be deleted too. This can't be undone.`)) return;
    const res = await fetch(`/api/stats/players/${p.id}`, { method: "DELETE" });
    if (!res.ok) {
      setError(await readError(res, "Couldn't remove the player."));
      return;
    }
    if (editingId === p.id) reset();
    load();
  }

  return (
    <div>
      <form onSubmit={submit} className="grid gap-4 rounded-md border border-court-line bg-court-panel p-5 sm:grid-cols-2">
        <p className="font-mono text-xs uppercase tracking-widest text-mainstream-orange sm:col-span-2">
          {editingId ? "Edit player" : "Add player"}
        </p>
        <div className="sm:col-span-2">
          <label className={labelCls}>Full name</label>
          <input
            className={`${inputCls} w-full`}
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            required
          />
        </div>
        <div>
          <label className={labelCls}>Jersey number (optional)</label>
          <input
            className={`${inputCls} w-full`}
            type="number"
            min={0}
            max={99}
            value={form.jerseyNumber}
            onChange={(e) => setForm({ ...form, jerseyNumber: e.target.value })}
          />
        </div>
        <div>
          <label className={labelCls}>Sign-in email (Google)</label>
          <input
            className={`${inputCls} w-full`}
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="Used for player login later. Never shown publicly."
          />
        </div>
        <div className="sm:col-span-2">
          <label className={labelCls}>Photo</label>
          <div className="flex flex-wrap items-center gap-4">
            <PlayerAvatar name={form.fullName || "Player"} photoUrl={form.photoUrl || null} size={56} />
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={uploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) uploadPhoto(file);
                e.target.value = "";
              }}
              className="text-xs text-white/60"
            />
            {uploading && <span className="text-xs text-white/50">Uploading…</span>}
            {form.photoUrl && (
              <button type="button" className={btnGhost} onClick={() => setForm({ ...form, photoUrl: "" })}>
                Remove photo
              </button>
            )}
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm text-white/70 sm:col-span-2">
          <input
            type="checkbox"
            checked={form.parentConsent}
            onChange={(e) => setForm({ ...form, parentConsent: e.target.checked })}
          />
          Parent or guardian consent recorded (for players under 18)
        </label>

        {error && <p className="text-xs text-red-400 sm:col-span-2">{error}</p>}

        <div className="flex gap-2 sm:col-span-2">
          <button type="submit" disabled={saving || uploading} className={btnPrimary}>
            {saving ? "Saving…" : editingId ? "Save changes" : "Add player"}
          </button>
          {editingId && (
            <button type="button" onClick={reset} className={btnGhost}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="mt-8 space-y-2">
        {loading && <p className="text-white/50">Loading…</p>}
        {!loading && players.length === 0 && <p className="text-white/50">No players yet.</p>}
        {players.map((p) => (
          <div
            key={p.id}
            className="flex flex-col gap-3 rounded-md border border-court-line bg-court-panel p-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 items-center gap-3">
              <PlayerAvatar name={p.fullName} photoUrl={p.photoUrl} size={44} />
              <div className="min-w-0">
                <p className="truncate font-display text-lg text-white">
                  {p.jerseyNumber !== null && <span className="mr-2 text-white/40">{p.jerseyNumber}</span>}
                  {p.fullName}
                </p>
                <p className="truncate font-mono text-xs text-white/40">
                  {p.email || "No sign-in email"} · {p.parentConsent ? "Consent recorded" : "No consent recorded"}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 gap-2">
              <button onClick={() => startEdit(p)} className={btnGhost}>
                Edit
              </button>
              <button onClick={() => remove(p)} className={btnDanger}>
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
