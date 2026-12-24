import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Connect Bybit" };

export default async function BybitConnectPage() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/signup?next=%2Fconnect%2Fbybit");

  return (
    <main className="min-h-screen">
      <header className="border-b border-[rgb(var(--border))]">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-5 sm:px-8">
          <Link href="/" className="text-sm font-semibold tracking-tight">TRADING <span className="text-[#c99a4f]">ANALYTICS</span></Link>
          <Link href="/connect" className="inline-flex items-center gap-2 text-xs text-[rgb(var(--muted))] hover:text-white"><ArrowLeft size={14}/> Exchanges</Link>
        </div>
      </header>
      <section className="mx-auto max-w-3xl px-5 py-14 sm:px-8 sm:py-20">
        <p className="text-xs uppercase tracking-[.16em] text-[#c99a4f]">CEX · BYBIT</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight">Prepare your Bybit API key</h1>
        <p className="mt-4 text-sm leading-7 text-[rgb(var(--muted))]">Your standalone journal account is ready. The first connector will import your Bybit trading records using a read-only API key. Before entering credentials, the server-side encrypted credential vault and connection verification need to be in place.</p>
        <div className="mt-8 rounded-2xl border border-[rgb(var(--border))] bg-[rgb(var(--surface))] p-5 sm:p-6">
          <div className="flex items-center gap-3"><ShieldCheck className="text-[#c99a4f]" size={20}/><h2 className="font-semibold">Required permissions</h2></div>
          <ul className="mt-4 space-y-2 text-sm leading-6 text-[rgb(var(--muted))]">
            <li>• Read-only access to account and trading data.</li>
            <li>• No order placement, trading, transfer or withdrawal permissions.</li>
            <li>• Use an API key restricted to your trusted IPs where supported.</li>
          </ul>
        </div>
        <div className="mt-6 rounded-xl border border-[rgba(184,134,59,.22)] bg-[rgba(184,134,59,.06)] p-4">
          <p className="text-sm font-medium text-[#d6b77f]">Credential entry is not enabled yet.</p>
          <p className="mt-2 text-xs leading-6 text-[rgb(var(--muted))]">We will only accept API credentials after encrypted server-side storage, permission checks and a safe connection test are implemented. Do not paste an API key or secret into this page or into chat.</p>
        </div>
        <Link href="/connect" className="mt-7 inline-flex rounded-lg border border-[rgb(var(--border))] px-4 py-2.5 text-sm text-white hover:bg-white/5">Back to exchange selection</Link>
      </section>
    </main>
  );
}
