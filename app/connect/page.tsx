import AppNavigation from "@/components/AppNavigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight, ShieldCheck, Wallet } from "lucide-react";

export const metadata = { title: "Choose an exchange" };

const exchanges = [
  { name: "Bybit", type: "CEX", status: "First connector", available: true, detail: "Start with your Bybit trading account." },
  { name: "Binance", type: "CEX", status: "Coming next", available: false, detail: "Exchange support is planned." },
  { name: "OKX", type: "CEX", status: "Coming next", available: false, detail: "Exchange support is planned." },
  { name: "Hyperliquid", type: "DEX", status: "Planned", available: false, detail: "Decentralized exchange support is planned." }
];

export default function ConnectPage() {
  return (
    <main className="min-h-screen">
      <header className="border-b border-[rgb(var(--border))]">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5 sm:px-8">
          <Link href="/" className="text-sm font-semibold tracking-tight">TRADING <span className="text-[#c99a4f]">ANALYTICS</span></Link>
          <Link href="/" className="inline-flex items-center gap-2 text-xs text-[rgb(var(--muted))] hover:text-white"><ArrowLeft size={14}/> Back home</Link>
        </div>
      </header>
      <section className="mx-auto max-w-5xl px-5 py-14 sm:px-8 sm:py-20">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[rgba(184,134,59,.28)] bg-[rgba(184,134,59,.08)] px-3 py-1.5 text-xs text-[#d6b77f]"><Wallet size={13}/> EXCHANGE CONNECTION</div>
        <h1 className="max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">Where do you trade?</h1>
        <p className="mt-4 max-w-xl text-sm leading-7 text-[rgb(var(--muted))] sm:text-base">Choose the CEX or DEX you want to connect. We’re starting with Bybit, then expanding the connector list.</p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {exchanges.map((exchange) => (
            <div key={exchange.name} className="rounded-2xl border border-[rgb(var(--border))] bg-[rgb(var(--surface))] p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div><p className="text-xs uppercase tracking-[.14em] text-[rgb(var(--muted))]">{exchange.type}</p><h2 className="mt-2 text-xl font-semibold">{exchange.name}</h2></div>
                <span className="rounded-full border border-[rgb(var(--border))] px-2.5 py-1 text-[10px] text-[rgb(var(--muted))]">{exchange.status}</span>
              </div>
              <p className="mt-3 min-h-10 text-sm leading-6 text-[rgb(var(--muted))]">{exchange.detail}</p>
              {exchange.available ? (
                <Link href="/connect/bybit" className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#b8863b] px-4 py-2.5 text-sm font-semibold text-[#14120f] transition hover:bg-[#c99a4f]">Continue with Bybit <ArrowRight size={15}/></Link>
              ) : (
                <span aria-disabled="true" className="mt-5 inline-flex cursor-not-allowed items-center gap-2 rounded-lg border border-[rgb(var(--border))] px-4 py-2.5 text-sm text-[rgb(var(--muted))]">Not available yet <ArrowUpRight size={14}/></span>
              )}
            </div>
          ))}
        </div>
        <div className="mt-8 flex items-start gap-3 rounded-xl border border-[rgba(184,134,59,.22)] bg-[rgba(184,134,59,.06)] p-4">
          <ShieldCheck className="mt-0.5 shrink-0 text-[#c99a4f]" size={18}/>
          <p className="text-xs leading-6 text-[rgb(var(--muted))]">Connections are designed for read-only access. Never use API keys with trading or withdrawal permissions. Credential entry will only be enabled after secure server-side storage is in place.</p>
        </div>
      </section>
    </main>
  );
}
