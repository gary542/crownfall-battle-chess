import { Suspense } from "react";
import { AuthForm } from "@/components/auth/AuthForm";

export default function AuthPage() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#09080a] px-4 py-12">
      {/* Dramatic dual-faction ambient glow */}
      <div className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-amber-500/15 blur-[130px]" />
      <div className="pointer-events-none absolute -right-24 -bottom-24 h-96 w-96 rounded-full bg-rose-600/20 blur-[130px]" />

      {/* Flanking hero piece silhouettes on larger screens */}
      <img
        src="/assets/pieces/light/king.png"
        alt="Radiant Order High King"
        className="pointer-events-none fixed bottom-0 left-[4%] hidden h-[76vh] w-auto object-contain opacity-30 drop-shadow-[0_0_40px_rgba(245,197,107,0.25)] lg:block"
      />
      <img
        src="/assets/pieces/dark/king.png"
        alt="Obsidian Legion High King"
        className="pointer-events-none fixed right-[4%] bottom-0 hidden h-[76vh] w-auto object-contain opacity-35 drop-shadow-[0_0_40px_rgba(239,68,85,0.25)] lg:block"
      />

      <Suspense fallback={null}>
        <AuthForm />
      </Suspense>
    </main>
  );
}
