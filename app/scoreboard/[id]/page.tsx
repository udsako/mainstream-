"use client";

import { useParams } from "next/navigation";
import AdminGate from "@/components/scoreboard/AdminGate";
import Console from "@/components/scoreboard/Console";

export default function ScoreboardGamePage() {
  const { id } = useParams<{ id: string }>();

  return (
    <AdminGate>
      <Console gameId={id} />
    </AdminGate>
  );
}