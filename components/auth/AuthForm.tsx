"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, ShieldCheck, Wallet } from "lucide-react";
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
  const [showPassword,setShowPassword] = useState(false);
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
  return <main className="relative grid min-h-screen overflow-hidden px-5 py-12 lg:grid-cols-[1fr_.9fr] lg:px-0">
    <div className="pointer-events-none absolute -left-48 -top-40 h-[620px] w-[620px] rounded-full bg-[#b8863b]/[.07] blur-[110px]"/>
    <section className="relative mx-auto flex w-full max-w-[520px] flex-col justify-center py-8 lg:ml-auto lg:mr-0 lg:px-12">
      <Link href="/" className="mb-12 inline-flex items-center gap-3 text-xs font-bold tracking-[.13em] text-[#d6b77f]"><span className="grid h-9 w-9 place-items-center rounded-xl border border-[rgba(184,134,59,.28)] bg-[rgba(184,134,59,.1)]"><Wallet size={17}/></span>TRADING ANALYTICS</Link>
      <h1 className="mt-3 font-display text-4xl font-semibold tracking-[-.045em] sm:text-[2.65rem]">{mode === "signup" ? "Create your journal" : "Welcome back"}</h1>
      <p className="mt-3 max-w-md text-sm leading-6 text-[rgb(var(--muted))]">{mode === "signup" ? "Create a private account to connect and manage your exchanges." : "Log in to continue to your trading journal."}</p>
      <form className="mt-8 space-y-5" onSubmit={submit}>
        <div><label htmlFor="email" className="mb-2 block text-sm text-[rgb(var(--muted))]">Email</label><input id="email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} className="min-h-12 w-full rounded-xl border border-[rgb(var(--border))] bg-white/[.025] px-4 text-sm outline-none transition-all placeholder:text-zinc-600 hover:border-white/20 focus:border-[#c99a4f] focus:bg-white/[.04]"/></div>
        <div><label htmlFor="password" className="mb-2 block text-xs font-medium text-zinc-300">Password</label><div className="relative"><input id="password" type={showPassword?"text":"password"} autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={8} required value={password} onChange={e=>setPassword(e.target.value)} className="min-h-12 w-full rounded-xl border border-[rgb(var(--border))] bg-white/[.025] px-4 pr-12 text-sm outline-none transition-all placeholder:text-zinc-600 hover:border-white/20 focus:border-[#c99a4f] focus:bg-white/[.04]"/><button type="button" aria-label={showPassword?"Hide password":"Show password"} aria-pressed={showPassword} onClick={()=>setShowPassword(!showPassword)} className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-zinc-500 transition-colors hover:bg-white/[.06] hover:text-white">{showPassword?<EyeOff size={16}/>:<Eye size={16}/>}</button><p className="mt-2 text-[11px] text-zinc-500">Use at least 8 characters.</p></div></div>
        {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
        {message && <p role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">{message}</p>}
        <button disabled={busy} className="w-full rounded-lg bg-[#b8863b] px-4 py-3 text-sm font-semibold text-[#14120f] disabled:cursor-not-allowed disabled:opacity-60">{busy ? "Please wait…" : mode === "signup" ? "Create account" : "Log in"}</button>
      </form>
      <p className="mt-7 text-center text-sm text-[rgb(var(--muted))]">{mode === "signup" ? "Already registered?" : "New to the journal?"} <Link className="font-medium text-[#d6b77f] hover:underline" href={mode === "signup" ? loginHref : signupHref}>{mode === "signup" ? "Log in" : "Create an account"}</Link></p>
    </section>
    <aside className="relative hidden overflow-hidden border-l border-white/[.06] bg-white/[.012] px-10 py-16 lg:flex lg:flex-col lg:justify-between xl:px-16"><div className="absolute right-[-120px] top-[20%] h-[440px] w-[440px] rounded-full bg-[#b8863b]/[.055] blur-[100px]"/><div className="relative"><p className="text-[10px] font-bold uppercase tracking-[.22em] text-[#c99a4f]">Trade with context</p><h2 className="mt-5 max-w-xl font-display text-4xl font-semibold leading-[1.12] tracking-[-.045em]">Your trading history deserves more than a screenshot folder.</h2><p className="mt-5 max-w-lg text-sm leading-7 text-[rgb(var(--muted))]">Bring fills, orders, positions and performance into one place, with the source and context behind every number.</p></div><div className="relative space-y-4"><div className="rounded-2xl border border-white/[.08] bg-[#191917]/80 p-5"><div className="flex items-center justify-between"><span className="text-xs text-zinc-400">A more complete record</span><span className="text-[10px] text-emerald-300">READ-ONLY</span></div><div className="mt-5 grid grid-cols-2 gap-5"><div><p className="text-[10px] text-zinc-500">Trade activity</p><p className="mt-1 text-xl font-semibold">One ledger</p></div><div><p className="text-[10px] text-zinc-500">Position data</p><p className="mt-1 text-xl font-semibold">Live + history</p></div></div></div><p className="text-[10px] text-zinc-600">Illustrative product preview · no account data shown</p></div><p className="relative text-[11px] text-zinc-600">Powfolio Trading Analytics</p></aside>
  </main>;
}
