import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import { WarRoomClient } from "@/components/lobby/WarRoomClient";
import type { MatchRow, ProfileRow } from "@/lib/supabase/types";

export default async function LobbyPage() {
  const supabase = await createServerSupabase();
  if (!supabase) {
    redirect("/auth");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth");
  }

  // Ensure profile exists & load it
  let { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile) {
    const baseName =
      (user.user_metadata?.display_name as string | undefined) ||
      user.email?.split("@")[0] ||
      "Warlord";
    const username =
      baseName.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 16) +
      "_" +
      user.id.replace(/-/g, "").slice(0, 4);

    const { data: created } = await supabase
      .from("profiles")
      .upsert(
        {
          id: user.id,
          email: user.email ?? "",
          username,
          display_name: baseName,
        },
        { onConflict: "id" }
      )
      .select("*")
      .single();

    profile = created;
  }

  const { data: matches } = await supabase
    .from("matches")
    .select("*")
    .eq("player_id", user.id)
    .order("updated_at", { ascending: false })
    .limit(12);

  const fallbackProfile: ProfileRow = profile ?? {
    id: user.id,
    email: user.email ?? "",
    username: "warlord",
    display_name: user.email?.split("@")[0] ?? "Warlord",
    preferred_arena: "obsidian_forge",
    cinematics_mode: "all",
    wins: 0,
    losses: 0,
    draws: 0,
    highest_tier_beaten: 0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  return (
    <WarRoomClient
      profile={fallbackProfile}
      initialMatches={(matches as MatchRow[] | null) ?? []}
    />
  );
}
