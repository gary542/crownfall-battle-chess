import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import type { AiTier, ArenaId, PieceColor } from "@/lib/supabase/types";

export async function GET() {
  const supabase = await createServerSupabase();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("matches")
    .select("*")
    .eq("player_id", user.id)
    .order("updated_at", { ascending: false })
    .limit(20);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ matches: data });
}

export async function POST(request: Request) {
  const supabase = await createServerSupabase();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as {
    aiTier?: AiTier;
    playerColor?: PieceColor | "random";
    arenaId?: ArenaId;
    cinematicsMode?: "all" | "major" | "fast" | "off";
  };

  const aiTier: AiTier =
    body.aiTier && [1, 2, 3, 4].includes(body.aiTier) ? body.aiTier : 2;
  const resolvedColor: PieceColor =
    body.playerColor === "w" || body.playerColor === "b"
      ? body.playerColor
      : Math.random() < 0.5
        ? "w"
        : "b";
  const arenaId: ArenaId =
    body.arenaId === "obsidian_forge" ||
    body.arenaId === "moonlit_sanctum" ||
    body.arenaId === "sunlit_citadel"
      ? body.arenaId
      : "obsidian_forge";

  // Ensure profile exists (defensive in case user existed before migration)
  const fallbackUsername =
    (user.email?.split("@")[0]?.replace(/[^a-z0-9_]/gi, "").toLowerCase() ||
      "warlord") +
    "_" +
    user.id.replace(/-/g, "").slice(0, 4);

  await supabase.from("profiles").upsert(
    {
      id: user.id,
      email: user.email ?? "",
      username: fallbackUsername,
      display_name:
        (user.user_metadata?.display_name as string | undefined) ||
        user.email?.split("@")[0] ||
        "Warlord",
      preferred_arena: arenaId,
      cinematics_mode: body.cinematicsMode ?? "all",
    },
    { onConflict: "id", ignoreDuplicates: true }
  );

  // Update saved preferences
  if (body.cinematicsMode || body.arenaId) {
    await supabase
      .from("profiles")
      .update({
        preferred_arena: arenaId,
        ...(body.cinematicsMode ? { cinematics_mode: body.cinematicsMode } : {}),
      })
      .eq("id", user.id);
  }

  const { data, error } = await supabase
    .from("matches")
    .insert({
      player_id: user.id,
      mode: "vs_ai",
      player_color: resolvedColor,
      ai_tier: aiTier,
      arena_id: arenaId,
      status: "active",
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ match: data }, { status: 201 });
}
