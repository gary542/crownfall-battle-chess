import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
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
    fen?: string;
    pgn?: string;
    move_count?: number;
    captures_count?: number;
    arena_id?: string;
    status?: "active" | "completed" | "abandoned";
    result?: "player_win" | "ai_win" | "draw" | null;
    termination?: string | null;
  };

  // Load existing match to check whether completion stats have already been counted
  const { data: existing, error: fetchErr } = await supabase
    .from("matches")
    .select("*")
    .eq("id", id)
    .eq("player_id", user.id)
    .single();

  if (fetchErr || !existing) {
    return NextResponse.json({ error: "Match not found" }, { status: 404 });
  }

  const wasAlreadyCompleted = existing.status === "completed";

  const { data: updated, error: updateErr } = await supabase
    .from("matches")
    .update({
      ...(body.fen !== undefined ? { fen: body.fen } : {}),
      ...(body.pgn !== undefined ? { pgn: body.pgn } : {}),
      ...(body.move_count !== undefined ? { move_count: body.move_count } : {}),
      ...(body.captures_count !== undefined
        ? { captures_count: body.captures_count }
        : {}),
      ...(body.arena_id !== undefined ? { arena_id: body.arena_id } : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
      ...(body.result !== undefined ? { result: body.result } : {}),
      ...(body.termination !== undefined ? { termination: body.termination } : {}),
    })
    .eq("id", id)
    .eq("player_id", user.id)
    .select("*")
    .single();

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 500 });
  }

  // Increment warlord W/L/D stats exactly once when transitioning into completed
  if (!wasAlreadyCompleted && body.status === "completed" && body.result) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("wins, losses, draws, highest_tier_beaten")
      .eq("id", user.id)
      .single();

    if (profile) {
      const nextWins =
        profile.wins + (body.result === "player_win" ? 1 : 0);
      const nextLosses =
        profile.losses + (body.result === "ai_win" ? 1 : 0);
      const nextDraws = profile.draws + (body.result === "draw" ? 1 : 0);
      const nextTier =
        body.result === "player_win"
          ? Math.max(profile.highest_tier_beaten, existing.ai_tier)
          : profile.highest_tier_beaten;

      await supabase
        .from("profiles")
        .update({
          wins: nextWins,
          losses: nextLosses,
          draws: nextDraws,
          highest_tier_beaten: nextTier,
        })
        .eq("id", user.id);
    }
  }

  return NextResponse.json({ match: updated });
}
