import { notFound, redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import { BattleArenaClient } from "@/components/play/BattleArenaClient";
import type { CinematicsMode, MatchRow } from "@/lib/supabase/types";

export default async function PlayMatchPage({
  params,
  searchParams,
}: {
  params: Promise<{ matchId: string }>;
  searchParams: Promise<{ cinematics?: string }>;
}) {
  const { matchId } = await params;
  const { cinematics } = await searchParams;

  const supabase = await createServerSupabase();
  if (!supabase) redirect("/auth");

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth");

  const { data: match } = await supabase
    .from("matches")
    .select("*")
    .eq("id", matchId)
    .eq("player_id", user.id)
    .single();

  if (!match) notFound();

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, cinematics_mode")
    .eq("id", user.id)
    .single();

  const validCinematics: CinematicsMode =
    cinematics === "all" ||
    cinematics === "major" ||
    cinematics === "fast" ||
    cinematics === "off"
      ? cinematics
      : ((profile?.cinematics_mode as CinematicsMode | undefined) ?? "all");

  return (
    <BattleArenaClient
      match={match as MatchRow}
      playerName={profile?.display_name ?? user.email?.split("@")[0] ?? "Warlord"}
      initialCinematics={validCinematics}
    />
  );
}
