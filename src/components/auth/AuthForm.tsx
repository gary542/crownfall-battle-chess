"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Crown, Mail, Lock, User, ArrowRight, Loader2, ShieldAlert } from "lucide-react";

export function AuthForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next") || "/lobby";

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);

    try {
      const supabase = createClient();

      if (mode === "signin") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) {
          setError(signInError.message);
          return;
        }
        router.push(nextUrl);
        router.refresh();
      } else {
        const cleanName = displayName.trim() || email.split("@")[0] || "Warlord";
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              display_name: cleanName,
              username: cleanName.toLowerCase().replace(/[^a-z0-9_]/g, ""),
            },
          },
        });
        if (signUpError) {
          setError(signUpError.message);
          return;
        }

        if (data.session) {
          router.push(nextUrl);
          router.refresh();
        } else {
          setInfo(
            "Check your inbox for a confirmation link, then sign in to enter the War Room."
          );
          setMode("signin");
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Authentication failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative z-10 w-full max-w-md rounded-3xl border border-amber-400/20 bg-stone-950/85 p-8 shadow-[0_24px_80px_rgba(0,0,0,0.8)] backdrop-blur-xl">
      <div className="mb-7 text-center">
        <Link
          href="/"
          className="mx-auto mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/35 bg-gradient-to-br from-amber-400/25 to-amber-700/10 text-amber-300 shadow-lg"
        >
          <Crown className="h-6 w-6" />
        </Link>
        <h1 className="font-display text-2xl font-bold tracking-wider text-stone-100">
          {mode === "signin" ? "ENTER THE WAR ROOM" : "FORGE YOUR BANNER"}
        </h1>
        <p className="mt-1.5 text-sm text-stone-400">
          {mode === "signin"
            ? "Sign in with email to command your legion and track your victories."
            : "Create your Warlord account to save battles and challenge Stockfish 19."}
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="mb-6 grid grid-cols-2 rounded-xl border border-stone-800 bg-stone-900/70 p-1">
        <button
          type="button"
          onClick={() => {
            setMode("signin");
            setError(null);
          }}
          className={`rounded-lg py-2 text-xs font-semibold tracking-wider uppercase transition ${
            mode === "signin"
              ? "bg-amber-500/20 text-amber-200 shadow-sm ring-1 ring-amber-400/40"
              : "text-stone-400 hover:text-stone-200"
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("signup");
            setError(null);
          }}
          className={`rounded-lg py-2 text-xs font-semibold tracking-wider uppercase transition ${
            mode === "signup"
              ? "bg-amber-500/20 text-amber-200 shadow-sm ring-1 ring-amber-400/40"
              : "text-stone-400 hover:text-stone-200"
          }`}
        >
          Create Account
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === "signup" && (
          <div>
            <label className="mb-1.5 block text-xs font-medium tracking-wide text-stone-300 uppercase">
              Warlord Name
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-500" />
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Sir Aldric"
                maxLength={28}
                className="w-full rounded-xl border border-stone-700/80 bg-stone-900/90 py-3 pr-4 pl-10 text-sm text-stone-100 placeholder-stone-500 outline-none transition focus:border-amber-400/60 focus:ring-2 focus:ring-amber-400/20"
              />
            </div>
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-medium tracking-wide text-stone-300 uppercase">
            Email Address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-500" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="commander@realm.com"
              className="w-full rounded-xl border border-stone-700/80 bg-stone-900/90 py-3 pr-4 pl-10 text-sm text-stone-100 placeholder-stone-500 outline-none transition focus:border-amber-400/60 focus:ring-2 focus:ring-amber-400/20"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium tracking-wide text-stone-300 uppercase">
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-500" />
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full rounded-xl border border-stone-700/80 bg-stone-900/90 py-3 pr-4 pl-10 text-sm text-stone-100 placeholder-stone-500 outline-none transition focus:border-amber-400/60 focus:ring-2 focus:ring-amber-400/20"
            />
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-950/50 p-3 text-xs text-rose-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {info && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/50 p-3 text-xs text-emerald-200">
            {info}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 py-3.5 text-sm font-bold tracking-wide text-stone-950 shadow-[0_0_28px_rgba(245,180,65,0.35)] transition hover:brightness-110 disabled:opacity-60"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <>
              {mode === "signin" ? "Enter War Room" : "Create Warlord Account"}
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>
    </div>
  );
}
