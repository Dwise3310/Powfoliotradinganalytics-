"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function safeNextPath(value: string | null) {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/dashboard";
}

export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const params = useSearchParams();
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [error,setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setMessage("");
    try {
      const supabase = createClient();
      const next = safeNextPath(params.get("next"));
      if (mode === "signup") {
        const redirectTo = new URL("/auth/callback", window.location.origin);
        redirectTo.searchParams.set("next", next);
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: redirectTo.toString() } });
        if (error) throw error;
        if (data.session) {
          router.push(next);
          router.refresh();
        } else {
          setMessage("Account created. Check your email to confirm your address, then log in to continue.");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        router.push(next);
        router.refresh();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Authentication failed. Please try again.");
    } finally { setBusy(false); }
  }
  const next = safeNextPath(params.get("next"));
  const loginHref = next === "/dashboard" ? "/login" : `/login?next=${encodeURIComponent(next)}`;
  const signupHref = next === "/dashboard" ? "/signup" : `/signup?next=${encodeURIComponent(next)}`;
  return <main className="grid min-h-screen place-items-center px-5 py-12">
    <section className="w-full max-w-md rounded-2xl border border-[rgb(var(--border))] bg-[rgb(var(--surface))] p-6 shadow-2xl sm:p-8">
      <Link href="/" className="text-xs font-semibold tracking-[.14em] text-[#c99a4f]">TRADING ANALYTICS</Link>
      <h1 className="mt-7 text-3xl font-semibold tracking-tight">{mode === "signup" ? "Create your journal" : "Welcome back"}</h1>
      <p className="mt-2 text-sm text-[rgb(var(--muted))]">{mode === "signup" ? "Create a private account to connect and manage your exchanges." : "Log in to continue to your trading journal."}</p>
      <form className="mt-8 space-y-5" onSubmit={submit}>
        <div><label htmlFor="email" className="mb-2 block text-sm text-[rgb(var(--muted))]">Email</label><input id="email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} className="w-full rounded-lg border border-[rgb(var(--border))] bg-black/20 px-3.5 py-3 text-sm outline-none focus:border-[#b8863b]"/></div>
        <div><label htmlFor="password" className="mb-2 block text-sm text-[rgb(var(--muted))]">Password</label><input id="password" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={8} required value={password} onChange={e=>setPassword(e.target.value)} className="w-full rounded-lg border border-[rgb(var(--border))] bg-black/20 px-3.5 py-3 text-sm outline-none focus:border-[#b8863b]"/><p className="mt-1.5 text-xs text-[rgb(var(--muted))]">At least 8 characters.</p></div>
        {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
        {message && <p role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">{message}</p>}
        <button disabled={busy} className="w-full rounded-lg bg-[#b8863b] px-4 py-3 text-sm font-semibold text-[#14120f] disabled:cursor-not-allowed disabled:opacity-60">{busy ? "Please wait…" : mode === "signup" ? "Create account" : "Log in"}</button>
      </form>
      <p className="mt-6 text-center text-sm text-[rgb(var(--muted))]">{mode === "signup" ? "Already registered?" : "New to the journal?"} <Link className="font-medium text-[#d6b77f] hover:underline" href={mode === "signup" ? loginHref : signupHref}>{mode === "signup" ? "Log in" : "Create an account"}</Link></p>
    </section>
  </main>;
}
